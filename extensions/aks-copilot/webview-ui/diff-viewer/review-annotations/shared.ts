import type { AnnotationSide, DiffLineAnnotation } from "@pierre/diffs"
import type { UiI18nParams } from "@aks-copilot/ui/context"
import type { WorktreeFileDiff } from "../../src/types/messages"
import type { ReviewComment } from "../review-comments"
import type { ReviewCommentEntry } from "../../src/types/messages"
import { post } from "../../src/utils/webview-message"

export interface AnnotationLabels {
  commentOnLine: (line: number) => string
  editCommentOnLine: (line: number) => string
  placeholder: string
  cancel: string
  comment: string
  send: string
  save: string
  sendToChat: string
  edit: string
  delete: string
}

export interface CommentFormActions {
  body: string
  onBodyChange: (body: string) => void
  onSave: (body: string, selectedText: string) => void
  onSend: (body: string, selectedText: string) => void
  onGithubSuccess: () => void
  onCancel: () => void
  onDestination: (value: "local" | "github") => void
}

export type CommentFormMount = (
  host: HTMLElement,
  meta: AnnotationMeta,
  actions: CommentFormActions,
) => (() => void) | undefined

export function labels(t: (key: string, params?: UiI18nParams) => string): AnnotationLabels {
  return {
    commentOnLine: (line) => t("agentManager.review.commentOnLine", { line }),
    editCommentOnLine: (line) => t("agentManager.review.editCommentOnLine", { line }),
    placeholder: t("agentManager.review.commentPlaceholder"),
    cancel: t("common.cancel"),
    comment: t("agentManager.review.commentAction"),
    send: t("prompt.action.send"),
    save: t("common.save"),
    sendToChat: t("agentManager.review.sendToChat"),
    edit: t("common.edit"),
    delete: t("common.delete"),
  }
}

// A draft is the active unsaved inline comment composer opened from the gutter.
// It becomes a normal comment only after the user submits the textarea.
export interface AnnotationMeta {
  type: "comment" | "draft"
  comment: ReviewComment | null
  file: string
  side: AnnotationSide
  line: number
  endLine?: number
  editing?: boolean
  text?: string
  destination?: "local" | "github"
}

export type ReviewDraft = Pick<AnnotationMeta, "file" | "side" | "line" | "endLine">

export interface ReviewComposer {
  draft: AnnotationMeta | null
  edit: AnnotationMeta | null
}

export function createReviewComposer(): ReviewComposer {
  return { draft: null, edit: null }
}

export function clearReviewComposer(composer: ReviewComposer): void {
  composer.draft = null
  composer.edit = null
}

export function reviewComposerDraft(composer: ReviewComposer): ReviewDraft | null {
  const draft = composer.draft
  if (!draft || draft.type !== "draft") return null
  return { file: draft.file, side: draft.side, line: draft.line, endLine: draft.endLine }
}

export function reviewComposerEdit(composer: ReviewComposer): string | null {
  const edit = composer.edit
  if (!edit || edit.type !== "comment") return null
  return edit.comment?.id ?? null
}

type SpeechDraft = Pick<AnnotationMeta, "file" | "side" | "line" | "endLine">

export function reviewDraftSpeechKey(draft: SpeechDraft): string {
  return `draft:${draft.file}:${draft.side}:${draft.line}:${draft.endLine ?? draft.line}`
}

export function reviewEditSpeechKey(id: string): string {
  return `edit:${id}`
}

export function reviewAnnotationSpeechKey(meta: AnnotationMeta): string | undefined {
  if (meta.type === "draft") return reviewDraftSpeechKey(meta)
  if (!meta.editing || !meta.comment) return undefined
  return reviewEditSpeechKey(meta.comment.id)
}

export interface AnnotationHandlers {
  track?: (meta: AnnotationMeta, host: HTMLElement, dispose: () => void) => void
  diffs: WorktreeFileDiff[]
  editing: string | null
  setEditing: (id: string | null) => void
  addComment: (file: string, side: AnnotationSide, line: number, text: string, selectedText: string) => void
  sendComment: (file: string, side: AnnotationSide, line: number, text: string, selectedText: string) => void
  updateComment: (id: string, text: string) => void
  deleteComment: (id: string) => void
  cancelDraft: () => void
  completeRemoteDraft?: (meta: AnnotationMeta) => void
  /** Remember the destination so the next comment keeps the same choice. */
  onDestination?: (value: "local" | "github") => void
  mount?: CommentFormMount
  labels: AnnotationLabels
  activeTerminalId: () => string | undefined
  speech?: {
    active: () => boolean
    render: (meta: AnnotationMeta, textarea: HTMLTextAreaElement) => HTMLElement | undefined
    down: (meta: AnnotationMeta, event: KeyboardEvent, submit: () => void) => boolean
    up: (meta: AnnotationMeta, event: KeyboardEvent) => boolean
  }
}

export function focusWhenConnected(el: HTMLElement): () => void {
  if (el.isConnected) {
    el.focus()
    return () => {}
  }
  let attempts = 0
  let frame = 0
  const tick = () => {
    if (el.isConnected) {
      el.focus()
      return
    }
    attempts += 1
    if (attempts < 20) frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(frame)
}

// Keep composer text off the disposable annotation DOM without making each keystroke reactive.
export function trackText(meta: AnnotationMeta, textarea: HTMLTextAreaElement, fallback = ""): void {
  textarea.value = meta.text ?? fallback
  textarea.addEventListener("input", () => {
    meta.text = textarea.value
  })
}

export function makeIcon(pathData: string): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg"
  const svg = document.createElementNS(ns, "svg")
  svg.setAttribute("width", "14")
  svg.setAttribute("height", "14")
  svg.setAttribute("viewBox", "0 0 16 16")
  svg.setAttribute("fill", "currentColor")
  const path = document.createElementNS(ns, "path")
  path.setAttribute("d", pathData)
  svg.appendChild(path)
  return svg
}

export function makeActionButton(title: string, icon: SVGSVGElement, action: () => void): HTMLButtonElement {
  const button = document.createElement("button")
  button.className = "am-annotation-icon-btn"
  button.title = title
  button.appendChild(icon)
  button.addEventListener("click", (event) => {
    event.stopPropagation()
    action()
  })
  return button
}

export function sendReviewComments(comments: ReviewCommentEntry[], activeTerminalId?: string): void {
  post({
    type: activeTerminalId ? "appendReviewCommentsToTerminal" : "appendReviewComments",
    comments,
    autoSend: true,
    targetTerminalId: activeTerminalId,
  })
}
