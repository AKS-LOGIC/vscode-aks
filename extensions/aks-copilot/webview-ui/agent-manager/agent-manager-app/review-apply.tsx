/** @jsxImportSource solid-js */
import { LOCAL } from "../navigate"
import { PENDING_PREFIX } from "../tab-ids"
import { SidePanel } from "../side-panel-layout"
import { createApplyToLocal } from "../apply-to-local"
import { createMemo } from "solid-js"
import { createPRNavigation } from "../pr/PRPanelHost"
import { reportRemoteSessions } from "../remote-sessions"
import { resolveRunScriptRequest } from "../terminal"
import { reviewOpen as isReviewOpen, setReviewOpen } from "../project/review-state"
import { type TerminalDestination } from "../../src/types/messages"
import type { Ctx } from "./context"

export function setupReviewApply ($ctx: Ctx) {
  const tabMemory = () => $ctx.registry.active().tabMemory.all()
  $ctx.tabMemory = tabMemory
  const reviewOpen = createMemo(() => {
    const sel = $ctx.selection()
    if (sel === null) return false
    return isReviewOpen($ctx.reviewOpenByContext(), $ctx.currentProjectId() ?? "single", sel)
  })
  $ctx.reviewOpen = reviewOpen
  const setReviewOpenForContext = (context: string, open: boolean) =>
    $ctx.setReviewOpenByContext((prev) => setReviewOpen(prev, $ctx.currentProjectId() ?? "single", context, open))
  $ctx.setReviewOpenForContext = setReviewOpenForContext
  const setReviewOpenForSelection = (open: boolean) => {
    const sel = $ctx.selection()
    if (sel === null) return
    setReviewOpenForContext(sel, open)
  }
  $ctx.setReviewOpenForSelection = setReviewOpenForSelection
  const apply = createApplyToLocal({
    vscode: $ctx.vscode,
    dialog: $ctx.dialog,
    t: $ctx.t,
    selection: $ctx.selection,
    local: LOCAL,
    worktrees: $ctx.worktrees,
    diffDatas: $ctx.diffDatas,
    diffLoading: $ctx.diffLoading,
    track: $ctx.metrics.track,
    projectId: $ctx.activeProjectId,
  })
  $ctx.apply = apply
  const openApplyDialog = apply.openApplyDialog
  $ctx.openApplyDialog = openApplyDialog
  const openWorktreeDirectory = () => {
    const sel = $ctx.selection()
    if (!sel || sel === LOCAL) return
    $ctx.vscode.postMessage({ type: "agentManager.openWorktree", worktreeId: sel })
  }
  $ctx.openWorktreeDirectory = openWorktreeDirectory
  const openWindow = $ctx.metrics.click("open_worktree_window", "tab_toolbar", openWorktreeDirectory)
  $ctx.openWindow = openWindow
  const togglePRPanel = () => {
    const opening = $ctx.sidePanel() !== SidePanel.PR
    $ctx.panels.toggle(SidePanel.PR)
    $ctx.closeHistory()
    if ($ctx.reviewActive()) $ctx.closeReviewTab()
    if (!opening) return
    const sel = $ctx.selection()
    if (sel && sel !== LOCAL)
      $ctx.vscode.postMessage({ type: "agentManager.refreshPR", projectId: $ctx.activeProjectId(), worktreeId: sel })
  }
  $ctx.togglePRPanel = togglePRPanel
  const openSelectedPR = () => {
    const sel = $ctx.selection()
    if (!sel || sel === LOCAL || !$ctx.prStatuses()[sel]) return
    $ctx.metrics.track("open_pull_request", "keyboard_shortcut")
    togglePRPanel()
  }
  $ctx.openSelectedPR = openSelectedPR
  const comments = createPRNavigation({
    project: $ctx.currentProjectId,
    active: $ctx.activeProjectId,
    selection: $ctx.selection,
    select: ({ projectId, worktreeId }) => {
      if ($ctx.multiProject() && projectId) return $ctx.activateSelection({ projectId, kind: "worktree", worktreeId })
      if ($ctx.selection() !== worktreeId) $ctx.selectWorktree(worktreeId)
    },
    visible: () => $ctx.panels.selected() === SidePanel.PR && !$ctx.history() && !$ctx.reviewActive(),
    open: () => {
      $ctx.closeHistory()
      if ($ctx.reviewActive()) $ctx.closeReviewTab()
      $ctx.panels.open(SidePanel.PR)
    },
    refresh: ({ projectId, worktreeId }) =>
      $ctx.vscode.postMessage({ type: "agentManager.refreshPR", projectId, worktreeId }),
  })
  $ctx.comments = comments

  const runWorktree = (id: string, destination: TerminalDestination) => {
    const state = $ctx.runStatuses()[id]?.state ?? "idle"
    if (state === "running" || state === "stopping") {
      $ctx.vscode.postMessage({ type: "agentManager.stopRunScript", worktreeId: id })
      return
    }
    $ctx.vscode.postMessage(resolveRunScriptRequest(id, destination))
  }
  $ctx.runWorktree = runWorktree

  const configureRunScript = () => $ctx.vscode.postMessage({ type: "agentManager.configureRunScript" })
  $ctx.configureRunScript = configureRunScript

  const runSelected = () => {
    const sel = $ctx.selection()
    if (sel) runWorktree(sel, $ctx.sideCtl.destination())
  }
  $ctx.runSelected = runSelected

  const isPending = (id: string) => id.startsWith(PENDING_PREFIX)
  $ctx.isPending = isPending
  reportRemoteSessions($ctx.vscode, $ctx.localSessionIDs, $ctx.managedSessions, isPending)
}
