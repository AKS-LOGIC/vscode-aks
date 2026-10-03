import type { WorktreeGitStats, PRStatus, RunStatus } from "../../src/types/messages"
import type { Translate, WorktreeHealth } from "./types"

export const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent)
export const MAX_SHORTCUT = 9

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
export function healthLabel(t: Translate, health: WorktreeHealth): string {
  return t(`agentManager.worktree.health.${health}`)
}

/** One sentence explaining the state and what can be done about it. */
export function healthNote(t: Translate, health: WorktreeHealth, branch: string): string {
  return t(`agentManager.worktree.health.${health}Note`, { branch })
}

export const hasStats = (s: WorktreeGitStats | undefined): s is WorktreeGitStats =>
  !!s && (s.files > 0 || s.additions > 0 || s.deletions > 0 || s.ahead > 0 || s.behind > 0)

/**
 * Accent color for a PR badge, derived from the PR's lifecycle state
 * (open/draft/merged/closed). The one exception is an open PR with checks still
 * running, which uses amber and pulses its background (see prChecksRunning) — a
 * transient, unambiguous signal since no lifecycle state uses amber. Terminal CI
 * and review results are conveyed by a separate status icon (see prBadgeIndicator)
 * so a failing check is not mistaken for a closed PR.
 */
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

export function runAccent(status: RunStatus | undefined): "running" | "stopping" | "success" | "error" | undefined {
  if (status?.state === "running") return "running"
  if (status?.state === "stopping") return "stopping"
  if (status?.exitCode === undefined && !status?.error) return undefined
  if (status.exitCode === 0 && !status.error) return "success"
  return "error"
}
