import { Show } from "solid-js"
import type { LocalGitStats } from "../../src/types/messages"
import type { LanguageContextValue } from "../../src/context/language"
import { LocalActivity } from "../../src/components/shared/ActivityIcon"
import { label, type Activity } from "../../../src/shared/session-activity"
import { StatsSkeleton } from "../Skeleton"

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent)

/** The "Local" row pinned at the top of an expanded project. */
export function LocalItem(props: {
  projectId: string
  active: boolean
  local?: LocalGitStats
  activity: Activity
  t: LanguageContextValue["t"]
  shortcut?: number
  onSelect: () => void
}) {
  return (
    <button
      class="am-local-item"
      classList={{ "am-local-item-active": props.active }}
      data-sidebar-id={`${props.projectId}:local`}
      onClick={props.onSelect}
    >
      <LocalActivity state={props.activity} label={props.t(label(props.activity))} />
      <div class="am-local-text">
        <span class="am-local-label">{props.t("agentManager.local")}</span>
        <Show when={props.local === undefined}>
          <span class="am-local-branch-skeleton" />
        </Show>
        <Show when={props.local?.branch}>
          <span class="am-local-branch">{props.local!.branch}</span>
        </Show>
      </div>
      <div class="am-wt-actions-cell">
        <Show when={props.local === undefined}>
          <StatsSkeleton />
        </Show>
        <Show
          when={props.local && (props.local.additions || props.local.deletions || props.local.ahead || props.local.behind)}
        >
          <div class="am-worktree-stats">
            <Show when={props.local!.behind}>
              <span class="am-worktree-behind">↓{props.local!.behind}</span>
            </Show>
            <Show when={props.local!.ahead}>
              <span class="am-worktree-commits">↑{props.local!.ahead}</span>
            </Show>
            <Show when={props.local!.additions}>
              <span class="am-stat-additions">+{props.local!.additions}</span>
            </Show>
            <Show when={props.local!.deletions}>
              <span class="am-stat-deletions">−{props.local!.deletions}</span>
            </Show>
          </div>
        </Show>
        <div class="am-wt-hover-actions">
          <Show when={props.shortcut}>
            {(shortcut) => (
              <span class="am-shortcut-badge">
                {isMac ? "⌘" : "Ctrl+"}
                {shortcut()}
              </span>
            )}
          </Show>
        </div>
      </div>
    </button>
  )
}
