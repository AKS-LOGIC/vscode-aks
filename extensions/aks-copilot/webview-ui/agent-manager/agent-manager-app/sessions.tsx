/** @jsxImportSource solid-js */
import { LOCAL, isKnownRootSession } from "../navigate"
import { REVIEW_TAB_ID } from "../tab-ids"
import { buildTopLevelItems, sortWorktrees, type TopLevelItem } from "../section-helpers"
import { createEffect, createMemo } from "solid-js"
import { createLocalSessions, projectLocalIds, projectLocalSessions } from "../project/local-tabs"
import { createProjectSessionsLive } from "../project/sessions-live"
import { createWorktreeActivity } from "../project/session-busy"
import { createWorktreeMentionReferences as createMentionRefs } from "../worktree-references"
import { firstOrderedTitle } from "../tab-order"
import { hasSetupTerminal, keepTerminalStack } from "../terminal"
import { reportVisibleSession, visible } from "../remote-sessions"
import { setupVisible, type SetupState } from "../project/progress"
import { sideHostNeeded } from "../side-panel-state"
import { strongest } from "../../../src/shared/session-activity"
import { type SessionInfo, type WorktreeState } from "../../src/types/messages"
import { useSessionVisibility } from "../../src/context/session"
import { worktreeSessionIds as worktreeMembership, worktreeSessions } from "../project/session-filter"
import type { Ctx } from "./context"

export function setupSessions ($ctx: Ctx) {
  const projectSessionsLive = createProjectSessionsLive({
    base: $ctx.projectLive.sessions,
    pid: $ctx.currentProjectId,
    enabled: $ctx.multiProject,
    store: $ctx.session.sessions,
    managed: $ctx.managedSessions,
    locals: $ctx.localSet,
  })
  $ctx.projectSessionsLive = projectSessionsLive
  const { references, dialogRefs } = createMentionRefs($ctx.vscode, $ctx.registry.active, projectSessionsLive.current, $ctx.selection)
  $ctx.references = references
  $ctx.dialogRefs = dialogRefs

  /** Session ids shown in the project-scoped history view (every session of the project). */
  const historySessionIds = createMemo(() => {
    const pid = $ctx.historyProject()
    if (!pid || !$ctx.multiProject()) return undefined
    // Active project sessions come from the paged shared store, not the capped snapshot.
    if (pid === $ctx.currentProjectId()) return undefined
    const sessions = projectSessionsLive()[pid]
    if (!sessions) return new Set<string>()
    return new Set(sessions.filter(isKnownRootSession).map((s) => s.id))
  })
  $ctx.historySessionIds = historySessionIds

  const localSessions = createLocalSessions({
    ids: $ctx.localSessionIDs,
    sessions: () => {
      if (!$ctx.multiProject()) return $ctx.session.sessions()
      const pid = $ctx.currentProjectId() ?? ""
      return projectLocalSessions(projectSessionsLive()[pid] ?? [], projectLocalIds($ctx.projectStates()[pid]), $ctx.isPending)
    },
    pending: $ctx.isPending,
    root: isKnownRootSession,
    title: () => $ctx.t("agentManager.session.newSession"),
  })
  $ctx.localSessions = localSessions

  const sessionsForWorktree = (id: string) =>
    worktreeSessions(id, $ctx.managedSessions(), $ctx.session.sessions(), $ctx.worktreeTabOrder()[id])
  $ctx.sessionsForWorktree = sessionsForWorktree

  const activeWorktreeSessions = createMemo((): SessionInfo[] => {
    const sel = $ctx.selection()
    if (!sel || sel === LOCAL) return []
    return sessionsForWorktree(sel)
  })

  const activeWorktreeSessionIds = createMemo<ReadonlySet<string> | undefined>(() => {
    const sel = $ctx.selection()
    if (!sel || sel === LOCAL) return undefined
    return worktreeMembership(sel, $ctx.managedSessions())
  })
  $ctx.activeWorktreeSessionIds = activeWorktreeSessionIds

  const activeTabs = createMemo((): SessionInfo[] => {
    const sel = $ctx.selection()
    if (sel === LOCAL) return localSessions()
    if (sel) return activeWorktreeSessions()
    return []
  })
  $ctx.activeTabs = activeTabs

  const contextEmpty = createMemo(() => {
    const sel = $ctx.selection()
    if ($ctx.terms.current().length > 0) return false
    if (sel === LOCAL) return $ctx.localSessionIDs().length === 0
    if (sel) return activeWorktreeSessions().length === 0 && $ctx.managedSessions().every((ms) => ms.worktreeId !== sel)
    return false
  })
  $ctx.contextEmpty = contextEmpty

  const showDetailStack = createMemo(
    () =>
      !$ctx.restricted() &&
      keepTerminalStack($ctx.history(), $ctx.selection(), contextEmpty(), $ctx.terms.all().length + $ctx.terms.sides().length),
  )
  $ctx.showDetailStack = showDetailStack

  const sideHostVisible = () =>
    sideHostNeeded($ctx.sidePanel(), $ctx.diffMounted(), $ctx.terms.sides().length, $ctx.subagents.tabs().length, $ctx.browser.hasCache())
  $ctx.sideHostVisible = sideHostVisible

  const overlay = createMemo((): SetupState | null => {
    if ($ctx.restricted()) return null
    const state = $ctx.setup()
    const sel = $ctx.selection()
    // A live Setup script terminal shows progress and failures on its own
    // tab; never cover it with the blocking overlay.
    if (typeof sel === "string" && sel !== LOCAL && hasSetupTerminal($ctx.nsKey(sel), $ctx.terms.sides())) return null
    if (setupVisible(state, $ctx.currentProjectId(), sel)) return state
    if (typeof sel !== "string" || sel === LOCAL) return null
    const busy = $ctx.busyWorktrees().get(sel)
    if (busy?.reason !== "setting-up") return null
    const tree = $ctx.worktrees().find((item) => item.id === sel)
    return {
      active: true,
      message: busy.message ?? "",
      branch: busy.branch ?? tree?.branch,
    }
  })
  $ctx.overlay = overlay

  /** The selected worktree is provisioning: block session CTAs, keep selection put. */
  const settingUpSelection = createMemo(() => {
    const sel = $ctx.selection()
    if (typeof sel !== "string" || sel === LOCAL) return undefined
    const busy = $ctx.busyWorktrees().get(sel)
    if (busy?.reason !== "setting-up") return undefined
    return busy
  })
  $ctx.settingUpSelection = settingUpSelection

  createEffect(() => {
    const sel = $ctx.selection()
    if (sel === null) {
      if ($ctx.reviewActive()) $ctx.setReviewActive(false)
      return
    }
    if ($ctx.reviewActive() && !$ctx.reviewOpen()) {
      $ctx.setReviewActive(false)
    }
  })

  createEffect(() => {
    const id = $ctx.selection() ?? $ctx.session.currentSessionID()
    if (!id) return
    requestAnimationFrame(() => {
      const el = document.querySelector(`[data-sidebar-id="${id}"]`)
      if (el instanceof HTMLElement) $ctx.scrollIntoView(el)
    })
  })

  const readOnly = createMemo(() => $ctx.selection() === null && !!$ctx.session.currentSessionID())
  $ctx.readOnly = readOnly

  const visibleTabId = createMemo(() => {
    const term = $ctx.terms.activeId()
    if (term) return term
    if ($ctx.reviewActive()) return REVIEW_TAB_ID
    return $ctx.session.currentSessionID() ?? $ctx.activePendingId()
  })
  $ctx.visibleTabId = visibleTabId
  const visibleSession = createMemo(() =>
    visible(
      $ctx.session.currentSessionID(),
      !!$ctx.terms.activeId() || $ctx.reviewActive() || $ctx.history() || !!overlay() || contextEmpty(),
    ),
  )
  reportVisibleSession($ctx.vscode, visibleSession)
  useSessionVisibility(visibleSession)
  const worktreeLabel = (wt: WorktreeState): string =>
    wt.label || firstOrderedTitle(sessionsForWorktree(wt.id), $ctx.worktreeTabOrder()[wt.id], wt.branch)
  $ctx.worktreeLabel = worktreeLabel
  const worktreeSubtitle = (wt: WorktreeState): string | undefined => {
    const label = worktreeLabel(wt)
    return label !== wt.branch ? wt.branch : undefined
  }
  $ctx.worktreeSubtitle = worktreeSubtitle
  const activity = createWorktreeActivity({
    managed: $ctx.managedSessions,
    local: $ctx.localSessionIDs,
    projects: projectSessionsLive,
    active: $ctx.activeProjectId,
    activityFor: $ctx.session.activityFor,
    inUseFor: $ctx.session.inUseFor,
    terminal: (id, project) => $ctx.terms.activityFor(`${project ?? $ctx.currentProjectId() ?? "single"}:${id ?? LOCAL}`),
    worktrees: (id) => (id ? $ctx.registry.ensure(id) : $ctx.registry.active()).worktrees(),
    subscribe: $ctx.vscode.onMessage,
  })
  $ctx.activity = activity
  const sessionActivity = createMemo(() =>
    strongest(
      $ctx.multiProject()
        ? $ctx.projectList()
            .filter((project) => $ctx.projectStates()[project.id])
            .flatMap((project) => [
              activity.project(project.id, null),
              ...$ctx.projectStates()[project.id]!.worktrees.map((worktree) => activity.project(project.id, worktree.id)),
            ])
        : [activity.local(), ...$ctx.worktrees().map((worktree) => activity.agent(worktree.id))],
    ),
  )
  createEffect(() => $ctx.vscode.postMessage({ type: "sessionActivity", state: sessionActivity() }))
  /** Worktrees sorted so that grouped items are always adjacent, respecting custom order if set. */
  const sortedWorktrees = createMemo(() => sortWorktrees($ctx.worktrees(), $ctx.sidebarWorktreeOrder()))
  $ctx.sortedWorktrees = sortedWorktrees
  const worktreesInSection = (id: string) => sortedWorktrees().filter((wt) => wt.sectionId === id)
  $ctx.worktreesInSection = worktreesInSection
  const ungrouped = createMemo(() => sortedWorktrees().filter((wt) => !wt.sectionId))
  const topLevelItems = createMemo((): TopLevelItem[] =>
    buildTopLevelItems($ctx.sections(), ungrouped(), sortedWorktrees(), $ctx.sidebarWorktreeOrder()),
  )
  $ctx.topLevelItems = topLevelItems
}
