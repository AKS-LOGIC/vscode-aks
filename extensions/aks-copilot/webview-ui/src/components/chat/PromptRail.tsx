/** @jsxImportSource solid-js */

import { IconButton } from "@aks-copilot/ui/icon-button"
import { Spinner } from "@aks-copilot/ui/spinner"
import { Tooltip } from "@aks-copilot/ui/tooltip"
import { For, Show, type Accessor } from "solid-js"
import { Portal } from "solid-js/web"
import { VList } from "virtua/solid"
import { useLanguage } from "../../context/language"
import { ROW_HEIGHT, type PromptRailItem } from "./prompt-rail"
import { usePromptRail, type PromptRailProps } from "./prompt-rail/use-prompt-rail"

export type { PromptRailProps } from "./prompt-rail/use-prompt-rail"

export function PromptRail(props: PromptRailProps) {
  const language = useLanguage()
  const rail = usePromptRail(props)

  const row = (item: PromptRailItem, index: Accessor<number>) => (
    <button
      type="button"
      class="prompt-rail-row"
      classList={{ "prompt-rail-row--hover": item.key === rail.hover() }}
      data-prompt-index={index()}
      aria-label={rail.label(item, index())}
      onMouseEnter={() => rail.setHover(item.key)}
      onClick={() => props.onSelect(item)}
    >
      <span class="prompt-rail-row-prompt" data-queued={item.queued || undefined}>
        <Show when={item.queued}>
          <span class="prompt-rail-row-status">{language.t("session.prompts.queued")} · </span>
        </Show>
        {item.prompt}
      </span>
      <Show when={item.answer || !item.prompt}>
        <span class="prompt-rail-row-answer">{item.answer || language.t("session.prompts.noAnswer")}</span>
      </Show>
    </button>
  )

  return (
    <Show when={rail.entries().length >= 2}>
      <nav
        ref={(el) => rail.setRail(el)}
        class="prompt-rail"
        data-side={props.side}
        aria-label={language.t("session.prompts.navLabel")}
        style={{ "--prompt-rail-step": `${rail.step()}px` }}
        onMouseLeave={rail.closeCard}
        onFocusOut={rail.navFocusOut}
        onKeyDown={rail.onKeyDown}
        onWheel={rail.navWheel}
      >
        <For each={rail.entries()}>
          {(entry, index) => (
            <button
              type="button"
              class="prompt-rail-tick"
              classList={{
                "prompt-rail-tick--active": rail.entryActive(entry),
                "prompt-rail-tick--open": rail.open() && index() === rail.focused(),
                "prompt-rail-tick--overflow": entry.type !== "prompt",
              }}
              data-queued={(entry.type === "prompt" && entry.item.queued) || undefined}
              aria-label={rail.entryLabel(entry)}
              tabIndex={index() === (rail.focused() ?? 0) ? 0 : -1}
              onMouseEnter={(event) => rail.preview(index(), event)}
              onMouseLeave={rail.cancelOpen}
              onFocus={() => rail.openCard(index())}
              onClick={() => {
                rail.cancelOpen()
                if (entry.type === "prompt") props.onSelect(entry.item)
                if (entry.type === "history") rail.selectFirst()
                if (entry.type === "overflow") rail.openCard(index())
              }}
            >
              <span class="prompt-rail-tick-line" />
            </button>
          )}
        </For>
      </nav>

      <Show when={rail.open() && rail.anchor()}>
        {(position) => (
          <Portal>
            <div
              ref={(el) => rail.setCard(el)}
              class="prompt-rail-card"
              data-side={props.side}
              data-virtualized={rail.virtualized() || undefined}
              role="dialog"
              aria-label={language.t("session.prompts.navLabel")}
              style={{
                top: `${position().top}px`,
                left: props.side === "left" ? `${position().edge}px` : "auto",
                right: props.side === "right" ? `${position().edge}px` : "auto",
                "--prompt-rail-card-height": `${position().height}px`,
              }}
              onMouseEnter={rail.cancelClose}
              onMouseLeave={rail.closeCard}
              onFocusIn={rail.cancelClose}
              onFocusOut={rail.cardFocusOut}
              onWheel={rail.cardWheel}
              onScroll={rail.cardScroll}
            >
              <div class="prompt-rail-card-header">
                <span class="prompt-rail-card-title">{language.t("session.prompts.navLabel")}</span>
                <div class="prompt-rail-card-actions">
                  <Tooltip value={language.t("session.prompts.first")} placement="top">
                    <IconButton
                      icon="arrow-up"
                      label={language.t("session.prompts.first")}
                      aria-label={language.t("session.prompts.first")}
                      variant="ghost"
                      size="small"
                      disabled={props.seeking() || props.loadingOlder()}
                      onClick={rail.selectFirst}
                    />
                  </Tooltip>
                  <Tooltip value={language.t("session.prompts.latest")} placement="top">
                    <IconButton
                      icon="arrow-down-to-line"
                      label={language.t("session.prompts.latest")}
                      aria-label={language.t("session.prompts.latest")}
                      variant="ghost"
                      size="small"
                      onClick={rail.selectLatest}
                    />
                  </Tooltip>
                </div>
              </div>
              <Show when={props.loadingOlder() || props.seeking()}>
                <div class="prompt-rail-loading" role="status">
                  <Spinner />
                  <span>{language.t("session.messages.loadingEarlier")}</span>
                </div>
              </Show>
              <Show
                when={rail.virtualized()}
                fallback={
                  <div class="prompt-rail-list-static">
                    <For each={rail.items()}>{row}</For>
                  </div>
                }
              >
                <VList
                  ref={(handle) => rail.setList(handle)}
                  class="prompt-rail-list"
                  data={rail.items()}
                  itemSize={ROW_HEIGHT}
                  bufferSize={ROW_HEIGHT * 3}
                  shift={props.prepending()}
                  onScroll={rail.page}
                  onScrollEnd={rail.listScrollEnd}
                >
                  {row}
                </VList>
              </Show>
            </div>
          </Portal>
        )}
      </Show>
    </Show>
  )
}
