import type { Component } from "solid-js"
import { useSession } from "../../../context/session"
import { ModelSelectorBase } from "./model-selector-base"
import type { ModelSelectorProps } from "./shapes"

/** Chat-specific wrapper wired to the active session. */
export const ModelSelector: Component<ModelSelectorProps> = (props) => {
  const session = useSession()
  const id = () => props.sessionID?.()

  return (
    <ModelSelectorBase
      value={session.selected(id())}
      blocked={props.blocked}
      onSelect={(providerID, modelID) => {
        session.selectModel(providerID, modelID, id())
      }}
      onPick={() => {
        requestAnimationFrame(() => window.dispatchEvent(new CustomEvent("focusPrompt", { detail: { restore: true } })))
      }}
      onCancel={() => {
        requestAnimationFrame(() => window.dispatchEvent(new CustomEvent("focusPrompt", { detail: { restore: true } })))
      }}
    />
  )
}
