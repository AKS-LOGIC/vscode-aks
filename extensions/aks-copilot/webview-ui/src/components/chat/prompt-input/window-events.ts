import { partFeedback } from "../../../../../src/shared/browser-feedback"
import { partInjected } from "../../../../../src/shared/injected-prompt"
import { TextPart } from "../../../types/messages"
import { createHold, hasPopup, hasTextSelection, isTextControl, ownsFocusRegion } from "../../../utils/focus"
import { pendingDraftKey, scopeDraftKey, sessionDraftKey } from "../../../utils/prompt-drafts"
import { PromptInputContext } from "./context"
import { PromptInputProps } from "./types"
import { createEffect, onCleanup } from "solid-js"

export function installWindowEvents(input: PromptInputContext, props: PromptInputProps) {
  const REVIEW_PREFIX = /^## Review Comments\n[\s\S]*?\n\n/
  input.REVIEW_PREFIX = REVIEW_PREFIX
  createEffect(() => {
    const msgs = input.session.userMessages()
    if (msgs.length === 0) return
    const timer = setTimeout(() => {
      const texts = msgs.map((m) => {
        const parts = input.session.getParts(m.id)
        return parts
          .filter((part): part is TextPart => part.type === "text")
          .map((part) => {
            const injected = partInjected(part.metadata)
            if (injected) return injected.title.startsWith("/") ? injected.title : ""
            return partFeedback(part.metadata, part.text)?.body ?? part.text.replace(input.REVIEW_PREFIX, "")
          })
          .join("")
      })
      input.history.seed(texts)
    }, 100)
    onCleanup(() => clearTimeout(timer))
  })
  const onFocusPrompt = (event: Event) => {
    const force = event instanceof CustomEvent && event.detail?.force === true
    const defer = () =>
      event instanceof CustomEvent && event.detail?.deferFocusToQuestion && props.deferFocusToQuestion?.()
    const ownsFocus = (explicit = false) => {
      const active = document.activeElement
      return (
        (!explicit && ownsFocusRegion(active)) ||
        hasPopup() ||
        (active !== input.textareaRef && isTextControl(active)) ||
        hasTextSelection()
      )
    }
    const focus = (explicit = false) => {
      if (defer() || ownsFocus(explicit)) return
      const ref = input.textareaRef
      if (!ref) return
      ref.focus({ preventScroll: true })
    }
    focus(force)
    if (!(event instanceof CustomEvent) || !event.detail?.restore) return
    const restore = () => {
      if (defer() || ownsFocus()) return
      window.focus()
      focus()
    }
    queueMicrotask(restore)
    requestAnimationFrame(() => {
      restore()
      requestAnimationFrame(restore)
      setTimeout(restore, 0)
      setTimeout(restore, 50)
    })
  }
  input.onFocusPrompt = onFocusPrompt
  window.addEventListener("focusPrompt", input.onFocusPrompt)
  onCleanup(() => window.removeEventListener("focusPrompt", input.onFocusPrompt))
  const hold = createHold({
    target: () => input.textareaRef,
    busy: () => hasPopup(),
  })
  input.hold = hold
  window.addEventListener("focus", input.hold.reclaim)
  onCleanup(() => window.removeEventListener("focus", input.hold.reclaim))
  const onNewTaskRequest = () => {
    const draft = input.text().trim()
    const comments = input.reviewComments()
    const imgs = input.imageAttach.images()
    const browser = input.browsers()
    const scroll = input.textareaRef?.scrollTop ?? 0
    // Capture paste backing before tabs.add() switches the draft and clears it.
    const pastes = input.paste.pastes().map((item) => item.text)
    const id = input.tabs?.add()
    if (!id) input.session.clearCurrentSession()
    const key = id ? scopeDraftKey(input.boxKey(), pendingDraftKey(id) ?? "new") : input.draftKey()
    input.saveDraft(key, draft, comments, imgs, scroll, browser, undefined, pastes)
  }
  input.onNewTaskRequest = onNewTaskRequest
  window.addEventListener("newTaskRequest", input.onNewTaskRequest)
  onCleanup(() => window.removeEventListener("newTaskRequest", input.onNewTaskRequest))
  const captured = new Map<string, ReturnType<typeof input.readDraft>>()
  input.captured = captured
  const onAgentManagerCaptureDraft = (event: Event) => {
    if (!(event instanceof CustomEvent) || typeof event.detail?.id !== "string") return
    input.captured.set(event.detail.id, input.readDraft())
  }
  input.onAgentManagerCaptureDraft = onAgentManagerCaptureDraft
  window.addEventListener("agentManagerCaptureDraft", input.onAgentManagerCaptureDraft)
  onCleanup(() => window.removeEventListener("agentManagerCaptureDraft", input.onAgentManagerCaptureDraft))
  const onAgentManagerApplyDraft = (event: Event) => {
    if (!(event instanceof CustomEvent)) return
    const id = event.detail?.id
    const sid = event.detail?.sessionId
    const box = event.detail?.boxId
    if (typeof id !== "string" || typeof sid !== "string" || typeof box !== "string") return
    const draft = input.captured.get(id)
    input.captured.delete(id)
    if (!draft) return
    input.saveDraft(
      scopeDraftKey(box, sessionDraftKey(sid)),
      draft.text,
      draft.comments,
      draft.images,
      draft.scroll,
      draft.browsers,
      draft.contexts,
      draft.pastes,
    )
  }
  input.onAgentManagerApplyDraft = onAgentManagerApplyDraft
  window.addEventListener("agentManagerApplyDraft", input.onAgentManagerApplyDraft)
  onCleanup(() => window.removeEventListener("agentManagerApplyDraft", input.onAgentManagerApplyDraft))
  const onAgentManagerDiscardDraft = (event: Event) => {
    if (!(event instanceof CustomEvent) || typeof event.detail?.id !== "string") return
    input.captured.delete(event.detail.id)
  }
  input.onAgentManagerDiscardDraft = onAgentManagerDiscardDraft
  window.addEventListener("agentManagerDiscardDraft", input.onAgentManagerDiscardDraft)
  onCleanup(() => window.removeEventListener("agentManagerDiscardDraft", input.onAgentManagerDiscardDraft))
  const onCompact = () => {
    if (input.session.status() === "busy") return
    if (input.session.messages().length === 0) return
    if (!input.session.selected(input.sid())) return
    input.session.compact()
  }
  input.onCompact = onCompact
  window.addEventListener("compactSession", input.onCompact)
  onCleanup(() => window.removeEventListener("compactSession", input.onCompact))
  const onExport = () => {
    const id = input.session.currentSessionID()
    if (id) input.session.exportSessionTranscript(id)
  }
  input.onExport = onExport
  window.addEventListener("exportSessionTranscript", input.onExport)
  onCleanup(() => window.removeEventListener("exportSessionTranscript", input.onExport))
}
