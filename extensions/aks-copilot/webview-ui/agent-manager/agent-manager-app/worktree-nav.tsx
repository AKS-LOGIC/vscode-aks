/** @jsxImportSource solid-js */
import { LOCAL, canOpenRootSession } from "../navigate"
import { createSidebarSearch, type SidebarSearchItem } from "../sidebar-search"
import { cycleAgent as cycle } from "../../src/context/session-agent"
import type { Ctx } from "./context"

export function setupWorktreeNav ($ctx: Ctx) {
  const addSessionToCurrentWorktree = (sid: string) => {
    const sel = $ctx.selection()
    if (!sel || sel === LOCAL || !canOpenRootSession(sid, $ctx.session.sessions())) return false
    const current = $ctx.managedSessions().find((entry) => entry.id === sid)
    if (current?.worktreeId) return focusManagedSession(current.worktreeId, sid)
    $ctx.saveTabMemory()
    $ctx.closeHistory()
    $ctx.setReviewActive(false)
    $ctx.appendToTabOrder(sel, sid)
    $ctx.evictLocal(sid)
    $ctx.vscode.postMessage({ type: "agentManager.addSessionToWorktree", worktreeId: sel, sessionId: sid })
    return true
  }
  $ctx.addSessionToCurrentWorktree = addSessionToCurrentWorktree

  const focusManagedSession = (worktreeId: string, sid: string, scrollToBottom = false) => {
    $ctx.selectWorktree(worktreeId)
    $ctx.closeHistory()
    $ctx.terms.setActiveId(undefined)
    $ctx.setActivePendingId(undefined)
    $ctx.setReviewActive(false)
    $ctx.session.selectSession(sid, { scrollToBottom })
    $ctx.requestChatFocus()
    return true
  }
  $ctx.focusManagedSession = focusManagedSession

  const focusExistingSession = (sid: string) => {
    if ($ctx.localSessionIDs().includes(sid)) {
      $ctx.focusLocalSession(sid)
      return true
    }
    const item = $ctx.managedSessions().find((entry) => entry.id === sid)
    if (!item?.worktreeId) return false
    return focusManagedSession(item.worktreeId, sid)
  }
  $ctx.focusExistingSession = focusExistingSession

  const sidebarSearch = createSidebarSearch({
    worktrees: $ctx.sortedWorktrees,
    sections: $ctx.sections,
    local: $ctx.localSessions,
    localBranch: $ctx.repoBranch,
    selection: $ctx.selection,
    sessionId: $ctx.session.currentSessionID,
    activityFor: $ctx.session.activityFor,
    label: $ctx.worktreeLabel,
    sessions: $ctx.sessionsForWorktree,
    pending: $ctx.isPending,
    busy: (id) => $ctx.busyWorktrees().has(id) || ($ctx.runStatuses()[id]?.state ?? "idle") !== "idle",
    t: $ctx.t,
  })
  $ctx.sidebarSearch = sidebarSearch
  const focusSidebarSearchItem = (item: SidebarSearchItem) => {
    if (item.section?.collapsed)
      $ctx.vscode.postMessage({ type: "agentManager.toggleSectionCollapsed", sectionId: item.section.id })
    $ctx.closeHistory()
    if (item.kind === "local") return $ctx.selectLocal()
    if (item.kind === "worktree") return $ctx.selectWorktree(item.worktreeId)
    if (item.location === "local") $ctx.selectLocal()
    if (item.location === "worktree" && item.worktreeId) $ctx.selectWorktree(item.worktreeId)
    $ctx.terms.setActiveId(undefined)
    $ctx.setReviewActive(false)
    $ctx.setActivePendingId(undefined)
    $ctx.session.selectSession(item.sessionId)
  }
  $ctx.focusSidebarSearchItem = focusSidebarSearchItem

  const cycleAgent = (direction: 1 | -1) => {
    const id = $ctx.session.currentSessionID() ?? $ctx.activePendingId()
    cycle({
      agents: $ctx.session.agents(),
      scope: id,
      direction,
      selected: $ctx.session.selectedAgent,
      select: $ctx.session.selectAgent,
    })
  }
  $ctx.cycleAgent = cycleAgent
}
