/** @jsxImportSource solid-js */
import { Show } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { Icon } from "@aks-copilot/ui/icon"
import type { Translate, WorktreeHealth } from "./types"

/**
 * True for the health states the user can actually act on.
 *
 * `unavailable` means the reconcile could not determine health — one failed `git worktree list`
 * marks every row that way — so it must not render as a warning, must not hide "Update from base",
 * and above all must not offer the entry-dropping removal actions.
 */
export function actionable(health?: WorktreeHealth): boolean {
  return health !== undefined && health !== "unavailable"
}

/** Short badge text for an unhealthy worktree. */
function healthLabel(t: Translate, health: WorktreeHealth): string {
  return t(`agentManager.worktree.health.${health}`)
}

/** One sentence explaining the state and what can be done about it. */
export function healthNote(t: Translate, health: WorktreeHealth, branch: string): string {
  return t(`agentManager.worktree.health.${health}Note`, { branch })
}

/**
 * Health details and recovery actions inside the hover card.
 *
 * Its own component so the reasons and the actions can grow without pushing the row component past
 * its complexity budget.
 */
export function HealthSection(props: {
  t: Translate
  health?: WorktreeHealth
  branch: string
  sessions: number
  onRestore?: () => void
  onRemoveStale: () => void
  onRemoveKeepSessions?: () => void
}) {
  const label = () => (props.health ? healthLabel(props.t, props.health) : props.t("agentManager.worktree.stale"))
  const note = () =>
    props.health ? healthNote(props.t, props.health, props.branch) : props.t("agentManager.worktree.staleTooltip")
  // Keeping the conversations is only meaningful while there are any to keep.
  const keep = () => props.sessions > 0 && props.onRemoveKeepSessions !== undefined
  const badge = () => (props.health === "unavailable" ? "help" : "warning")
  const click = (action?: () => void) => (event: MouseEvent) => {
    event.stopPropagation()
    action?.()
  }
  return (
    <>
      <div class="am-hover-card-divider" />
      <div class="am-hover-card-row am-hover-card-row-stale">
        <span class="am-hover-card-row-label">{props.t("agentManager.worktree.stale")}</span>
        <span class="am-hover-card-row-value am-hover-card-stale-pill" data-health={props.health}>
          <Icon name={badge()} size="small" />
          {label()}
        </span>
      </div>
      <div class="am-hover-card-note">{note()}</div>
      {/* No actions for `unavailable`: nothing is known to be wrong, so there is nothing to fix. */}
      <Show when={actionable(props.health) || props.health === undefined}>
        <div class="am-hover-card-actions">
          <Show when={props.health === "absent-restorable" && props.onRestore}>
            <Button variant="ghost" size="small" onClick={click(props.onRestore)}>
              {props.t("agentManager.worktree.restore")}
            </Button>
          </Show>
          <Show
            when={keep()}
            fallback={
              <Button variant="ghost" size="small" onClick={click(props.onRemoveStale)}>
                {props.t("agentManager.worktree.removeStale")}
              </Button>
            }
          >
            <Button variant="ghost" size="small" onClick={click(props.onRemoveKeepSessions)}>
              {props.t("agentManager.worktree.removeKeepSessions")}
            </Button>
          </Show>
        </div>
      </Show>
    </>
  )
}
