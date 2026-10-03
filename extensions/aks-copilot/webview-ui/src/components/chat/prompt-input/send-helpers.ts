import { ParsedMemoryCommand, parseMemoryCommand } from "../../../utils/memory-command"
import { memoryRest } from "../prompt-input-utils"
import { PromptInputContext } from "./context"
import { PromptInputProps } from "./types"
import { showToast } from "@aks-copilot/ui/toast"

export function installSendHelpers(input: PromptInputContext, props: PromptInputProps) {
  const handleSendClick = () => {
    if (input.speech.state() !== "recording" || !input.canSend()) {
      void input.handleSend()
      return
    }
    input.transcribeAndSend()
  }
  input.handleSendClick = handleSendClick
  const runMemory = (memory: NonNullable<ReturnType<typeof parseMemoryCommand>>) => {
    if (memory.kind === "usage") {
      showToast({ variant: "error", title: input.language.t("chat.memory.command.failed"), description: memory.reason })
      return false
    }
    if (memory.kind === "help") {
      const value = "/memory "
      input.setText(value)
      if (input.textareaRef) {
        input.textareaRef.value = value
        input.textareaRef.setSelectionRange(value.length, value.length)
        input.textareaRef.focus()
      }
      input.slash.onInput(value, value.length)
      input.adjustHeight()
      return false
    }
    if (input.isDisabled() || input.speech.active() || input.terminal.pending() || input.git.pending() || props.blocked?.()) return false
    const status = input.projectMemory.status()
    if (
      memory.kind === "operation" &&
      (memory.operation === "remember" || memory.operation === "correct" || memory.operation === "forget") &&
      status &&
      !status.state.enabled
    ) {
      showToast({ variant: "error", title: input.language.t("chat.memory.project.disabled") })
      return false
    }
    if (memory.kind === "show") input.vscode.postMessage({ type: "memoryShow", mode: "show", sessionID: input.sid() })
    if (memory.kind === "operation") {
      if (memory.operation === "status") {
        input.vscode.postMessage({ type: "memoryShow", mode: "status", sessionID: input.sid() })
        return true
      }
      input.vscode.postMessage({
        type: "memoryOperation",
        operation: memory.operation,
        sessionID: input.sid(),
        ...(memory.operation === "auto" ? { mode: memory.mode } : {}),
        ...(memory.operation === "purge" ? { confirm: memory.confirm } : {}),
        ...(memory.operation === "remember" || memory.operation === "correct" ? { text: memory.text } : {}),
        ...(memory.operation === "forget" ? { query: memory.query } : {}),
      })
    }
    return true
  }
  input.runMemory = runMemory
  const setMemoryText = (memory: ParsedMemoryCommand) => {
    const rest = memoryRest(memory)
    input.setText(rest)
    if (input.textareaRef) {
      input.textareaRef.value = rest
      input.textareaRef.setSelectionRange(0, 0)
      input.textareaRef.focus()
    }
  }
  input.setMemoryText = setMemoryText
  const command = (draft: string) => {
    const match = draft.match(/^\/(\S+)/)
    const word = match?.[1]
    const entry = word
      ? (input.slash.commands().find((c) => c.name === word) ?? input.slash.commands().find((c) => c.hints.includes(word)))
      : undefined
    return { match, entry }
  }
  input.command = command
}
