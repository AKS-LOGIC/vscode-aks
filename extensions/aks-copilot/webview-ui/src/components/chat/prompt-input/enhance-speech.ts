import { createSpeechShortcut } from "../../speech-to-text/shortcut"
import { insertSpacedText } from "../prompt-input-utils"
import { PromptInputContext } from "./context"
import { PromptInputProps } from "./types"
import { onCleanup } from "solid-js"

export function installEnhanceSpeech(input: PromptInputContext, props: PromptInputProps) {
  const canEnhance = () => !input.isBusy() && !input.isDisabled() && !input.enhancing()
  input.canEnhance = canEnhance
  const handleOpenIndexingSettings = () => {
    input.vscode.postMessage({ type: "openSettingsTab", tab: "indexing" })
  }
  input.handleOpenIndexingSettings = handleOpenIndexingSettings
  const handleEnhance = () => {
    if (input.isDisabled() || input.enhancing() || input.isBusy()) return
    const draft = input.paste.plainText(input.text()).trim()
    if (!draft) {
      const description = input.language.t("prompt.action.enhanceDescription")
      input.setText(description)
      if (input.textareaRef) {
        input.textareaRef.value = description
        input.adjustHeight()
        input.textareaRef.focus()
      }
      return
    }
    input.preEnhanceText = input.text()
    input.preEnhancePastes = input.paste.pastes().map((item) => item.text)
    input.enhanceCounter++
    input.setEnhancing(true)
    input.vscode.postMessage({ type: "enhancePrompt", text: draft, requestId: `enhance-${input.draftKey()}-${input.enhanceCounter}` })
  }
  input.handleEnhance = handleEnhance
  const insertSpeechText = (value: string) => {
    const ref = input.textareaRef
    const current = input.text()
    const start = ref?.selectionStart ?? current.length
    const end = ref?.selectionEnd ?? start
    const result = insertSpacedText(current, value, start, end)

    input.setText(result.text)
    if (!ref) return
    ref.value = result.text
    ref.setSelectionRange(result.pos, result.pos)
    ref.focus()
    input.adjustHeight()
    input.syncHighlightScroll()
    input.ghost.scheduleRequest(result.text, ref)
  }
  input.insertSpeechText = insertSpeechText
  const startSpeech = () => {
    input.speech.start({ model: input.speechModel(), insert: input.insertSpeechText })
  }
  input.startSpeech = startSpeech
  const transcribeAndSend = () => {
    const key = input.draftKey()
    const id = input.sid()
    const context = input.ctx()
    const value = input.text()
    const comments = input.reviewComments()
    const browser = input.browsers()
    const images = input.imageAttach.images()
    input.speech.stop({
      done: () => void input.handleSend(),
      ready: () =>
        input.draftKey() === key &&
        input.sid() === id &&
        input.ctx() === context &&
        input.text() === value &&
        input.reviewComments() === comments &&
        input.browsers() === browser &&
        input.imageAttach.images() === images,
    })
  }
  input.transcribeAndSend = transcribeAndSend
  const shortcut = createSpeechShortcut({
    speech: input.speech,
    disabled: () => !input.canUseSpeech() || input.isDisabled(),
    start: input.startSpeech,
    finish: (submit) => {
      if (submit) {
        input.transcribeAndSend()
        return
      }
      input.speech.stop()
    },
  })
  input.shortcut = shortcut
  const speechDown = (e: KeyboardEvent): boolean => {
    if (!input.shortcut.down(e)) return false
    e.preventDefault()
    e.stopPropagation()
    return true
  }
  input.speechDown = speechDown
  const speechUp = (e: KeyboardEvent): boolean => {
    if (!input.shortcut.up(e)) return false
    e.preventDefault()
    e.stopPropagation()
    return true
  }
  input.speechUp = speechUp
  onCleanup(input.shortcut.reset)
}
