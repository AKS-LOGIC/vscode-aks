import { Show } from "solid-js"
import { Icon } from "@aks-copilot/ui/icon"
import { Tag } from "@aks-copilot/ui/tag"
import { Tooltip } from "@aks-copilot/ui/tooltip"
import { hasByok, isAuto, isDataCollectedModel, isFree, sanitizeName } from "../model-selector-utils"
import { CLEAR_KEY, modelKey } from "./shapes"
import type { ModelRow } from "./shapes"
import type { ModelSelectorState } from "./state"
import type { ModelSelectorNavigation } from "./navigation"

/** A single treeitem: either the "not set" clear row or a model row. */
export function ModelRowItem(props: {
  ctx: ModelSelectorState
  nav: ModelSelectorNavigation
  row: ModelRow
}) {
  const ctx = props.ctx
  const row = props.row

  if (row.kind === "clear") {
    return (
      <div
        id={ctx.optionID(CLEAR_KEY)}
        data-key={CLEAR_KEY}
        class={`model-selector-item${ctx.isSelected(CLEAR_KEY) && !ctx.pointer() ? " keyboard-focused" : ""}${ctx.isSelected(CLEAR_KEY) ? " selected" : ""}${!ctx.props.value?.providerID ? " active" : ""}`}
        role="treeitem"
        aria-level={1}
        aria-selected={!ctx.props.value?.providerID}
        onClick={() => props.nav.pickClear()}
      >
        <span class="model-selector-item-name" style={{ "font-style": "italic", opacity: 0.7 }}>
          {ctx.props.clearLabel ?? ctx.language.t("dialog.model.notSet")}
        </span>
      </div>
    )
  }

  const model = row.model
  if (!model) return null

  const hovered = () => ctx.isSelected(row.key)
  const preActive = () => ctx.isPreActive(row.key)
  const starred = () => ctx.favoriteKeys().has(modelKey(model.providerID, model.id))
  const showSelect = () => ctx.expanded() && preActive() && !ctx.isActive(model)
  const starLabel = () =>
    `${starred() ? ctx.language.t("model.favorite.remove") : ctx.language.t("model.favorite.add")}: ${sanitizeName(model.name)}`

  return (
    <div role="presentation" class={`model-selector-row${hovered() || preActive() ? " selected" : ""}`}>
      <div
        id={ctx.optionID(row.key)}
        data-key={row.key}
        class={`model-selector-item${(hovered() && !ctx.pointer()) || preActive() ? " keyboard-focused" : ""}${hovered() || preActive() ? " selected" : ""}${ctx.chosen(row) ? " active" : ""}`}
        role="treeitem"
        aria-level={2}
        aria-selected={ctx.chosen(row)}
        onClick={() => {
          if (!ctx.expanded()) {
            props.nav.selectRow(row)
            return
          }
          props.nav.setRow(row.key)
          ctx.setPreviewKey(row.key)
          ctx.dom.searchRef?.focus()
        }}
        onDblClick={() => {
          if (ctx.expanded()) props.nav.selectRow(row)
        }}
      >
        <div class="model-selector-item-left">
          <span class="model-selector-item-name">
            {(() => {
              const full = sanitizeName(model.name)
              const sep = full.indexOf(": ")
              if (sep < 0) return <span class="model-selector-item-name-main">{full}</span>
              return (
                <>
                  <span class="model-selector-item-name-provider">{full.slice(0, sep)}</span>
                  <span class="model-selector-item-name-main">{full.slice(sep + 2)}</span>
                </>
              )
            })()}
          </span>
          <Show when={isAuto(model)}>
            <Tooltip value={ctx.autoLabel(model)} placement="top">
              <span class="model-selector-auto-icon" aria-label={ctx.autoLabel(model)}>
                <Icon name="models" size="small" />
              </span>
            </Tooltip>
          </Show>
          <Show when={isFree(model) || hasByok(model) || isDataCollectedModel(model)}>
            <span class="model-selector-free-data">
              <Show when={isFree(model) && !hasByok(model)}>
                <span class="model-selector-data-badge">
                  <Tag data-variant="member">{ctx.freeLabel()}</Tag>
                </span>
              </Show>
              <Show when={hasByok(model)}>
                <span class="model-selector-data-badge model-selector-data-badge--byok">
                  <Tag data-variant="member">BYOK</Tag>
                </span>
              </Show>
              <Show when={isDataCollectedModel(model)}>
                <Tooltip value={ctx.dataLabel()} placement="top">
                  <span class="model-selector-free-data-icon" aria-label={ctx.dataLabel()}>
                    <Icon name="book-open-check" size="small" />
                  </span>
                </Tooltip>
              </Show>
            </span>
          </Show>
          <span class="model-selector-item-provider-tag">{model.providerName}</span>
        </div>
      </div>
      <Show when={ctx.session && ctx.props.favorites !== false}>
        <button
          type="button"
          class={`model-selector-star${starred() ? " model-selector-star--active" : ""}`}
          aria-label={starLabel()}
          aria-pressed={starred()}
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation()
            props.nav.toggleFavorite(model, row)
            ctx.dom.searchRef?.focus()
          }}
        >
          <Icon name={starred() ? "star-filled" : "star"} size="small" />
        </button>
      </Show>
      <Show when={showSelect()}>
        <button
          type="button"
          class="model-selector-item-select-btn"
          aria-label={`${ctx.language.t("dialog.model.select")}: ${sanitizeName(model.name)}`}
          onClick={() => props.nav.selectRow(row)}
        >
          {ctx.language.t("dialog.model.select")}
        </button>
      </Show>
    </div>
  )
}
