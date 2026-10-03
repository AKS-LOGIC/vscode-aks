import { Show } from "solid-js"
import { groupKey } from "./shapes"
import type { ModelGroup } from "./shapes"
import type { ModelSelectorState } from "./state"
import type { ModelSelectorNavigation } from "./navigation"

/** Collapsible group heading in the model tree. */
export function ModelGroupLabel(props: {
  ctx: ModelSelectorState
  nav: ModelSelectorNavigation
  group: ModelGroup
}) {
  const ctx = props.ctx
  const key = groupKey(props.group.key)
  const shown = () => ctx.isGroupOpen(props.group.key)
  return (
    <div
      id={ctx.optionID(key)}
      data-key={key}
      class={`model-selector-group-label${ctx.props.allowClear || props.group.key !== ctx.groups()[0]?.key ? " model-selector-group-label--divided" : ""}${ctx.isSelected(key) ? " selected" : ""}${ctx.isSelected(key) && !ctx.pointer() ? " keyboard-focused" : ""}`}
      role="treeitem"
      aria-level={1}
      aria-expanded={shown()}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => props.nav.toggleGroup(props.group.key)}
    >
      <svg
        class={`model-selector-group-chevron${shown() ? "" : " model-selector-group-chevron--collapsed"}`}
        width="10"
        height="10"
        viewBox="0 0 16 16"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M4 6l4 5 4-5H4z" />
      </svg>
      <span>{props.group.label}</span>
      <Show when={!shown() && ctx.hasSearch()}>
        <span class="model-selector-group-match-dot" aria-hidden="true" />
      </Show>
    </div>
  )
}
