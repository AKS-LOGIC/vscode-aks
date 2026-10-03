import type { Accessor } from "solid-js"
import type { ExtensionMessage, SlashCommandInfo, WebviewMessage } from "../../types/messages"

export interface VSCodeContext {
  postMessage: (message: WebviewMessage) => void
  onMessage: (handler: (message: ExtensionMessage) => void) => () => void
}

export interface SlashCommandEntry extends SlashCommandInfo {
  action?: () => void
  select?: () => void
  enabled?: Accessor<boolean>
  nested?: boolean
}
