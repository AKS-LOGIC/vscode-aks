import { Show, createEffect, type Accessor } from "solid-js"
import { IconButton } from "@aks-copilot/ui/icon-button"
import { Tooltip } from "@aks-copilot/ui/tooltip"
import { Virtualizer } from "virtua/solid"
import { ModelPreview } from "../ModelPreview"
import type { ModelSelectorState } from "./state"
import type { ModelSelectorNavigation } from "./navigation"
import { ModelGroupLabel } from "./group-label"
import { ModelRowItem } from "./model-row"

/** Popover body: search, virtualized tree, splitter and the preview pane. */
export function ModelSelectorBody(props: {
  ctx: ModelSelectorState
  nav: ModelSelectorNavigation
  bodyH: Accessor<number | undefined>
}) {
  const ctx = props.ctx
  const nav = props.nav

  createEffect(() => {
    if (!ctx.expanded()) return
    const h = props.bodyH()
    if (h === undefined) return
    const chrome = (ctx.dom.searchWrapperRef?.offsetHeight ?? 0) + (ctx.dom.splitterRef?.offsetHeight ?? 0)
    ctx.setPreviewHeight((h - chrome) / 2)
  })

  return (
    <div
      onKeyDown={nav.handleKeyDown}
      class={`model-selector-body${ctx.expanded() ? " model-selector-body--expanded" : ""}`}
      style={{ height: `${props.bodyH()}px` }}
      ref={(el) => (ctx.dom.bodyRef = el)}
    >
      <div class="model-selector-search-wrapper" ref={(el) => (ctx.dom.searchWrapperRef = el)}>
        <input
          ref={(el) => (ctx.dom.searchRef = el)}
          data-autofocus
          class="model-selector-search"
          type="text"
          role="combobox"
          aria-label={ctx.searchLabel()}
          aria-describedby={ctx.describedBy()}
          aria-autocomplete="list"
          aria-haspopup="tree"
          aria-expanded={ctx.open()}
          aria-controls={ctx.listID}
          aria-activedescendant={ctx.activeOptionID()}
          placeholder={ctx.language.t("dialog.model.search.placeholder")}
          value={ctx.search()}
          onInput={(e) => {
            ctx.setPointer(false)
            ctx.setBrowsing(false)
            ctx.setNavigating(false)
            ctx.setSearch(e.currentTarget.value)
          }}
          onMouseDown={(e) => {
            const input = e.currentTarget
            if (input.selectionStart !== input.selectionEnd || input.selectionStart !== input.value.length) {
              ctx.setBrowsing(false)
              ctx.setNavigating(false)
            }
          }}
        />
        <Show when={!ctx.props.collapsed}>
          <Tooltip
            value={ctx.expanded() ? ctx.language.t("dialog.model.collapse") : ctx.language.t("dialog.model.expand")}
            placement="top"
          >
            <IconButton
              icon={ctx.expanded() ? "collapse" : "expand"}
              size="small"
              variant="ghost"
              aria-label={
                ctx.expanded() ? ctx.language.t("dialog.model.collapse") : ctx.language.t("dialog.model.expand")
              }
              aria-expanded={ctx.expanded()}
              aria-controls={ctx.previewID}
              onClick={() => {
                if (ctx.expanded()) {
                  ctx.setPreActiveKey(null)
                  ctx.setPreviewKey(null)
                }
                ctx.setExpanded(!ctx.expanded())
                requestAnimationFrame(() => {
                  ctx.dom.searchRef?.focus()
                  nav.scrollRow(ctx.preActiveKey() ?? ctx.selectedKey(), "nearest")
                })
              }}
            />
          </Tooltip>
        </Show>
      </div>

      <div
        id={ctx.listID}
        class="model-selector-list"
        role="tree"
        aria-label={ctx.label()}
        ref={(el) => (ctx.dom.listRef = el)}
        onMouseMove={nav.pointerMove}
      >
        <Show when={ctx.groups().length === 0}>
          <div class="model-selector-empty" role="status" aria-live="polite">
            {ctx.language.t("dialog.model.empty")}
          </div>
        </Show>

        <Show when={ctx.nodes().length > 0}>
          <Virtualizer
            ref={ctx.setVirtualizer}
            data={ctx.nodes()}
            keepMounted={ctx.mounted()}
            bufferSize={120}
            itemSize={30}
          >
            {(node) => {
              if (node.kind === "group" && node.group) {
                return <ModelGroupLabel ctx={ctx} nav={nav} group={node.group} />
              }
              const row = node.row
              if (!row) return null
              return <ModelRowItem ctx={ctx} nav={nav} row={row} />
            }}
          </Virtualizer>
        </Show>
      </div>

      <Show when={ctx.expanded()}>
        <div class="model-selector-splitter" ref={(el) => (ctx.dom.splitterRef = el)} onMouseDown={nav.onSplitterMouseDown} />
      </Show>
      <div
        id={ctx.previewID}
        aria-hidden={!ctx.expanded()}
        class={`model-selector-preview${ctx.expanded() ? " model-selector-preview--visible" : ""}`}
        style={ctx.expanded() ? { height: `${ctx.previewHeight()}px` } : {}}
      >
        <Show when={ctx.expanded()}>
          <ModelPreview model={ctx.previewModel() ?? ctx.activeModel() ?? null} models={ctx.visibleModels()} />
        </Show>
      </div>
    </div>
  )
}
