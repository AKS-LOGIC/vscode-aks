import { type Component } from "solid-js"
import type { PromptInputContext } from "./prompt-input/context"
import { installPromptInput } from "./prompt-input/install"
import { PromptInputView } from "./prompt-input/prompt-input-view"
import type { PromptInputProps } from "./prompt-input/types"

export const PromptInput: Component<PromptInputProps> = (props) => {
  const input = {} as PromptInputContext
  installPromptInput(input, props)
  return <PromptInputView input={input} props={props} />
}
