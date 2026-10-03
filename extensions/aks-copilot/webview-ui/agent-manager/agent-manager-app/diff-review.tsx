/** @jsxImportSource solid-js */
import { DiffScopeControls } from "../../diff-viewer/DiffScopeControls"
import { LOCAL } from "../navigate"
import { SidePanel } from "../side-panel-layout"
import { createDiffReviewScope } from "../diff-review-scope"
import { createEffect, createMemo, onCleanup, untrack } from "solid-js"
import { createPRDiffCommentState } from "../pr/diff-comment-state"
import { createPRReview } from "../pr/review"
import { createRevertFile } from "../revert-file"
import { diffDataKey, wireDiffId } from "../worktree-diffs"
import { reviewComments as readReviewComments, setReviewComments } from "../project/review-state"
import { showToast } from "@aks-copilot/ui/toast"
import { type ReviewComment } from "../../diff-viewer/review-comments"
import type { Ctx } from "./context"

export function setupDiffReview ($ctx: Ctx) {
  const diffCtx = createMemo(() => $ctx.selection() ?? undefined)
  $ctx.diffCtx = diffCtx

  const activeDiffSession = createMemo(() => {
    const sel = $ctx.selection()
    if (!sel) return undefined
    const current = $ctx.session.currentSessionID()
    if (sel === LOCAL) {
      if (current && $ctx.localSessionIDs().includes(current) && !$ctx.isPending(current)) return current
      return $ctx.localSessionIDs().find((id) => !$ctx.isPending(id))
    }
    if (current) {
      const item = $ctx.managedSessions().find((entry) => entry.id === current)
      if (item?.worktreeId === sel) return current
    }
    return $ctx.managedSessions().find((entry) => entry.worktreeId === sel)?.id
  })
  $ctx.activeDiffSession = activeDiffSession

  const review = createDiffReviewScope({
    ctx: diffCtx,
    key: () => diffCtx() && diffDataKey($ctx.currentProjectId(), diffCtx()!),
    session: activeDiffSession,
    panelOpen: $ctx.diffOpen,
    reviewActive: $ctx.reviewActive,
    vscode: $ctx.vscode,
    project: $ctx.activeProjectId,
  })
  $ctx.review = review
  // The composite id (ctx#scope) the extension keys diff data by.
  const diffScopeId = review.id
  $ctx.diffScopeId = diffScopeId

  const reviewComments = createMemo(() => {
    const key = diffScopeId()
    if (!key) return [] as ReviewComment[]
    return readReviewComments($ctx.reviewCommentsByContext(), $ctx.currentProjectId() ?? "single", key)
  })
  $ctx.reviewComments = reviewComments
  const setReviewCommentsForSelection = (comments: ReviewComment[]) => {
    const key = diffScopeId()
    if (!key) return
    $ctx.setReviewCommentsByContext((prev) => setReviewComments(prev, $ctx.currentProjectId() ?? "single", key, comments))
  }
  $ctx.setReviewCommentsForSelection = setReviewCommentsForSelection
  const diffScopeControls = (compact: boolean) => <DiffScopeControls {...review.controls()} compact={compact} />
  $ctx.diffScopeControls = diffScopeControls
  const remote = createPRReview({
    context: diffCtx,
    project: $ctx.activeProjectId,
    current: () => $ctx.session.currentSessionID() ?? $ctx.activePendingId(),
    sessions: $ctx.session.sessions,
    managed: $ctx.managedSessions,
    statuses: $ctx.prStatuses,
    select: review.select,
    show: () => {
      $ctx.closeHistory()
      $ctx.setReviewActive(false)
      $ctx.panels.open(SidePanel.Diff)
    },
  })
  $ctx.remote = remote
  const prDiffComments = createPRDiffCommentState({
    post: $ctx.vscode.postMessage,
    onMessage: $ctx.vscode.onMessage,
    project: $ctx.activeProjectId,
    statuses: $ctx.prStatuses,
  })
  $ctx.prDiffComments = prDiffComments
  createEffect(() => {
    const ctx = diffCtx()
    if (!ctx || (!$ctx.diffOpen() && !$ctx.reviewActive())) return
    prDiffComments.load(ctx)
  })
  createEffect(() => {
    const panel = $ctx.diffOpen()
    const active = $ctx.reviewActive()
    const id = review.id()

    if ((panel || active) && id) {
      untrack(() => $ctx.diffs.retain(id))
      $ctx.vscode.postMessage({ type: "agentManager.startDiffWatch", projectId: $ctx.activeProjectId(), ...wireDiffId(id) })
      return
    }

    $ctx.setDiffLoading(false)
    $ctx.vscode.postMessage({ type: "agentManager.stopDiffWatch", projectId: $ctx.activeProjectId() })
  })

  onCleanup(() => {
    if ($ctx.diffOpen() || $ctx.reviewActive()) {
      $ctx.vscode.postMessage({ type: "agentManager.stopDiffWatch", projectId: $ctx.activeProjectId() })
    }
  })

  const openReviewTab = () => {
    const sel = $ctx.selection()
    if (sel === null) return
    $ctx.terms.setActiveId(undefined)
    $ctx.setReviewOpenForContext(sel, true)
    $ctx.setReviewActive(true)
    $ctx.diffPanels.focusReview()
  }
  $ctx.openReviewTab = openReviewTab

  // Deferred close: flip signal immediately for instant UI feedback,
  // the <Show> unmount triggers heavy FileDiff cleanup but the tab bar
  // and chat view are already visible before that work runs.
  const closeReviewTab = (focus = true) => {
    $ctx.freezeTabs()
    $ctx.setReviewActive(false)
    $ctx.setReviewOpenForSelection(false)
    if (focus) $ctx.tabFocus.restore()
  }
  $ctx.closeReviewTab = closeReviewTab

  const reviewDiffs = createMemo(() => {
    const data = $ctx.diffDatas()
    const key = diffScopeId()
    if (!key) return []
    return data[diffDataKey($ctx.activeProjectId(), key)] ?? []
  })
  $ctx.reviewDiffs = reviewDiffs

  const diffNotice = createMemo(() => {
    const key = diffScopeId()
    if (!key) return undefined
    return $ctx.diffNotices()[diffDataKey($ctx.activeProjectId(), key)]
  })
  $ctx.diffNotice = diffNotice

  const requestDiffFile = (file: string) => {
    const id = diffScopeId()
    if (!id) return
    $ctx.diffs.requestDiffFile(id, file)
  }
  $ctx.requestDiffFile = requestDiffFile

  const diffFileLoadingForCurrent = createMemo(() => $ctx.diffs.diffFileLoadingFor(diffScopeId))
  $ctx.diffFileLoadingForCurrent = diffFileLoadingForCurrent
  const diffLoadingForCurrent = createMemo(() => $ctx.diffs.diffLoadingFor(diffScopeId))
  $ctx.diffLoadingForCurrent = diffLoadingForCurrent

  const revertCtl = createRevertFile(diffScopeId, diffCtx, () => review.scope(), $ctx.vscode, showToast, $ctx.t, $ctx.activeProjectId)
  $ctx.revertCtl = revertCtl

  createEffect(() => $ctx.diffOpen() && $ctx.setDiffMounted(true))
}
