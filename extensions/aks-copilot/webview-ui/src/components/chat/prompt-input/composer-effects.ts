import { BrowserReference } from "../../../../../src/shared/browser-feedback"
import { CodeContext } from "../../../../../src/shared/code-context"
import { useSpeechToTextModels } from "../../../context/speech-to-text-models"
import { useGhostText } from "../../../hooks/useGhostText"
import { ReviewCommentEntry } from "../../../types/messages"
import { browserDrafts as references, contextDrafts, drafts, imageDrafts, mentionDrafts, pasteDrafts, reviewDrafts, scrollDrafts } from "../../../utils/draft-store"
import { useSpeechToText } from "../../speech-to-text/useSpeechToText"
import { PromptInputContext } from "./context"
import { PromptInputProps } from "./types"
import { createEffect, on, untrack } from "solid-js"

export function installComposerEffects(input: PromptInputContext, props: PromptInputProps) {
  const ghost = useGhostText(input.vscode, input.text, () => input.server.isConnected())
  input.ghost = ghost
  const speech = useSpeechToText(input.vscode, input.server, input.language)
  input.speech = speech
  const speechModels = useSpeechToTextModels()
  input.speechModels = speechModels
  const replaceReviewComments = (next: ReviewCommentEntry[]) => {
    input.setReviewComments(next)
    if (next.length === 0) {
      reviewDrafts.delete(input.draftKey())
      return
    }
    reviewDrafts.set(input.draftKey(), next)
  }
  input.replaceReviewComments = replaceReviewComments
  const clearReviewComments = () => input.replaceReviewComments([])
  input.clearReviewComments = clearReviewComments
  const replace = (next: BrowserReference[]) => {
    input.setBrowsers(next)
    if (next.length === 0) {
      references.delete(input.draftKey())
      return
    }
    references.set(input.draftKey(), next)
  }
  input.replace = replace
  const remove = (id: string) => {
    if (!input.readonly()) input.replace(input.browsers().filter((item) => item.id !== id))
  }
  input.remove = remove
  const clear = () => input.replace([])
  input.clear = clear
  const replaceContexts = (next: CodeContext[]) => {
    input.setContexts(next)
    if (next.length === 0) {
      contextDrafts.delete(input.draftKey())
      return
    }
    contextDrafts.set(input.draftKey(), next)
  }
  input.replaceContexts = replaceContexts
  const removeContext = (id: string) => {
    if (!input.readonly()) input.replaceContexts(input.contexts().filter((item) => item.id !== id))
  }
  input.removeContext = removeContext
  const clearContexts = () => input.replaceContexts([])
  input.clearContexts = clearContexts
  const removeReviewComment = (id: string) => {
    if (input.readonly()) return
    input.replaceReviewComments(input.reviewComments().filter((item) => item.id !== id))
  }
  input.removeReviewComment = removeReviewComment
  createEffect(
    on(input.draftKey, (key, prev) => {
      if (prev !== undefined && prev !== key) {
        const val = untrack(input.text)
        const comments = untrack(input.reviewComments)
        const imgs = untrack(input.imageAttach.images)
        const browser = untrack(input.browsers)
        const codeContexts = untrack(input.contexts)
        if (
          val ||
          comments.length > 0 ||
          imgs.length > 0 ||
          browser.length > 0 ||
          codeContexts.length > 0 ||
          drafts.has(prev)
        ) {
          input.saveDraft(
            prev,
            val,
            comments,
            imgs,
            undefined,
            browser,
            codeContexts,
            untrack(input.paste.pastes).map((item) => item.text),
          )
        }
      }
      const draft = drafts.get(key) ?? ""
      const pending = reviewDrafts.get(key) ?? []
      const scroll = scrollDrafts.get(key) ?? 0
      input.setText(draft)
      input.paste.load(draft, pasteDrafts.get(key) ?? [])
      input.mention.seedFromText(draft)
      const refs = mentionDrafts.get(key)
      if (refs) {
        input.mention.seedFromParts(refs.paths, draft)
        input.mention.seedSessions(refs.sessions, draft)
      }
      input.setReviewComments(pending)
      input.setBrowsers(references.get(key) ?? [])
      input.setContexts(contextDrafts.get(key) ?? [])
      input.imageAttach.replace(imageDrafts.get(key) ?? [])
      input.setEnhancing(false)
      input.preEnhanceText = null
      input.preEnhancePastes = null
      input.history.reset()
      if (input.textareaRef) {
        if (input.textareaRef.value !== draft) input.textareaRef.value = draft
        input.adjustHeight()
        input.textareaRef.scrollTop = scroll
        if (input.highlightRef) input.highlightRef.scrollTop = scroll
      }
      if (!props.deferFocusToQuestion?.() && (props.focusOnDraftChange?.() ?? true)) {
        window.dispatchEvent(new Event("focusPrompt"))
      }
    }),
  )
}
