/** @jsxImportSource solid-js */
import { REVIEW_TAB_ID } from "../tab-ids"
import { buildProjectNavEntries, createProjectNav } from "../project-nav"
import { buildShortcutMap, buildSidebarOrder } from "../section-helpers"
import { createMemo } from "solid-js"
import { projectLocalIds } from "../project/local-tabs"
import { randomColor } from "../section-colors"
import { reviewOpen as isReviewOpen } from "../project/review-state"
import { selectLocalAction, selectWorktreeAction } from "../selection-actions"
import type { Ctx } from "./context"

export function setupSidebarNav ($ctx: Ctx) {
  const sidebarOrder = createMemo(() =>
    buildSidebarOrder($ctx.topLevelItems(), $ctx.sortedWorktrees(), $ctx.sections(), $ctx.worktreesInSection),
  )
  $ctx.sidebarOrder = sidebarOrder
  /** Map from sidebar item id → 1-based shortcut number (⌘1 for LOCAL, ⌘2 for first worktree, etc.) */
  const shortcutMap = createMemo(() => buildShortcutMap(sidebarOrder()))
  $ctx.shortcutMap = shortcutMap
  const projectShortcutMap = createMemo(() =>
    buildShortcutMap(buildProjectNavEntries($ctx.projectList(), $ctx.projectStates()).map((entry) => ({ id: entry.id }))),
  )
  $ctx.projectShortcutMap = projectShortcutMap

  const moveToSection = (ids: string[], sec: string | null) =>
    $ctx.vscode.postMessage({ type: "agentManager.moveToSection", worktreeIds: ids, sectionId: sec })
  $ctx.moveToSection = moveToSection
  const moveSection = (sectionId: string, dir: -1 | 1) =>
    $ctx.vscode.postMessage({ type: "agentManager.moveSection", sectionId, dir })
  $ctx.moveSection = moveSection
  const newSection = (ids?: string[]) => {
    $ctx.pendingNewSection = true
    $ctx.vscode.postMessage({
      type: "agentManager.createSection",
      name: $ctx.t("agentManager.section.defaultName"),
      color: randomColor(),
      worktreeIds: ids,
    })
  }
  $ctx.newSection = newSection

  const scrollIntoView = (el: HTMLElement) => el.scrollIntoView({ block: "nearest", behavior: "smooth" })
  $ctx.scrollIntoView = scrollIntoView

  const focusSidebarItem = (item: { type: string; id: string }) => {
    if (item.type === "local") selectLocal()
    else if (item.type === "wt") selectWorktree(item.id)
    $ctx.requestChatFocus(true)
    const el = document.querySelector(`[data-sidebar-id="${item.id}"]`)
    if (el instanceof HTMLElement) scrollIntoView(el)
  }

  const projectNav = createProjectNav(
    {
      multiProject: $ctx.multiProject,
      sidebarOrder,
      focus: focusSidebarItem,
      projects: $ctx.projectList,
      states: $ctx.projectStates,
      activeProjectId: $ctx.activeProjectId,
      selection: $ctx.selection,
      currentSessionID: $ctx.session.currentSessionID,
    },
    $ctx.activateSelection,
    scrollIntoView,
  )
  $ctx.projectNav = projectNav

  // Navigate tabs with Cmd+Alt+Left/Right
  const navigateTab = (direction: "left" | "right") => {
    const ids = $ctx.tabIds()
    if (ids.length === 0) return
    const idx = ids.indexOf($ctx.visibleTabId() ?? "")
    if (idx === -1) return
    const next = direction === "left" ? idx - 1 : idx + 1
    if (next < 0 || next >= ids.length) return
    $ctx.focusTab(ids[next]!)
    $ctx.requestChatFocus(true)
  }
  $ctx.navigateTab = navigateTab

  const selectionDeps = {
    saveTabMemory: $ctx.saveTabMemory,
    setReviewActive: $ctx.setReviewActive,
    setSelection: $ctx.setSelection,
    post: (msg: unknown) => $ctx.vscode.postMessage(msg as never),
    tabMemory: $ctx.tabMemory,
    sessionMemory: (sel: string) => $ctx.registry.active().sessionRestore.get(sel),
    terms: $ctx.terms,
    nsKey: $ctx.nsKey,
    activateTerminal: (id: string) => $ctx.termHandlers.activate(id),
    setActivePendingId: $ctx.setActivePendingId,
    focusLocal: $ctx.focusLocalSession,
    selectSession: $ctx.session.selectSession,
    clearSession: $ctx.session.clearCurrentSession,
    resetSession: () => $ctx.session.setCurrentSessionID(undefined),
    isPending: $ctx.isPending,
    isReviewTab: (remembered: string | undefined, sel: string) =>
      remembered === REVIEW_TAB_ID && isReviewOpen($ctx.reviewOpenByContext(), $ctx.currentProjectId() ?? "single", sel),
  }

  const selectLocal = () => {
    const pid = $ctx.currentProjectId() ?? ""
    selectLocalAction(
      selectionDeps,
      $ctx.localSessions(),
      projectLocalIds($ctx.multiProject() ? $ctx.projectStates()[pid] : undefined),
    )
    $ctx.requestChatFocus()
  }
  $ctx.selectLocal = selectLocal

  const selectWorktree = (worktreeId: string) => {
    const ids = $ctx.managedSessions()
      .filter((item) => item.worktreeId === worktreeId)
      .map((item) => item.id)
    selectWorktreeAction(selectionDeps, worktreeId, $ctx.sessionsForWorktree(worktreeId), ids)
    $ctx.requestChatFocus()
  }
  $ctx.selectWorktree = selectWorktree
}
