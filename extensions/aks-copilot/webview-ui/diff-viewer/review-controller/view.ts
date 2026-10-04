import { createEffect, createMemo, createSignal, on, type Accessor } from "solid-js"
import type { DiffLineAnnotation } from "@pierre/diffs"
import type { DiffHandle } from "@aks-copilot/ui/pierre"
import type { VirtualizerHandle } from "virtua/solid"
import type { PRComment } from "../../../src/webview-shared/pr-types.ts"
import { useLanguage } from "../../src/context/language"
import { useVSCode } from "../../src/context/vscode"
import type { WorktreeFileDiff } from "../../src/types/messages"
import { createReviewComposer, type AnnotationMeta, type ReviewComposer, type CommentFormMount } from "../review-annotations"
import type { ReviewComment } from "../review-comments"
import { createReviewOpenState } from "../review-state"
import { createReviewScrollPreserver } from "../review-scroll"
import { createDiffRows } from "../diff-state"
import { createDiffRequests } from "../diff-requests"
import { treeOrder } from "../file-tree-utils"
import { isDiffExpandable, shouldVirtualizeDiff } from "../diff-open-policy"
import { isMarkdownFile } from "../MarkdownDiffView"
import { createReactionController } from "../../agent-manager/pr/pr-comment-state"
import { createRemoteCommentController, createRemoteFocus, type DiffAnnotationMeta } from "../remote-comment-renderer"
import { keepsNativeFocus, reviewFocus } from "../review-setup"
import { createReviewController } from "./controller"
import type { CommentsGithub } from "../comments-github"

export interface ReviewViewProps {
  diffs: WorktreeFileDiff[]
  loadingFiles?: Set<string>
  comments: ReviewComment[]
  onCommentsChange: (comments: ReviewComment[]) => void
  composer?: ReviewComposer
  sessionKey?: string
  active?: boolean
  activeTerminalId?: string
  onSendClick?: () => void
  onSendAll?: () => void
  remoteComments?: PRComment[]
  projectId?: string
  worktreeId?: string
  remoteTarget?: (comment: PRComment) => import("../../../src/shared/pr-comment-actions").PRTarget | undefined
  applySuggestions?: boolean
  focusedComment?: { id: string; file: string }
  markdownRender?: boolean
  onRequestDiff?: (file: string) => void
  onOpenFile?: (file: string, line?: number) => void
  canComment?: boolean
  commentForm?: CommentFormMount
  commentsGithub?: CommentsGithub
}

interface ReviewViewOverrides {
  commentForm?: CommentFormMount
  commentsGithub?: CommentsGithub
}

export function createReviewView(
  props: ReviewViewProps,
  root: Accessor<HTMLDivElement | undefined>,
  overrides?: ReviewViewOverrides,
) {
  const { t } = useLanguage()
  const vscode = useVSCode()
  const local = createReviewComposer()
  const state = createReviewOpenState(
    () => props.diffs,
    () => props.sessionKey,
  )
  const { open, setOpen } = state
  const sorted = createMemo(() => treeOrder(props.diffs))
  const rows = createDiffRows(sorted, () => props.sessionKey)
  const remote = createRemoteCommentController({
    key: () => props.sessionKey,
    comments: () => props.remoteComments,
    target: (comment) => props.remoteTarget?.(comment),
    applySuggestions: () => props.applySuggestions !== false,
    diffs: rows,
    active: () => true,
    activeTerminalId: () => props.activeTerminalId,
    onSendClick: props.onSendClick,
    onOpenFile: props.onOpenFile,
    onOpenUrl: (url) => vscode.postMessage({ type: "openExternal", url }),
    reactions: createReactionController({
      worktree: () => props.worktreeId,
      project: () => props.projectId,
      post: vscode.postMessage,
      onMessage: vscode.onMessage,
      fail: (error) => t("agentManager.pr.comment.reactionFailed", { error: error || t("common.requestFailed") }),
    }),
  })
  const [scroller, setScroller] = createSignal<HTMLDivElement>()
  const [virtualizer, setVirtualizer] = createSignal<VirtualizerHandle>()
  const [focused, setFocused] = createSignal<string>()
  const focus = createRemoteFocus(root, setFocused, { root: scroller, to: (offset) => virtualizer()?.scrollTo(offset) })
  const focusViewport = () => (scroller() ? reviewFocus(scroller) : reviewFocus(root))
  const handles = new Map<string, DiffHandle>()
  const reveal = (file: string) => {
    const diff = props.diffs.find((item) => item.file === file)
    if (!diff || (props.markdownRender && isMarkdownFile(file)) || !shouldVirtualizeDiff(diff)) return true
    const target = props.focusedComment
    const anchor = target
      ? remote
          .map()
          .anchors.get(file)
          ?.find((item) => item.comments.some((comment) => comment.threadId === target.id))
      : undefined
    return anchor ? (handles.get(file)?.scrollToLine(anchor.line, anchor.side) ?? false) : false
  }
  const register = (file: string, handle: DiffHandle | undefined) => {
    if (!handle) return void handles.delete(file)
    handles.set(file, handle)
    if (focused() === file) reveal(file)
  }
  const comments = () => props.comments
  const review = createReviewController({
    diffs: () => props.diffs,
    rows,
    comments,
    setComments: (next) => props.onCommentsChange(next),
    composer: () => props.composer ?? local,
    key: () => props.sessionKey,
    preserveScroll: createReviewScrollPreserver(rows, virtualizer),
    focus: focusViewport,
    label: t,
    activeTerminalId: () => props.activeTerminalId,
    active: () => props.active !== false,
    canComment: () => props.canComment !== false,
    onSendClick: props.onSendClick,
    onSendAll: props.onSendAll,
    commentForm: () => overrides?.commentForm ?? props.commentForm,
    commentsGithub: overrides?.commentsGithub ?? props.commentsGithub,
  })
  const pinned = createMemo(() => {
    const keep = new Set(review.pinned())
    const target = focused()
    return rows().flatMap((diff, index) => (keep.has(index) || diff.file === target ? [index] : []))
  })
  const render = (annotation: DiffLineAnnotation<DiffAnnotationMeta>): HTMLElement | undefined => {
    if (annotation.metadata?.type === "remote") return remote.render(annotation.metadata)
    return review.buildAnnotation(annotation as DiffLineAnnotation<AnnotationMeta>)
  }
  const request = createDiffRequests({
    key: () => props.sessionKey,
    diffs: () => props.diffs,
    open,
    loading: () => props.loadingFiles,
    send: () => (props.active === false ? undefined : props.onRequestDiff),
    eager: false,
  })
  createEffect(
    on(
      () => [props.focusedComment, props.active, props.sessionKey, virtualizer()] as const,
      ([target]) => {
        if (!target || props.active === false) return focus.stop()
        focus.request(
          target.id,
          target.file,
          () => {
            remote.open(target.id)
            const diff = props.diffs.find((item) => item.file === target.file)
            if (!diff) return
            if (isDiffExpandable(diff) && !open().includes(target.file)) setOpen((prev) => [...prev, target.file])
            const index = rows().findIndex((item) => item.file === target.file)
            if (index >= 0) virtualizer()?.scrollToIndex(index, { offset: -8, smooth: false })
            request(diff)
          },
          () => remote.location(target.file, target.id),
          () => reveal(target.file),
        )
      },
    ),
  )
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return
    if (keepsNativeFocus(event.target) || props.canComment === false || !comments().length) return
    event.preventDefault()
    event.stopPropagation()
    review.sendAllToChat()
  }
  return {
    open,
    setOpen,
    rows,
    remote,
    register,
    scroller,
    setScroller,
    virtualizer,
    setVirtualizer,
    comments,
    review,
    pinned,
    render,
    request,
    handleKeyDown,
    commentsByFile: review.commentsByFile,
    handleGutterClick: review.handleGutterClick,
    sendAllClick: review.sendAllClick,
    sendAllToGithub: review.sendAllToGithub,
    sendAllGithubCount: review.sendAllGithubCount,
    sendAllGithubAvailable: review.sendAllGithubAvailable,
    sendAllPending: review.sendAllPending,
    sendAllError: review.sendAllError,
  }
}
