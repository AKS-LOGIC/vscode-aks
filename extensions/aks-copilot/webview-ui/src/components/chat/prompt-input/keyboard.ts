import { cycleVariant } from "../../../context/session-variant-store"
import { hasPopup } from "../../../utils/focus"
import { isEnterKeyCommitNotIme } from "../../../utils/ime-enter"
import { undoKey } from "../prompt-input-utils"
import { PromptInputContext } from "./context"
import { PromptInputProps } from "./types"

export function installKeyboard(input: PromptInputContext, props: PromptInputProps) {
  const escape = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return false
    if (hasPopup()) return true
    if (!input.ghost.text() && !input.goal.active() && !input.isBusy()) return false
    e.preventDefault()
    e.stopPropagation()
    if (input.ghost.text()) input.ghost.dismiss()
    else if (input.goal.active()) input.goal.cancel()
    else input.session.abort()
    return true
  }
  input.escape = escape
  const undo = (e: KeyboardEvent): boolean => {
    const action = undoKey(e)
    if (!action) return false
    e.stopPropagation()
    if (action === "undo" && input.preEnhanceText !== null) return false
    e.preventDefault()
    if (input.readonly()) return true
    document.execCommand(action)
    return true
  }
  input.undo = undo
  const handleKeyDown = (e: KeyboardEvent) => {
    if (input.goal.pending()) {
      input.escape(e)
      return
    }
    if (input.locked()) return
    // Undo enhanced prompt with Ctrl+Z / ⌘Z
    if (undoKey(e) === "undo" && input.preEnhanceText !== null) {
      e.preventDefault()
      const restored = input.preEnhanceText
      const pastes = input.preEnhancePastes
      input.preEnhanceText = null
      input.preEnhancePastes = null
      input.setText(restored)
      if (input.textareaRef) {
        input.textareaRef.value = restored
        input.paste.load(restored, pastes ?? [])
        input.adjustHeight()
      }
      return
    }

    // Atomic mention removal on backspace
    if (
      input.mention.handleBackspace(e, input.textareaRef, input.setText, () => {
        input.adjustHeight()
        input.syncHighlightScroll()
      })
    )
      return

    // Atomic collapsed-paste removal on backspace
    if (input.paste.backspace(e, input.textareaRef, input.setText)) {
      input.adjustHeight()
      input.syncHighlightScroll()
      return
    }

    // Skip cursor over mentions and collapsed pastes on arrow keys
    input.paste.arrow(e, input.textareaRef)
    if (input.mention.handleArrowKey(e, input.textareaRef)) return

    if (input.slash.onKeyDown(e, input.textareaRef, input.setText, input.adjustHeight)) {
      input.ghost.setMentionOpen(input.slash.show())
      queueMicrotask(input.scrollToActiveSlashItem)
      return
    }

    if (input.mention.onKeyDown(e, input.textareaRef, input.setText, input.adjustHeight)) {
      input.ghost.setMentionOpen(input.mention.showMention())
      queueMicrotask(input.scrollToActiveItem)
      return
    }

    // Prompt history: ArrowUp/ArrowDown at cursor boundaries cycles through sent prompts
    if ((e.key === "ArrowUp" || e.key === "ArrowDown") && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      const start = input.textareaRef?.selectionStart ?? 0
      const end = input.textareaRef?.selectionEnd ?? 0
      if (start !== end) return // don't replace active text selection
      const cursor = start
      const direction = e.key === "ArrowUp" ? ("up" as const) : ("down" as const)
      const entry = input.history.navigate(direction, input.text(), cursor)
      if (entry !== null) {
        e.preventDefault()
        input.setText(entry)
        if (input.textareaRef) {
          input.textareaRef.value = entry
          input.adjustHeight()
          const pos = direction === "up" ? 0 : entry.length
          input.textareaRef.setSelectionRange(pos, pos)
        }
        return
      }
    }

    // Shift+Tab cycles reasoning effort variants (setting: chat.shiftTabCyclesVariant).
    // When disabled or no variants exist, fall through to default focus navigation.
    if (e.key === "Tab" && e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (input.settings()["chat.shiftTabCyclesVariant"] === false) return
      const list = input.session.variantList(input.sid())
      if (list.length === 0) return
      const next = cycleVariant(input.session.currentVariant(input.sid()), list)
      e.preventDefault()
      input.session.selectVariant(next, input.sid())
      return
    }

    if (e.key === "Tab" && !e.shiftKey && input.ghost.text()) {
      if (!input.isAtEnd()) return
      e.preventDefault()
      input.acceptSuggestion()
      return
    }
    if (e.key === "ArrowRight" && input.ghost.text()) {
      if (!input.isAtEnd()) return
      e.preventDefault()
      input.acceptSuggestion()
      return
    }
    if (input.escape(e)) return
    if (isEnterKeyCommitNotIme(e) && !e.shiftKey) {
      e.preventDefault()
      input.handleSend()
    }
  }
  input.handleKeyDown = handleKeyDown
}
