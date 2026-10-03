/** @jsxImportSource solid-js */
import { Component, Show, createSignal } from "solid-js"
import { Icon } from "@aks-copilot/ui/icon"
import { HoverCard } from "@aks-copilot/ui/hover-card"
import { ContextMenu } from "@aks-copilot/ui/context-menu"
import { useLanguage } from "../../src/context/language"
import type { WorktreeItemProps } from "./types"
import { Completion } from "./completion"
import { WorktreeRow } from "./row"
import { WorktreeHoverCard } from "./hover-card"
import { WorktreeContextMenu } from "./context-menu"

/**
 * Sidebar worktree item: hover card, context menu and completion animation wrap
 * the {@link WorktreeRow}. The row owns the row markup; this component owns the
 * hover/action state shared by the row and its popovers.
 */
export const WorktreeItem: Component<WorktreeItemProps> = (props) => {
  const { t } = useLanguage()
  const [hovered, setHovered] = createSignal(false)
  const [overAction, setOverAction] = createSignal(false)

  return (
    <Completion completed={props.completed} onEnd={props.onCompletionEnd}>
      <Show when={props.groupStart}>
        <div class="am-wt-group-header">
          <Icon name="layers" size="small" />
          <span class="am-wt-group-label">{t("agentManager.worktree.versions", { count: props.groupSize })}</span>
        </div>
      </Show>
      <ContextMenu>
        <HoverCard
          class="am-worktree-hover-card"
          openDelay={0}
          closeDelay={0}
          placement="right-start"
          gutter={8}
          open={hovered() && !overAction() && !props.pendingDelete && !props.completed}
          onOpenChange={(open) => setHovered(open)}
          trigger={
            <WorktreeRow data={props} onActionHover={setOverAction} onHideHover={() => setHovered(false)} />
          }
        >
          <WorktreeHoverCard data={props} />
        </HoverCard>
        <WorktreeContextMenu data={props} />
      </ContextMenu>
      <Show when={props.completed}>
        <span class="am-worktree-completion-status" role="status">
          {props.label}: {t("ui.patch.action.deleted")}
        </span>
      </Show>
    </Completion>
  )
}
