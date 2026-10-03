import { scrollDrafts } from "../../../utils/draft-store"
import { pasteToPrompt } from "../../../utils/focus"
import { PromptInputContext } from "./context"
import { PromptInputProps } from "./types"
import { onCleanup } from "solid-js"

export function installInputHandlers(input: PromptInputContext, props: PromptInputProps) {
  const acceptSuggestion = () => {
    if (input.readonly()) return
    const result = input.ghost.accept()
    if (!result) return

    const val = input.text() + result.text
    input.setText(val)

    if (input.textareaRef) {
      input.textareaRef.value = val
      input.adjustHeight()
      input.syncHighlightScroll()
    }
  }
  input.acceptSuggestion = acceptSuggestion
  const syncGhost = () => input.ghost.sync(input.textareaRef)
  input.syncGhost = syncGhost
  const scrollToActiveItem = () => {
    if (!input.dropdownRef) return
    const items = input.dropdownRef.querySelectorAll(".file-mention-item")
    const active = items[input.mention.mentionIndex()] as HTMLElement | undefined
    if (active) active.scrollIntoView({ block: "nearest" })
  }
  input.scrollToActiveItem = scrollToActiveItem
  const scrollToActiveSlashItem = () => {
    if (!input.slashDropdownRef) return
    const items = input.slashDropdownRef.querySelectorAll(".slash-command-item")
    const active = items[input.slash.index()] as HTMLElement | undefined
    if (active) active.scrollIntoView({ block: "nearest" })
  }
  input.scrollToActiveSlashItem = scrollToActiveSlashItem
  const syncHighlightScroll = () => {
    if (!input.textareaRef) return
    scrollDrafts.set(input.draftKey(), input.textareaRef.scrollTop)
    if (input.highlightRef) input.highlightRef.scrollTop = input.textareaRef.scrollTop
  }
  input.syncHighlightScroll = syncHighlightScroll
  const adjustHeight = () => {
    if (!input.textareaRef) return
    input.textareaRef.style.height = "auto"
    // Empty drafts use rows=1 and the CSS minimum without forcing layout.
    if (!input.textareaRef.value) return
    input.textareaRef.style.height = `${Math.min(input.textareaRef.scrollHeight, 200)}px`
  }
  input.adjustHeight = adjustHeight
  const handlePaste = (e: ClipboardEvent) => {
    if (input.readonly()) {
      e.preventDefault()
      return
    }
    input.imageAttach.handlePaste(e)
    // Collapse a large plain-text paste into a chip before the browser inserts
    // it; images and files keep the default path.
    if (
      input.textareaRef &&
      input.paste.paste(e, input.textareaRef, input.setText, () => {
        input.adjustHeight()
        input.syncHighlightScroll()
      })
    ) {
      return
    }
    // After pasting text, the textarea content changes but the layout may not
    // have reflowed yet, causing the caret position to be visually out of sync.
    // Defer height recalculation to after the browser completes the reflow.
    requestAnimationFrame(() => {
      input.adjustHeight()
      input.syncHighlightScroll()
    })
  }
  input.handlePaste = handlePaste
  const onPaste = (event: ClipboardEvent) => pasteToPrompt(event, input.textareaRef, input.handlePaste)
  input.onPaste = onPaste
  window.addEventListener("paste", input.onPaste)
  onCleanup(() => window.removeEventListener("paste", input.onPaste))
  const handleInput = (e: InputEvent) => {
    const target = e.target as HTMLTextAreaElement
    if (input.readonly()) {
      target.value = input.text()
      input.paste.afterInput()
      return
    }
    const val = target.value
    input.setText(val)
    // setText has reconciled by here, so the span this edit recorded is spent.
    input.paste.afterInput()
    input.preEnhanceText = null
    input.preEnhancePastes = null
    input.adjustHeight()
    input.syncHighlightScroll()
    input.history.reset()

    if (!input.goal.active()) input.slash.onInput(val, target.selectionStart ?? val.length)
    input.mention.onInput(val, target.selectionStart ?? val.length)
    input.ghost.setMentionOpen(input.slash.show() || input.mention.showMention())
    input.ghost.scheduleRequest(val, input.textareaRef)
  }
  input.handleInput = handleInput
}
