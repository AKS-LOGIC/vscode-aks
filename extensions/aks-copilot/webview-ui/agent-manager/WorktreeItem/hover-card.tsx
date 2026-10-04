/** @jsxImportSource solid-js */
import { Show } from "solid-js"
import { Icon } from "@aks-copilot/ui/icon"
import { useLanguage } from "../../src/context/language"
import { description, label } from "../../../src/shared/session-activity"
import { formatRelativeDate } from "../../src/utils/date"
import { createWorktreeVisuals, hasStats } from "./state"
import { HealthSection } from "./health"
import { prStateLabel, reviewLabel } from "./pr-badge"
import type { WorktreeItemProps } from "./types"

/** Hover-card detail panel for a worktree: branch, activity, stats, health, PR, hints. */
export function WorktreeHoverCard(props: { data: WorktreeItemProps }) {
  const { t } = useLanguage()
  const data = props.data
  const { state, problem, name } = createWorktreeVisuals(data)
  const handleOpenPR = (e: MouseEvent) => {
    e.stopPropagation()
    e.preventDefault()
    data.onOpenPR?.()
  }
  return (
    <div class="am-hover-card">
      <div class="am-hover-card-header">
        <div>
          <div class="am-hover-card-label">{t("agentManager.hoverCard.branch")}</div>
          <div class="am-hover-card-branch">{data.worktree.branch}</div>
          <div class="am-hover-card-meta">{formatRelativeDate(data.worktree.createdAt)}</div>
        </div>
        <Show when={data.navHint}>
          <span class="am-hover-card-keybind">{data.navHint}</span>
        </Show>
      </div>
      <Show when={state() !== "idle"}>
        <div class="am-hover-card-divider" />
        <div class="am-hover-card-label">{t(label(state()))}</div>
        <div class="am-hover-card-note">{t(description(state()))}</div>
      </Show>
      <div class="am-hover-card-divider" />
      <div class="am-hover-card-row">
        <span class="am-hover-card-row-label">{t("agentManager.hoverCard.worktree")}</span>
        <span class="am-hover-card-row-value">{name()}</span>
      </div>
      <Show when={data.worktree.parentBranch}>
        <div class="am-hover-card-divider" />
        <div class="am-hover-card-row">
          <span class="am-hover-card-row-label">{t("agentManager.hoverCard.base")}</span>
          <span class="am-hover-card-row-value">
            {data.worktree.remote ? `${data.worktree.remote}/${data.worktree.parentBranch}` : data.worktree.parentBranch}
          </span>
        </div>
      </Show>
      <div class="am-hover-card-divider" />
      <div class="am-hover-card-row">
        <span class="am-hover-card-row-label">{t("agentManager.hoverCard.sessions")}</span>
        <span class="am-hover-card-row-value">{data.sessions}</span>
      </div>
      <Show when={problem()}>
        <HealthSection
          t={t}
          health={data.health}
          branch={data.worktree.branch}
          sessions={data.sessions}
          onRestore={data.onRestore}
          onRemoveStale={data.onRemoveStale}
          onRemoveKeepSessions={data.onRemoveKeepSessions}
        />
      </Show>
      <Show when={hasStats(data.stats)}>
        <div class="am-hover-card-divider" />
        <Show when={data.stats!.files > 0}>
          <div class="am-hover-card-row">
            <span class="am-hover-card-row-label">{t("agentManager.hoverCard.files")}</span>
            <span class="am-hover-card-row-value">{data.stats!.files}</span>
          </div>
        </Show>
        <Show when={data.stats!.additions > 0 || data.stats!.deletions > 0}>
          <div class="am-hover-card-row">
            <span class="am-hover-card-row-label">{t("agentManager.hoverCard.changes")}</span>
            <span class="am-hover-card-row-value am-hover-card-diff-stats">
              <Show when={data.stats!.additions > 0}>
                <span class="am-stat-additions">+{data.stats!.additions}</span>
              </Show>
              <Show when={data.stats!.deletions > 0}>
                <span class="am-stat-deletions">−{data.stats!.deletions}</span>
              </Show>
            </span>
          </div>
        </Show>
        <Show when={data.stats!.ahead > 0 || data.stats!.behind > 0}>
          <div class="am-hover-card-row">
            <span class="am-hover-card-row-label">{t("agentManager.hoverCard.commits")}</span>
            <span class="am-hover-card-row-value am-hover-card-diff-stats">
              <Show when={data.stats!.ahead > 0}>
                <span class="am-worktree-commits">↑{data.stats!.ahead}</span>
              </Show>
              <Show when={data.stats!.behind > 0}>
                <span class="am-worktree-behind">↓{data.stats!.behind}</span>
              </Show>
            </span>
          </div>
        </Show>
      </Show>
      <Show when={data.pr}>
        {(pr) => (
          <>
            <div class="am-hover-card-divider" />
            <div class="am-hover-card-row">
              <span class="am-hover-card-row-label">PR #{pr().number}</span>
              <span class="am-hover-card-row-value">
                <span class="am-pr-link" onClick={handleOpenPR}>
                  <Icon name="link" size="small" />
                </span>
                {prStateLabel(pr().state)}
              </span>
            </div>
            <Show when={pr().review}>
              <div class="am-hover-card-row">
                <span class="am-hover-card-row-label">Review</span>
                <span class="am-hover-card-row-value">{reviewLabel(pr().review!)}</span>
              </div>
            </Show>
            <div class="am-hover-card-row">
              <span class="am-hover-card-row-label">Checks</span>
              <span class="am-hover-card-row-value">
                {pr().checks.passed}/{pr().checks.total} passed
              </span>
            </div>
          </>
        )}
      </Show>
      <div class="am-hover-card-divider" />
      <div class="am-hover-card-hint">
        <Icon name="edit" size="small" />
        <span>{t("agentManager.worktree.doubleClickRename")}</span>
      </div>
    </div>
  )
}
