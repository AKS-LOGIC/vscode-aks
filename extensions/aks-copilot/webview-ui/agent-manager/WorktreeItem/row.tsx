/** @jsxImportSource solid-js */
import { Show, createEffect, onCleanup } from "solid-js"
import { ContextMenu } from "@aks-copilot/ui/context-menu"
import { Icon } from "@aks-copilot/ui/icon"
import { IconButton } from "@aks-copilot/ui/icon-button"
import { Button } from "@aks-copilot/ui/button"
import { Tooltip, TooltipKeybind } from "@aks-copilot/ui/tooltip"
import { ActivityIcon } from "../../src/components/shared/ActivityIcon"
import { label } from "../../../src/shared/session-activity"
import { useLanguage } from "../../src/context/language"
import { createWorktreeVisuals, hasStats } from "./state"
import { healthNote } from "./health"
import { RunBadge } from "./run-badge"
import { PRBadge } from "./pr-badge"
import type { WorktreeItemProps } from "./types"

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent)

const MAX_SHORTCUT = 9

/** The clickable worktree row: label, stale badge, rename input, stats, actions, subtitle, PR badge. */
export function WorktreeRow(props: {
  data: WorktreeItemProps
  onActionHover: (value: boolean) => void
  onHideHover: () => void
}) {
  const { t } = useLanguage()
  const data = props.data
  const { state, problem, badge, blocked } = createWorktreeVisuals(data)
  let card: HTMLDivElement | undefined
  let trash: HTMLButtonElement | undefined

  createEffect(() => {
    if (!data.pendingDelete) return
    if (blocked()) {
      data.onCancelDelete?.()
      return
    }
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !card?.contains(event.target)) data.onCancelDelete?.()
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      event.preventDefault()
      event.stopPropagation()
      data.onCancelDelete?.()
      trash?.focus()
    }
    document.addEventListener("pointerdown", dismiss, true)
    document.addEventListener("keydown", escape, true)
    onCleanup(() => {
      document.removeEventListener("pointerdown", dismiss, true)
      document.removeEventListener("keydown", escape, true)
    })
  })

  return (
    <ContextMenu.Trigger as="div" style={{ display: "contents" }}>
      <div
        ref={card}
        inert={data.completed}
        class="am-worktree-item"
        classList={{
          "am-worktree-item-active": data.active,
          "am-worktree-pending-delete": data.pendingDelete,
          "am-wt-grouped": data.grouped,
          "am-wt-group-end": data.groupEnd,
        }}
        data-sidebar-id={data.preview || data.completed ? undefined : (data.sidebarId ?? data.worktree.id)}
        onClick={() => {
          data.onCancelDelete?.()
          data.onClick()
        }}
      >
        <div class="am-wt-icon" data-activity={state()} aria-label={t(label(state()))}>
          <ActivityIcon state={state()} idle={<Icon name="branch" size="small" />} />
        </div>
        <div class="am-wt-content">
          {/* Row 1: label + stale badge + stats/hover-actions overlay */}
          <div class="am-wt-row1">
            <Show when={problem()}>
              <Tooltip
                value={
                  data.health
                    ? healthNote(t, data.health, data.worktree.branch)
                    : t("agentManager.worktree.staleTooltip")
                }
                placement="top"
                contentClass="am-tooltip-wrap"
              >
                <span class="am-worktree-stale-badge" data-health={data.health}>
                  <Icon name={badge()} size="small" />
                </span>
              </Tooltip>
            </Show>
            <Show
              when={data.renaming}
              fallback={
                <span
                  class="am-worktree-branch"
                  onDblClick={(e) => {
                    e.stopPropagation()
                    data.onStartRename(data.label)
                  }}
                  title={t("agentManager.worktree.doubleClickRename")}
                >
                  {/* Inner span keeps the finish strikethrough tight to the text. */}
                  <span class="am-wt-name">{data.label}</span>
                </span>
              }
            >
              <input
                class="am-worktree-rename-input"
                value={data.renameValue}
                onInput={(e) => data.onRenameInput(e.currentTarget.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    data.onCommitRename()
                  }
                  if (e.key === "Escape") {
                    e.preventDefault()
                    data.onCancelRename()
                  }
                }}
                onBlur={() => data.onCommitRename()}
                onClick={(e) => e.stopPropagation()}
                ref={(el) =>
                  requestAnimationFrame(() =>
                    requestAnimationFrame(() => {
                      el.focus()
                      el.select()
                    }),
                  )
                }
              />
            </Show>
            {/* Grid cell: stats visible by default, hover actions on top */}
            <div class="am-wt-actions-cell">
              <Show when={data.stats === undefined}>
                <div class="am-worktree-stats-skeleton">
                  <div class="am-worktree-stats-skeleton-row" />
                </div>
              </Show>
              <Show when={hasStats(data.stats)}>
                <div class="am-worktree-stats">
                  <Show when={data.stats!.behind > 0}>
                    <span class="am-worktree-behind">↓{data.stats!.behind}</span>
                  </Show>
                  <Show when={data.stats!.ahead > 0}>
                    <span class="am-worktree-commits">↑{data.stats!.ahead}</span>
                  </Show>
                  <Show
                    when={data.stats!.additions > 0 || data.stats!.deletions > 0}
                    fallback={
                      <Show when={data.stats!.files > 0}>
                        <span class="am-stat-files">{data.stats!.files}f</span>
                      </Show>
                    }
                  >
                    <Show when={data.stats!.additions > 0}>
                      <span class="am-stat-additions">+{data.stats!.additions}</span>
                    </Show>
                    <Show when={data.stats!.deletions > 0}>
                      <span class="am-stat-deletions">−{data.stats!.deletions}</span>
                    </Show>
                  </Show>
                </div>
              </Show>
              <Show when={data.pendingDelete && !blocked()}>
                <Button
                  class="am-worktree-delete-hint"
                  size="small"
                  variant="ghost"
                  onClick={(e: MouseEvent) => {
                    e.stopPropagation()
                    if (!blocked()) data.onDelete(e)
                  }}
                >
                  {t("agentManager.worktree.confirmDelete")}
                </Button>
              </Show>
              <div class="am-wt-hover-actions">
                <Show when={data.shortcut !== undefined && data.shortcut >= 2 && data.shortcut <= MAX_SHORTCUT}>
                  <span class="am-shortcut-badge">
                    {isMac ? "⌘" : "Ctrl+"}
                    {data.shortcut}
                  </span>
                </Show>
                <Show when={!blocked() && !data.pendingDelete}>
                  <div
                    class="am-worktree-close"
                    onMouseEnter={() => props.onActionHover(true)}
                    onMouseLeave={() => props.onActionHover(false)}
                  >
                    <TooltipKeybind
                      title={t("agentManager.worktree.delete")}
                      keybind={data.closeKeybind}
                      placement="top"
                    >
                      <IconButton
                        ref={trash}
                        icon="trash"
                        size="small"
                        variant="ghost"
                        aria-label={t("agentManager.worktree.delete")}
                        onClick={(e: MouseEvent) => {
                          e.stopPropagation()
                          if (blocked()) return
                          data.onCancelDelete?.()
                          data.onDelete(e)
                        }}
                      />
                    </TooltipKeybind>
                  </div>
                </Show>
              </div>
            </div>
          </div>
          {/* Row 2: branch subtitle + PR badge */}
          <div class="am-wt-row2">
            <Show when={data.subtitle}>
              <span class="am-worktree-subtitle">{data.subtitle}</span>
            </Show>
            <RunBadge status={data.runStatus} />
            <Show
              when={data.pr}
              fallback={
                <Show when={data.stats === undefined}>
                  <div class="am-pr-badge-skeleton" />
                </Show>
              }
            >
              {(pr) => (
                <PRBadge
                  pr={pr()}
                  onOpen={data.onOpenPR}
                  onOpenComments={data.onOpenComments}
                  onHideHover={props.onHideHover}
                  onActionHover={props.onActionHover}
                />
              )}
            </Show>
          </div>
        </div>
      </div>
    </ContextMenu.Trigger>
  )
}
