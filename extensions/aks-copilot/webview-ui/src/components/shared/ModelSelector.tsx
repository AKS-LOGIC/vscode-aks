/**
 * ModelSelector component
 * Popover-based selector for choosing a provider/model in the chat prompt area.
 *
 * ModelSelectorBase — reusable core that accepts value/onSelect props.
 * ModelSelector    — thin wrapper wired to session context for chat usage.
 *
 * The implementation is split across ./model-selector-impl/ so each module
 * stays within the pure-LOC budget.
 */

export { ModelSelectorBase } from "./model-selector-impl/model-selector-base"
export { ModelSelector } from "./model-selector-impl/model-selector"
export type { ModelSelectorBaseProps, ModelSelectorProps } from "./model-selector-impl/shapes"
