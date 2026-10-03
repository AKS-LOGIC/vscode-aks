import { Show, type Component } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { Tooltip } from "@aks-copilot/ui/tooltip"
import { PopupSelector } from "../PopupSelector"
import type { ModelSelectorBaseProps } from "./shapes"
import { createModelSelectorState } from "./state"
import { createModelSelectorNavigation } from "./navigation"
import { installModelSelectorEffects } from "./effects"
import { ModelSelectorTrigger } from "./trigger"
import { ModelSelectorBody } from "./selector-body"

/**
 * Reusable model selector core. Wires the selector state/navigation to the
 * popover shell; consumers supply the value and selection callbacks.
 */
export const ModelSelectorBase: Component<ModelSelectorBaseProps> = (props) => {
  const ctx = createModelSelectorState(props)
  const nav = createModelSelectorNavigation(ctx, props)
  installModelSelectorEffects(ctx, props, nav)

  return (
    <>
      <Show when={props.description}>
        <span id={ctx.descriptionID} class="model-selector-assistive">
          {props.description}
        </span>
      </Show>
      <Tooltip value={ctx.activeModel()?.id ?? ""} placement="top" openDelay={0} inactive={!ctx.activeModel()}>
        <PopupSelector
          expanded={ctx.expanded()}
          preferredWidth={350}
          preferredExpandedWidth={450}
          preferredHeight={300}
          preferredExpandedHeight={800}
          minHeight={200}
          placement={props.placement ?? "top-start"}
          deferDismiss={props.deferDismiss}
          portal={props.portal}
          open={ctx.open()}
          onOpenChange={(value: boolean) => {
            if (value && props.blocked) return
            ctx.setOpen(value)
          }}
          triggerAs={Button}
          triggerProps={{
            variant: "secondary",
            size: "normal",
            get disabled() {
              return props.blocked || !ctx.canOpen()
            },
            get ["aria-label"]() {
              return ctx.controlLabel()
            },
            get ["aria-describedby"]() {
              return ctx.describedBy()
            },
          }}
          trigger={<ModelSelectorTrigger ctx={ctx} />}
          class={`model-selector-popover${ctx.expanded() ? " model-selector-popover--expanded" : ""}`}
        >
          {(bodyH) => <ModelSelectorBody ctx={ctx} nav={nav} bodyH={bodyH} />}
        </PopupSelector>
      </Tooltip>
    </>
  )
}
