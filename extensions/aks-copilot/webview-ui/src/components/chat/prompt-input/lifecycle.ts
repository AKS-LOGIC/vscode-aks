import { browserDrafts as references, contextDrafts, drafts, imageDrafts, mentionDrafts, pasteDrafts, reviewDrafts, scrollDrafts } from "../../../utils/draft-store"
import { registerPromptMentionDrop } from "../../../utils/prompt-mention-drop"
import { PromptInputContext } from "./context"
import { PromptInputProps } from "./types"
import { onCleanup, onMount } from "solid-js"

export function installLifecycle(input: PromptInputContext, props: PromptInputProps) {
  const clearDraft = (key: string, value?: string) => {
    if (value === undefined) {
      const active = key === input.draftKey()
      const source = active ? input.text() : (drafts.get(key) ?? "")
      const backing = active ? input.paste.pastes().map((item) => item.text) : (pasteDrafts.get(key) ?? [])
      value = input.paste.plainTextFor(source, backing).trim()
    }
    input.history.append(value)
    drafts.delete(key)
    reviewDrafts.delete(key)
    references.delete(key)
    contextDrafts.delete(key)
    imageDrafts.delete(key)
    mentionDrafts.delete(key)
    scrollDrafts.delete(key)
    pasteDrafts.delete(key)
    if (input.draftKey() !== key) return

    input.history.reset()
    input.setText("")
    input.clearReviewComments()
    input.setBrowsers([])
    input.clearContexts()
    input.imageAttach.clear()
    input.mention.closeMention()
    input.slash.close()

    if (input.textareaRef) input.textareaRef.style.height = "auto"
  }
  input.clearDraft = clearDraft
  onMount(() => {
    registerPromptMentionDrop(input.containerRef, (drop) => {
      const ref = input.textareaRef
      if (!ref || !ref.isConnected || input.readonly()) return false
      return input.mention.insertDrop(drop, ref, input.setText, input.server.workspaceDirectory(), input.adjustHeight)
    })
    onCleanup(() => registerPromptMentionDrop(undefined, undefined))
  })
}
