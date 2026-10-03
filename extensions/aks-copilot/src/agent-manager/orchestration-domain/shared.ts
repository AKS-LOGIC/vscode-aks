import * as fs from "fs"
import { sameDirectory } from "../../aks-copilot-provider-utils"
import type { ManagedSession, Worktree, WorktreeStateManager } from "../WorktreeStateManager"
import type { WorktreeStats } from "../GitStatsPoller"
import type { FilterState, SessionSummary, GitSummary, PullRequestSummary } from "./types"
import type { PRStatus } from "../types"



export async function canonical(value: string): Promise<string> {
  return fs.promises.realpath(value).catch(() => value)
}

export async function sameManagedDirectory(a: string, b: string): Promise<boolean> {
  const [left, right] = await Promise.all([canonical(a), canonical(b)])
  return sameDirectory(left, right)
}

export function missing(error: unknown): boolean {
  if (!error || typeof error !== "object") return false
  const value = error as Record<string, unknown>
  if (value.name === "NotFoundError" || value._tag === "NotFound" || value.status === 404) return true
  if (!value.data || typeof value.data !== "object") return false
  const data = value.data as Record<string, unknown>
  return data.name === "NotFoundError" || data._tag === "NotFound"
}

export function directory(root: string, state: WorktreeStateManager, session: ManagedSession): string | undefined {
  if (!session.worktreeId) return root
  return state.getWorktree(session.worktreeId)?.path
}

export function git(stats: Pick<WorktreeStats, "additions" | "deletions" | "ahead" | "behind">): GitSummary {
  return {
    additions: stats.additions,
    deletions: stats.deletions,
    ahead: stats.ahead,
    behind: stats.behind,
  }
}

export function pr(status: PRStatus): PullRequestSummary {
  return {
    number: status.number,
    state: status.state,
    checks: status.checks.status,
    ...(status.review ? { review: status.review } : {}),
    ...(status.comments ? { unresolvedComments: status.comments.unresolved } : {}),
  }
}

export function ordered<T extends { id: string }>(items: T[], order: string[] | undefined): T[] {
  const index = new Map((order ?? []).map((id, idx) => [id, idx]))
  return [...items].sort(
    (a, b) => (index.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (index.get(b.id) ?? Number.MAX_SAFE_INTEGER),
  )
}

export function matches(summary: SessionSummary, states: Set<FilterState> | undefined): boolean {
  if (!states?.size) return true
  if (states.has(summary.activity)) return true
  return states.has("waiting") && !!summary.attention?.length
}

export function lifecycle(worktree: Worktree): PullRequestSummary["state"] {
  if (worktree.prState === "draft" || worktree.prState === "merged" || worktree.prState === "closed") {
    return worktree.prState
  }
  return "open"
}

export function pullRequest(worktree: Worktree, status: PRStatus | undefined): PullRequestSummary | undefined {
  if (status) return pr(status)
  if (!worktree.prNumber) return undefined
  return { number: worktree.prNumber, state: lifecycle(worktree), checks: "none" }
}

export function truncate(value: string, max: number): string {
  return value.length <= max ? value : `${value.slice(0, max - 1)}…`
}