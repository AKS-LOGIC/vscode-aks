import { createEffect, on, onCleanup } from "solid-js"
import { useVSCode } from "../../src/context/vscode"
import { useLanguage } from "../../src/context/language"
import { createDiffCommentForms } from "../../agent-manager/pr/diff-comment-forms"
import { handleDiffViewerMessage } from "./messages"
import { createDiffViewerState, post, type DiffViewerState } from "./state"

/**
 * Wires the diff-viewer state, PR comment forms, host messaging and window
 * events into a single controller consumed by `DiffViewerContent`.
 */
export function createDiffViewerController() {
  const vscode = useVSCode()
  const { t } = useLanguage()
  const state: DiffViewerState = createDiffViewerState(vscode, t)
  const forms = createDiffCommentForms({
    target: state.target,
    snapshot: state.prSnapshot,
    diffs: state.activeDiffs,
    worktree: () => "diff",
    canPublish: () => state.prMode(),
  })

  const unsubscribe = vscode.onMessage((msg) => handleDiffViewerMessage(msg, state))

  // Reset transient UI state when the active source changes. Comments are
  // discarded without confirmation; diff style goes back to
  // unified; in-flight revert indicators are cleared. The diffs list itself
  // is reset by the extension sending `diffs: []` before the new fetch.
  createEffect(
    on(state.currentSourceId, (id, prev) => {
      if (prev === undefined || id === prev) return
      state.setComments([])
      state.setDiffStyle(state.savedDiffStyle() ?? "unified")
      state.setReverting(new Set<string>())
      state.setNotice(undefined)
      state.setPRError(undefined)
      state.setPRMode(false)
    }),
  )

  // Fetch branches whenever the active source becomes the workspace one. The
  // extension owns the override state so we ask on every transition rather
  // than caching here.
  createEffect(
    on([state.context, state.isWorkspaceSource], ([, visible]) => {
      if (!visible) return
      state.setBranchesLoading(true)
      post({ type: "diffViewer.requestBranches" })
    }),
  )

  const handler = (event: MessageEvent) => {
    const msg = event.data
    if (msg?.type !== "appendReviewComments" || !Array.isArray(msg.comments)) return
    post({ type: "diffViewer.sendComments", comments: msg.comments, autoSend: !!msg.autoSend })
  }

  window.addEventListener("message", handler)
  onCleanup(() => {
    unsubscribe()
    window.removeEventListener("message", handler)
  })

  return { ...state, forms, t }
}
