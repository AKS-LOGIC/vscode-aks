/** @jsxImportSource solid-js */
import { LOCAL } from "../navigate"
import { createProjectHydration } from "../project/hydration"
import { createProjectStateHandlers } from "../project/state-handlers"
import { createProjectStateRouter } from "../project/state"
import { createSidebarScrollPreserver } from "../sidebar-scroll"
import { createTargetRememberer } from "../project/selection"
import { switchProject } from "../project/switch"
import { type AgentManagerStateMessage } from "../../src/types/messages"
import type { Ctx } from "./context"

export function setupStateRouter ($ctx: Ctx) {
  const router = createProjectStateRouter({
    catalog: $ctx.projectList,
    apply: (state) => applyActiveState(state),
    pruneLive: (ids) => $ctx.projectLive.prune(ids),
  })
  const stateHandlers = createProjectStateHandlers({
    setMulti: $ctx.setMultiProject,
    setProjects: $ctx.setProjectList,
    setStates: $ctx.setProjectStates,
    prune: (ids) => $ctx.registry.prune(ids),
    ensure: (id) => $ctx.registry.ensure(id),
    active: () => $ctx.registry.active(),
    routeCatalog: router.routeCatalog,
    routeState: router.routeState,
    isActive: $ctx.isActivePayload,
    pending: () => $ctx.pendingNewSection,
    setPending: (value) => ($ctx.pendingNewSection = value),
    rename: $ctx.setRenamingSection,
    font: (font) => font && $ctx.setTerminalFont(font),
    ...$ctx.browser.bind($ctx.session.currentSessionID),
  })
  $ctx.stateHandlers = stateHandlers
  const preserveSidebarScroll = createSidebarScrollPreserver(() => $ctx.selection() ?? $ctx.session.currentSessionID())
  $ctx.preserveSidebarScroll = preserveSidebarScroll
  const applyActiveState = createProjectHydration({
    switch: (state) => applyProjectSwitch(state),
    restricted: $ctx.setRestricted,
    repo: $ctx.setIsGitRepo,
    loaded: () => $ctx.setWorktreesLoaded(true),
    sessionsLoaded: () => $ctx.setSessionsLoaded(true),
    style: $ctx.diffStyle.setStyle,
    markdown: $ctx.markdown.setRender,
    current: $ctx.session.currentSessionID,
    settingUp: () => !!$ctx.settingUpSelection(),
    sessions: $ctx.session.sessions,
    tabs: $ctx.localSessionIDs,
    closed: $ctx.closedSet,
    pending: $ctx.isPending,
    setTabs: $ctx.setLocalSessionIDs,
    terminals: () => $ctx.terms.forSelection($ctx.nsKey(LOCAL)),
    draft: $ctx.addPendingTab,
    restore: {
      selectLocal: $ctx.selectLocal,
      selectWorktree: $ctx.selectWorktree,
      focusLocal: $ctx.focusLocalSession,
      focusManaged: $ctx.focusManagedSession,
      setSelection: $ctx.setSelection,
      setActivePendingId: $ctx.setActivePendingId,
    },
    focus: $ctx.requestChatFocus,
    sidebar: $ctx.sidebar.hydrate,
  })

  const applyProjectSwitch = (state: AgentManagerStateMessage): "first" | "switched" | "same" => {
    return switchProject({
      id: state.projectId,
      current: $ctx.currentProjectId,
      set: $ctx.setCurrentProjectId,
      first: () => undefined,
      close: () => {
        $ctx.saveTabMemory(true)
        $ctx.setSelection(null)
        $ctx.terms.setActiveId(undefined)
        $ctx.setActivePendingId(undefined)
        $ctx.session.clearCurrentSession()
        $ctx.setReviewActive(false)
      },
      history: () =>
        state.projectId && $ctx.historySwitches().includes(state.projectId)
          ? $ctx.setHistorySwitches((prev) => prev.filter((id) => id !== state.projectId))
          : $ctx.closeHistory(),
    })
  }
  createTargetRememberer({
    pid: $ctx.activeProjectId,
    enabled: $ctx.multiProject,
    applied: $ctx.currentProjectId,
    selection: $ctx.selection,
    owns: (sel) => $ctx.worktrees().some((wt) => wt.id === sel),
    sessionId: () => ($ctx.reviewActive() ? undefined : $ctx.session.currentSessionID()),
    post: $ctx.vscode.postMessage,
  })
}
