import { onCleanup } from "solid-js"
import { insertSpacedText, undoKey } from "../../src/components/chat/prompt-input-utils"
import { isEnterKeyCommitNotIme } from "../../src/utils/ime-enter"
import { createSpeechShortcut } from "../../src/components/speech-to-text/shortcut"
import { cycleVariant } from "../../src/context/session-variant-store"
import type { NewWorktreeContext } from "./context"

export function installKeyboard(ctx: NewWorktreeContext) {
  const { vscode, t, prompt, setPrompt, settings, variants, effectiveVariant, selectVariant } = ctx

  ctx.handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      ctx.handleSubmit()
    }
  }

  const undo = (e: KeyboardEvent) => {
    const action = undoKey(e)
    if (!action) return
    e.stopPropagation()
    e.preventDefault()
    if (action === "redo" || ctx.prior === null) {
      document.execCommand(action)
      return
    }
    const restored = ctx.prior
    ctx.cancel()
    setPrompt(restored)
    ctx.persistPrompt(restored)
    if (!ctx.textareaRef) return
    ctx.textareaRef.value = restored
    ctx.adjustHeight()
    ctx.textareaRef.focus()
  }

  const onKey = (e: KeyboardEvent) => {
    if (ctx.shortcut.down(e)) {
      e.preventDefault()
      e.stopPropagation()
      return
    }

    if (ctx.slash.onKeyDown(e, ctx.textareaRef, ctx.setPromptValue, ctx.restorePrompt)) {
      e.stopPropagation()
      return
    }

    if (ctx.mention.onKeyDown(e, ctx.textareaRef, ctx.setPromptValue, ctx.restorePrompt)) {
      e.stopPropagation()
      return
    }

    // The chat composer submits on Enter, so mirror that for the two-step goal
    // flow. Use the shared IME guard so confirming a composition does not submit.
    // Plain prompts keep Enter as a newline and still create with Cmd/Ctrl+Enter.
    if (isEnterKeyCommitNotIme(e) && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) {
      if (ctx.goalMode() || prompt().trim() === "/goal") {
        e.preventDefault()
        e.stopPropagation()
        ctx.handleSubmit()
        return
      }
    }

    // Shift+Tab cycles reasoning effort variants (setting: chat.shiftTabCyclesVariant).
    // When disabled or no variants exist, fall through to default focus navigation.
    if (e.key === "Tab" && e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (settings()["chat.shiftTabCyclesVariant"] === false) return
      const list = variants()
      if (list.length === 0) return
      const next = cycleVariant(effectiveVariant(), list)
      e.preventDefault()
      selectVariant(next)
      return
    }
    undo(e)
  }

  const insertSpeechText = (value: string) => {
    const ref = ctx.textareaRef
    const current = prompt()
    const start = ref?.selectionStart ?? current.length
    const end = ref?.selectionEnd ?? start
    const result = insertSpacedText(current, value, start, end)

    ctx.cancel()
    setPrompt(result.text)
    ctx.persistPrompt(result.text)
    if (!ref) return
    ref.value = result.text
    ref.setSelectionRange(result.pos, result.pos)
    ref.focus()
    ctx.adjustHeight()
  }

  const startSpeech = () => {
    ctx.speech.start({ model: ctx.speechModel(), insert: insertSpeechText })
  }

  const shortcut = createSpeechShortcut({
    speech: ctx.speech,
    disabled: () => !ctx.canUseSpeech() || ctx.starting(),
    start: startSpeech,
    finish: (submit: boolean) => ctx.speech.stop(submit ? { done: ctx.handleSubmit } : undefined),
  })
  const speechUp = (e: KeyboardEvent) => {
    if (!shortcut.up(e)) return
    e.preventDefault()
    e.stopPropagation()
  }
  onCleanup(shortcut.reset)

  const canEnhance = () => !ctx.starting() && !ctx.enhancing() && !ctx.speech.active() && ctx.server.isConnected()

  const handleEnhance = () => {
    if (!canEnhance()) return
    const draft = prompt().trim()
    if (!draft) {
      const description = t("prompt.action.enhanceDescription")
      setPrompt(description)
      ctx.persistPrompt(description)
      if (ctx.textareaRef) {
        ctx.textareaRef.value = description
        ctx.adjustHeight()
        ctx.textareaRef.focus()
      }
      return
    }
    ctx.prior = prompt()
    const id = `enhance-newworktree-${crypto.randomUUID()}`
    ctx.request = id
    ctx.setEnhancing(true)
    vscode.postMessage({ type: "enhancePrompt", text: draft, requestId: id })
  }

  Object.assign(ctx, { handleKeyDown: ctx.handleKeyDown, onKey, speechUp, shortcut, canEnhance, handleEnhance, startSpeech })
}
