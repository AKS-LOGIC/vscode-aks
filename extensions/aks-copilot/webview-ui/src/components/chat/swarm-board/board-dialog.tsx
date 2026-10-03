/** @jsxImportSource solid-js */

/**
 * The large board dialog opened by the SwarmBoard trigger. Extracted from
 * SwarmBoard.tsx so that module stays within the LOC budget. Receives the
 * controller's accessors and actions as a dependency bag rather than
 * re-deriving them, so behavior is identical to the previous inline `view`.
 */

import { For, Show, createEffect, on, onCleanup, type Accessor, type JSX } from "solid-js"
import { BoardMessage } from "@aks-copilot/ui/board-message"
import { createAutoScroll } from "@aks-copilot/ui/hooks"
import { Dialog } from "@aks-copilot/ui/dialog"
import { IconButton } from "@aks-copilot/ui/icon-button"
import { Tooltip } from "@aks-copilot/ui/tooltip"
import { Spinner } from "@aks-copilot/ui/spinner"
import { useDialog } from "@aks-copilot/ui/context/dialog"
import type { SessionBoard } from "../../../types/messages"
import type { useLanguage } from "../../../context/language"

export interface BoardViewDeps {
  open: Accessor<boolean>
  board: Accessor<SessionBoard | undefined>
  pending: Accessor<{ before?: string } | undefined>
  error: Accessor<string | undefined>
  language: ReturnType<typeof useLanguage>
  request: (before?: string) => void
  show: (content: () => JSX.Element) => void
  reset: () => void
  openAgent: (id: string, title?: string) => void
  dialog: ReturnType<typeof useDialog>
}

export function createBoardView(deps: BoardViewDeps): () => void {
  const { open, board, pending, error, language, request, show, reset, openAgent, dialog } = deps

  return () => {
    request()
    show(() => {
      const scroll = createAutoScroll({ working: open, overflowAnchor: "dynamic" })
      let viewport: HTMLDivElement | undefined
      let resize: ResizeObserver | undefined
      let anchor: { element: HTMLElement; top: number } | undefined
      const more = () => {
        const current = board()
        if (
          !open() ||
          !viewport ||
          viewport.scrollTop > 160 ||
          !current?.hasMore ||
          !current.cursor ||
          pending() ||
          error()
        )
          return
        const element = viewport.querySelector<HTMLElement>('[data-slot="board-message-body"]')
        if (scroll.userScrolled() && element)
          anchor = { element, top: element.getBoundingClientRect().top - viewport.getBoundingClientRect().top }
        request(current.cursor)
      }
      createEffect(
        on(
          () => board()?.messages,
          () => {
            const current = anchor
            anchor = undefined
            if (!current) return
            queueMicrotask(() => {
              if (!viewport?.isConnected || !current.element.isConnected) return
              viewport.scrollTop +=
                current.element.getBoundingClientRect().top - viewport.getBoundingClientRect().top - current.top
            })
          },
        ),
      )
      onCleanup(() => resize?.disconnect())
      return (
        <Dialog
          title={language.t("task.swarm.title")}
          size="large"
          class="task-board"
          action={
            <div class="task-board-actions">
              <Show when={pending()}>
                <span
                  role="status"
                  aria-label={language.t(pending()?.before ? "session.messages.loadingEarlier" : "task.swarm.loading")}
                >
                  <Spinner />
                </span>
              </Show>
              <Tooltip value={language.t("task.swarm.refresh")}>
                <IconButton
                  icon="refresh"
                  size="small"
                  variant="ghost"
                  aria-label={language.t("task.swarm.refresh")}
                  disabled={!!pending()}
                  onClick={() => {
                    scroll.resume()
                    request()
                  }}
                />
              </Tooltip>
              <Tooltip value={language.t("task.swarm.reset")}>
                <IconButton
                  icon="trash"
                  size="small"
                  variant="ghost"
                  aria-label={language.t("task.swarm.reset")}
                  disabled={!!pending()}
                  onClick={reset}
                />
              </Tooltip>
              <IconButton
                icon="close-small"
                size="small"
                variant="ghost"
                aria-label={language.t("common.close")}
                onClick={() => dialog.close()}
              />
            </div>
          }
        >
          <Show when={error()}>{(message) => <p role="alert">{message()}</p>}</Show>
          <div
            class="task-board-scroll"
            tabIndex={0}
            role="region"
            aria-label={language.t("task.swarm.title")}
            ref={(el) => {
              viewport = el
              scroll.scrollRef(el)
            }}
            onScroll={() => {
              scroll.handleScroll()
              if (anchor && pending()?.before && viewport) {
                anchor = scroll.userScrolled()
                  ? {
                      element: anchor.element,
                      top: anchor.element.getBoundingClientRect().top - viewport.getBoundingClientRect().top,
                    }
                  : undefined
              }
              more()
            }}
            onWheel={(event) => {
              if (event.deltaY < 0) {
                scroll.pause()
                more()
              }
            }}
            onKeyDown={(event) => {
              if (["ArrowUp", "PageUp", "Home"].includes(event.key)) {
                scroll.pause()
                more()
              }
            }}
          >
            <div
              class="task-board-list"
              data-component="board-messages"
              ref={(el) => {
                resize?.disconnect()
                if (!el) return
                scroll.contentRef(el)
                resize = new ResizeObserver(() => {
                  if (viewport && viewport.scrollHeight <= viewport.clientHeight) more()
                })
                resize.observe(el)
              }}
            >
              <For each={board()?.messages ?? []}>
                {(message) => <BoardMessage {...message} onSessionClick={openAgent} />}
              </For>
            </div>
          </div>
        </Dialog>
      )
    })
  }
}
