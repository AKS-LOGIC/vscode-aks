import { mergeBrowserReferences } from "../../../../../src/shared/browser-feedback"
import { mergeCodeContexts } from "../../../../../src/shared/code-context"
import { ExtensionMessage } from "../../../types/messages"
import { browserDrafts as references, contextDrafts, drafts, imageDrafts, mentionDrafts, pasteDrafts, reviewDrafts, savePromptDraft, scrollDrafts } from "../../../utils/draft-store"
import { createdDraftKey, movePromptDraft, promotePromptDraft, promptDraftKey, scopeDraftKey, sessionDraftKey } from "../../../utils/prompt-drafts"
import { PromptInputContext } from "./context"
import { mergeReviewComments } from "./helpers"
import { PromptInputProps } from "./types"

export function installDraftMessages(input: PromptInputContext, props: PromptInputProps) {
  const restoreBox = (message: Extract<ExtensionMessage, { type: "setChatBoxMessage" }>, key = input.draftKey()) => {
    if (input.defer(key, (key) => input.restoreBox(message, key))) return
    if (key !== input.draftKey()) {
      savePromptDraft(
        key,
        message.text,
        message.review ?? reviewDrafts.get(key) ?? [],
        message.images?.map((image) => ({ ...image, id: crypto.randomUUID(), filename: image.filename ?? "image" })) ??
          imageDrafts.get(key) ??
          [],
        scrollDrafts.get(key),
        message.browser ?? references.get(key) ?? [],
      )
      if (message.paths || message.sessions)
        mentionDrafts.set(key, { paths: message.paths ?? [], sessions: message.sessions ?? [] })
      return
    }
    input.setText(message.text)
    input.paste.load(message.text, pasteDrafts.get(key) ?? [])
    if (message.paths?.length) input.mention.seedFromParts(message.paths, message.text)
    else input.mention.seedFromText(message.text)
    if (message.sessions?.length) input.mention.seedSessions(message.sessions, message.text)
    if (input.textareaRef) {
      input.textareaRef.value = message.text
      input.adjustHeight()
    }
    if (message.review || message.browser) {
      input.replaceReviewComments(message.review ?? [])
      input.replace(message.browser ?? [])
    }
    if (message.images) {
      const imgs = message.images.map((img) => ({
        id: crypto.randomUUID(),
        filename: img.filename ?? "image",
        mime: img.mime,
        dataUrl: img.dataUrl,
      }))
      input.imageAttach.replace(imgs)
      imageDrafts.set(input.draftKey(), imgs)
    }
  }
  input.restoreBox = restoreBox
  const appendBox = (message: Extract<ExtensionMessage, { type: "appendChatBoxMessage" }>, key = input.draftKey()) => {
    if (input.defer(key, (key) => input.appendBox(message, key))) return
    if (key !== input.draftKey()) {
      if (message.browser) {
        references.set(key, mergeBrowserReferences(references.get(key) ?? [], message.browser))
        return
      }
      const current = drafts.get(key) ?? ""
      drafts.set(key, current + (current && !current.endsWith("\n") ? "\n\n" : "") + message.text)
      return
    }
    const reference = message.browser
    if (reference) {
      if (reference.sessionId !== input.sid()) return
      input.replace(mergeBrowserReferences(input.browsers(), reference))
      input.textareaRef?.focus()
      return
    }
    const current = input.text()
    const separator = current && !current.endsWith("\n") ? "\n\n" : ""
    const next = current + separator + message.text
    input.setText(next)
    if (input.textareaRef) {
      input.textareaRef.value = next
      input.adjustHeight()
      input.textareaRef.focus()
      input.textareaRef.scrollTop = input.textareaRef.scrollHeight
      input.syncHighlightScroll()
    }
  }
  input.appendBox = appendBox
  const appendContext = (message: Extract<ExtensionMessage, { type: "appendChatContext" }>, key = input.draftKey()) => {
    if (input.defer(key, (key) => input.appendContext(message, key))) return
    if (key !== input.draftKey()) {
      contextDrafts.set(key, mergeCodeContexts(contextDrafts.get(key) ?? [], [message.context]))
      return
    }
    input.replaceContexts(mergeCodeContexts(input.contexts(), [message.context]))
    input.textareaRef?.focus()
  }
  input.appendContext = appendContext
  const appendReviews = (message: Extract<ExtensionMessage, { type: "appendReviewComments" }>, key?: string) => {
    const target =
      key ??
      (message.sessionID
        ? promptDraftKey(input.boxKey(), message.sessionID, {
            draft: props.pendingSessionID ?? input.session.draftSessionID(),
            current: input.session.currentSessionID(),
          })
        : input.draftKey())
    if (!target) return
    if (input.defer(target, (key) => input.appendReviews(message, key))) return
    if (target !== input.draftKey()) {
      reviewDrafts.set(target, mergeReviewComments(reviewDrafts.get(target) ?? [], message.comments))
      return
    }
    const empty =
      !input.text().trim() && input.reviewComments().length === 0 && input.imageAttach.images().length === 0 && input.browsers().length === 0
    input.replaceReviewComments(mergeReviewComments(input.reviewComments(), message.comments))
    if (message.autoSend && empty && !input.isDisabled() && !props.blocked?.()) {
      void input.handleSend()
      return
    }
    input.textareaRef?.focus()
  }
  input.appendReviews = appendReviews
  const created = (message: Extract<ExtensionMessage, { type: "sessionCreated" }>) => {
    const raw = createdDraftKey(message.draftID, input.sandboxRequest(undefined) !== undefined)
    if (!raw) return
    const source = scopeDraftKey(input.boxKey(), raw)
    const target = scopeDraftKey(input.boxKey(), sessionDraftKey(message.session.id))
    input.goal.move(source, target)
    const queued = input.deferred.get(source)
    if (queued) {
      input.deferred.set(target, [...queued, ...(input.deferred.get(target) ?? [])])
      input.deferred.delete(source)
    }
    if (source === input.draftKey()) input.saveDraft(source, input.text(), input.reviewComments(), input.imageAttach.images())
    const from = reviewDrafts.get(source)
    const to = reviewDrafts.get(target)
    if (from && to) {
      reviewDrafts.set(target, mergeReviewComments(from, to))
      reviewDrafts.delete(source)
    }
    movePromptDraft(
      {
        text: drafts,
        comments: reviewDrafts,
        images: imageDrafts,
        scrolls: scrollDrafts,
        browsers: references,
        pastes: pasteDrafts,
        contexts: contextDrafts,
      },
      source,
      target,
    )
    if (message.draftID) promotePromptDraft(input.boxKey(), message.draftID, message.session.id)
    if (
      message.draftID &&
      !input.session.currentSessionID() &&
      (props.pendingSessionID ?? input.session.draftSessionID()) === message.draftID
    ) {
      input.session.setDraftSessionID(message.session.id)
    }
  }
  input.created = created
}
