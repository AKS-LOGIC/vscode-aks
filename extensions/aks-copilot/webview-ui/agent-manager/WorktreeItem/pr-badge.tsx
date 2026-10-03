/** @jsxImportSource solid-js */
import { Match, Show, Switch } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { Icon } from "@aks-copilot/ui/icon"
import { Tooltip } from "@aks-copilot/ui/tooltip"
import { useLanguage } from "../../src/context/language"
import type { PRStatus } from "../../src/types/messages"

/** True while an open PR's checks are still running — drives the pulsing amber badge. */
export function prChecksRunning(pr: PRStatus): boolean {
  return pr.state === "open" && pr.checks.status === "pending"
}

export type PRBadgeIndicator = "failure" | "changes" | "approved" | "none"

/**
 * Terminal CI/review status shown as an icon overlaid on the PR badge, independent
 * of the badge's state-based accent color. Running checks are not represented here —
 * they are shown by the pulsing amber background instead. Terminal PRs (merged/closed)
 * show no indicator since their checks are no longer actionable.
 */
export function prBadgeIndicator(pr: PRStatus): PRBadgeIndicator {
  if (pr.state === "merged" || pr.state === "closed") return "none"
  if (pr.checks.status === "failure") return "failure"
  if (pr.review === "changes_requested") return "changes"
  if (pr.review === "approved") return "approved"
  return "none"
}

export function prStateLabel(state: PRStatus["state"]): string {
  if (state === "draft") return "Draft"
  if (state === "merged") return "Merged"
  if (state === "closed") return "Closed"
  return "Open"
}

export function reviewLabel(review: string): string {
  if (review === "approved") return "Approved"
  if (review === "changes_requested") return "Changes Requested"
  return "Pending"
}

/**
 * Accent color for a PR badge, derived from the PR's lifecycle state
 * (open/draft/merged/closed). The one exception is an open PR with checks still
 * running, which uses amber and pulses its background (see prChecksRunning) — a
 * transient, unambiguous signal since no lifecycle state uses amber. Terminal CI
 * and review results are conveyed by a separate status icon (see prBadgeIndicator)
 * so a failing check is not mistaken for a closed PR.
 */
export function PRBadge(props: {
  pr: PRStatus
  onOpen?: () => void
  onOpenComments?: () => void
  onHideHover?: () => void
  onActionHover: (value: boolean) => void
}) {
  const { t } = useLanguage()
  const indicator = () => prBadgeIndicator(props.pr)
  const count = () => props.pr.unresolvedThreads ?? props.pr.comments?.unresolved ?? 0
  const tooltip = () =>
    t(count() === 1 ? "agentManager.pr.comment.unresolvedThread" : "agentManager.pr.comment.unresolvedThreads", {
      count: count(),
    })
  const handleOpenPR = (e: MouseEvent) => {
    e.stopPropagation()
    e.preventDefault()
    props.onOpen?.()
  }
  return (
    <span
      class="am-pr-badge"
      classList={{
        "am-pr-accent-draft": props.pr.state === "draft",
        "am-pr-accent-merged": props.pr.state === "merged",
        "am-pr-accent-closed": props.pr.state === "closed",
        "am-pr-accent-pending": props.pr.state === "open" && props.pr.checks.status === "pending",
        "am-pr-accent-open": props.pr.state === "open" && props.pr.checks.status !== "pending",
        "am-pr-badge-pending": prChecksRunning(props.pr),
      }}
      onClick={handleOpenPR}
    >
      <Icon name="pull-request" size="small" />
      <span class="am-pr-badge-number">#{props.pr.number}</span>
      <Switch>
        <Match when={indicator() === "failure"}>
          <Icon name="circle-x-outline" size="small" class="am-pr-badge-status" data-status="failure" />
        </Match>
        <Match when={indicator() === "changes"}>
          <Icon name="warning" size="small" class="am-pr-badge-status" data-status="changes" />
        </Match>
        <Match when={indicator() === "approved"}>
          <Icon name="circle-check" size="small" class="am-pr-badge-status" data-status="approved" />
        </Match>
      </Switch>
      <Show when={count() > 0}>
        <Tooltip value={tooltip()} placement="top">
          <Button
            class="am-pr-badge-comments"
            variant="ghost"
            size="small"
            aria-label={tooltip()}
            onMouseEnter={() => props.onActionHover(true)}
            onMouseLeave={() => props.onActionHover(false)}
            onClick={(e: MouseEvent) => {
              e.stopPropagation()
              e.preventDefault()
              props.onHideHover?.()
              props.onOpenComments?.()
            }}
          >
            <Icon name="speech-bubble" size="small" />
            <span>{count()}</span>
          </Button>
        </Tooltip>
      </Show>
    </span>
  )
}
