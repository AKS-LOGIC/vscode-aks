import type { Accessor } from "solid-js"
import type { EnrichedModel } from "../../../context/provider"
import type { ModelSelection } from "../../../types/messages"

// Row / group key helpers — single source of truth for key formatting.
export const CLEAR_KEY = "clear"
export const FAVORITES_KEY = "favorites"
export const AUTO_KEY = "auto"
export const RECOMMENDED_KEY = "recommended"
export const MOST_USED_KEY = "most-used"

export function modelKey(providerID: string, modelID: string) {
  return `${providerID}/${modelID}`
}

export function rowKey(kind: "model" | "favorite", providerID: string, modelID: string) {
  return `${kind}:${providerID}/${modelID}`
}

export function groupKey(key: string) {
  return `group:${key}`
}

export interface ModelRow {
  key: string
  kind: "clear" | "favorite" | "model"
  model?: EnrichedModel
}

export interface ModelGroup {
  key: string
  label?: string
  rows: ModelRow[]
}

export interface ModelNode {
  key: string
  kind: "group" | "row"
  group?: ModelGroup
  row?: ModelRow
}

export interface ScrollAnchor {
  key: string
  // Virtual content offset of the anchored row before the list mutates.
  // Works even when the row is scrolled out of the mounted window.
  offset: number | undefined
  scroll: number
}

export interface ModelSelectorBaseProps {
  /** Current selection (null = nothing selected) */
  value: ModelSelection | null
  /** Called when the user picks a model */
  onSelect: (providerID: string, modelID: string) => void
  /** Called after a pick closes the popover */
  onPick?: () => void
  /** Called after Escape closes the popover without picking */
  onCancel?: () => void
  /** Popover placement — defaults to "top-start" */
  placement?: "top-start" | "bottom-start" | "bottom-end" | "top-end"
  /** Allow clearing the selection (shows a "Not set" option) */
  allowClear?: boolean
  /** Label shown for the clear option */
  clearLabel?: string
  /** Include the aks-copilot-auto/small model in the list — defaults to false */
  includeAutoSmall?: boolean
  /** Override the provider catalog for constrained selectors. */
  models?: EnrichedModel[]
  /** Show favorites group and favorite buttons — defaults to true. */
  favorites?: boolean
  /** Delay outside dismissal while the popover opens inside a dialog. */
  deferDismiss?: boolean
  /** Render inline instead of through a portal when nested in a dialog. */
  portal?: boolean
  /** Accessible purpose of this model setting or selector. */
  label?: string
  /** Additional accessible context for this model setting. */
  description?: string
  /** Only respond to picker events from this prompt scope. */
  trigger?: string
  /** Disable this prompt-scoped selector while a permission owns the prompt. */
  blocked?: boolean
  /**
   * Force the compact list layout. Used by inline `@` model references, where
   * there is no current model for the preview pane and picking is a one-click,
   * insert-only action. The persisted chat-selector preference is not changed.
   */
  collapsed?: boolean
}

export interface ModelSelectorProps {
  sessionID?: Accessor<string | undefined>
  blocked?: boolean
}
