import { createMemo, createSignal } from "solid-js"
import { useLanguage } from "../../../src/context/language"
import { useVSCode } from "../../../src/context/vscode"
import type { PRCommentRequest, PRTarget } from "../../../../src/shared/pr-comment-actions"
import { reviewRequest } from "../pr-review-request"
import { blank, drafts, setDrafts } from "./store"
import type { Draft, Props } from "./types"

export interface CommentFormApi {
  props: Props
  state: () => Draft
  patch: (value: Partial<Draft>, id?: string) => void
  key: () => string
  compact: () => boolean
  cancellable: () => boolean
  expanded: () => boolean
  placeholder: () => string
  label: () => string
  ready: () => boolean
  suggestion: () => boolean | undefined
  published: () => (PRTarget & { commentId: string }) | undefined
  own: () => boolean | undefined
  destination: () => "local" | "github"
  github: () => { prNumber: number; prUrl: string; snapshotId: string; closed: boolean } | undefined
  setEditor: (node: HTMLInputElement | undefined) => void
  focusEditor: () => void
  suggest: () => void
  open: () => void
  cancel: () => void
  sendKilo: () => void
  saveLocal: () => void
  sendGithub: () => void
  sendPrimary: () => void
  submit: (deleting?: boolean) => void
}

export function useCommentForm(props: Props): CommentFormApi {
  const { t } = useLanguage()
  const vscode = useVSCode()
  let editor: HTMLInputElement | undefined
  // The discriminated union does not narrow inside JSX callbacks, so read the
  // diff-only fields through accessors that keep TypeScript happy.
  const github = () => (props.action === "diff" ? props.github : undefined)
  const key = createMemo(() =>
    JSON.stringify([
      props.projectId,
      props.worktreeId,
      props.action,
      props.action === "reply" ? props.threadId : props.action === "diff" ? props.file : props.prUrl,
      props.action === "edit" ? props.commentId : undefined,
      props.action === "diff" ? [props.file, props.side, props.startLine, props.endLine] : undefined,
      props.action === "diff" ? [props.github?.prNumber, props.github?.snapshotId] : undefined,
      props.action === "line" ? [props.snapshotId, props.path, props.side, props.startLine, props.endLine] : undefined,
      props.action === "review" ? [props.snapshotId, props.head] : undefined,
    ]),
  )
  const destination = () => {
    if (props.action !== "diff") return "local" as const
    return drafts[key()]?.destination ?? props.destination
  }
  const state = () =>
    drafts[key()] ??
    ((props.action === "line" || props.action === "diff") && props.initialBody
      ? { ...blank, body: props.initialBody }
      : blank)
  const [collapsed, setCollapsed] = createSignal<string>()
  const compact = () => props.action === "reply" || props.action === "create"
  const cancellable = () => props.action === "edit" || props.action === "diff" || compact()
  const expanded = () =>
    !!state().pending || state().open || (collapsed() !== key() && !!(state().body || state().error))
  const placeholder = () =>
    t(props.action === "reply" ? "agentManager.pr.comment.replyPlaceholder" : "agentManager.pr.comment.placeholder")
  const patch = (value: Partial<Draft>, id = key()) => setDrafts(id, (prev) => ({ ...(prev ?? blank), ...value }))
  const label = () =>
    props.action === "reply"
      ? t("agentManager.pr.comment.reply")
      : props.action === "review"
        ? t("agentManager.pr.review.summary")
        : props.action === "create" || props.action === "line" || props.action === "diff"
          ? t("agentManager.pr.comment.add")
          : t("common.edit")
  const ready = () =>
    !state().pending &&
    (props.action !== "line" || !props.closed) &&
    (props.action !== "review" ||
      (!props.closed && !props.blocked && (!props.own || !state().event || state().event === "COMMENT"))) &&
    (!!state().body.trim() || (props.action === "review" && state().event === "APPROVE"))
  const suggestion = () =>
    props.action === "reply" ||
    (props.action === "edit" && props.suggestion) ||
    (props.action === "line" && props.side === "RIGHT" && props.source !== undefined)
  const published = () =>
    props.action === "edit" && props.published ? { ...props.published, commentId: props.commentId } : undefined
  const own = () => props.action === "review" && props.own

  function suggest() {
    if (!editor || state().pending) return
    const body = editor.value
    const start = editor.selectionStart ?? body.length
    const end = editor.selectionEnd ?? start
    const code = props.action === "line" ? (props.source ?? "") : body.slice(start, end)
    const fence = "`".repeat(Math.max(3, ...Array.from(code.matchAll(/`+/g), (match) => match[0].length + 1)))
    const before = body.slice(0, start)
    const after = body.slice(end)
    const prefix = `${before && !before.endsWith("\n") ? "\n" : ""}${fence}suggestion\n`
    const suffix = `${code.endsWith("\n") ? "" : "\n"}${fence}${after.startsWith("\n") ? "" : "\n"}`
    patch({ body: before + prefix + code + suffix + after, preview: false, sent: undefined })
    editor.focus()
    editor.setSelectionRange(start + prefix.length, start + prefix.length + code.length)
  }

  function open() {
    if (state().pending) return
    patch({
      open: true,
      sent: undefined,
      preview: false,
      ...(props.action === "edit" && (!drafts[key()] || state().sent) ? { body: props.body } : {}),
    })
    queueMicrotask(() => editor?.focus())
  }

  function cancel() {
    if (state().pending) return
    if (props.action === "diff") {
      patch({ body: "", error: undefined, preview: false, sent: undefined })
      props.onCancel()
      return
    }
    setCollapsed(key())
    patch({ open: false })
  }

  function sendKilo() {
    if (props.action !== "diff" || !ready()) return
    props.onSendKilo(state().body, props.selectedText)
    patch({ body: "", open: false, preview: false, sent: "line" })
  }

  function saveLocal() {
    if (props.action !== "diff" || !ready()) return
    props.onSave(state().body, props.selectedText)
    patch({ body: "", open: false, preview: false, sent: "line" })
  }

  function sendGithub() {
    const gh = github()
    if (props.action !== "diff" || !gh || gh.closed) return
    if (!ready()) return
    const requestId = crypto.randomUUID()
    const message: PRCommentRequest = {
      type: "agentManager.createReviewComment",
      projectId: props.projectId,
      worktreeId: props.worktreeId,
      prNumber: gh.prNumber,
      prUrl: gh.prUrl,
      requestId,
      snapshotId: gh.snapshotId,
      path: props.file,
      side: props.side,
      startLine: props.startLine,
      endLine: props.endLine,
      body: state().body,
    }
    patch({ pending: requestId, error: undefined, sent: undefined })
    reviewRequest(message, vscode.postMessage, (result) => {
      patch({ pending: undefined })
      if (result.success) {
        patch({ body: "", open: false, preview: false, sent: "line" })
        props.onGithubSuccess()
        return
      }
      patch({ error: result.error || "failed" })
    })
  }

  function sendPrimary() {
    if (destination() === "github") sendGithub()
    else sendKilo()
  }

  function submit(deleting = false) {
    if (props.action === "diff") return
    const body = state().body
    if (
      deleting
        ? props.action !== "edit" || !props.canDelete || !!state().pending || state().sent === "delete"
        : !ready()
    )
      return
    const id = key()
    const requestId = crypto.randomUUID()
    const route = { projectId: props.projectId, worktreeId: props.worktreeId }
    const operation = deleting ? "delete" : props.action
    const message: PRCommentRequest = (() => {
      if (props.action === "reply")
        return { type: "agentManager.replyComment", ...route, threadId: props.threadId, body, requestId }
      const target = { ...route, prNumber: props.prNumber, prUrl: props.prUrl, requestId }
      if (props.action === "line")
        return {
          ...target,
          type: "agentManager.createReviewComment",
          snapshotId: props.snapshotId,
          path: props.path,
          side: props.side,
          startLine: props.startLine,
          endLine: props.endLine,
          body,
        }
      if (props.action === "review")
        return {
          ...target,
          type: "agentManager.submitPRReview",
          snapshotId: props.snapshotId,
          head: props.head,
          event: state().event ?? "COMMENT",
          body,
        }
      return {
        ...target,
        type: "agentManager.mutateComment",
        action: deleting ? "delete" : props.action,
        ...(props.action === "edit" ? { commentId: props.commentId } : {}),
        ...(operation === "delete" ? {} : { body }),
      }
    })()
    const success = props.action === "line" || props.action === "review" ? props.onSuccess : undefined
    patch({ pending: requestId, error: undefined, sent: undefined })
    reviewRequest(message, vscode.postMessage, (result) => {
      patch(
        result.success
          ? {
              body: "",
              open: false,
              preview: false,
              pending: undefined,
              sent: operation,
              event: undefined,
            }
          : { pending: undefined, error: result.error || t("common.requestFailed") },
        id,
      )
      if (result.success) success?.()
    })
  }

  return {
    props,
    state,
    patch,
    key,
    compact,
    cancellable,
    expanded,
    placeholder,
    label,
    ready,
    suggestion,
    published,
    own,
    destination,
    github,
    setEditor: (node) => {
      editor = node
    },
    focusEditor: () => {
      editor?.focus()
    },
    suggest,
    open,
    cancel,
    sendKilo,
    saveLocal,
    sendGithub,
    sendPrimary,
    submit,
  }
}
