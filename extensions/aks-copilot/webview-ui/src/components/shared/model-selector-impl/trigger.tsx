import { Show } from "solid-js"
import { Icon } from "@aks-copilot/ui/icon"
import { Tooltip } from "@aks-copilot/ui/tooltip"
import type { ModelSelectorState } from "./state"

/** Trigger contents: label, data-collection badge and the disclosure chevron. */
export function ModelSelectorTrigger(props: { ctx: ModelSelectorState }) {
  const ctx = props.ctx
  return (
    <>
      <span class="model-selector-trigger-label">{ctx.triggerLabel()}</span>
      <Show when={ctx.activeCollectsData()}>
        <Tooltip value={ctx.dataLabel()} placement="top" openDelay={0}>
          <span class="model-selector-trigger-free-data" aria-label={ctx.dataLabel()}>
            <Icon name="book-open-check" size="small" />
          </span>
        </Tooltip>
      </Show>
      <svg class="model-selector-trigger-chevron" width="10" height="10" viewBox="0 0 16 16" fill="currentColor">
        <path d="M8 4l4 5H4l4-5z" />
      </svg>
    </>
  )
}
