import type { PRResult, GhReviewRequest, GhReview } from "./am-pr-types"
import { checks } from "./am-pr-checks"
import { parseReviewers } from "./am-pr-comments"
import type { PRMergeability, PRMergeMethod, PRMergeState, ReviewDecision } from "../types"



export function parsePRResult(json: string): PRResult | null {
  const data = JSON.parse(json)
  if (!data.number) return null
  const state = data.isDraft ? "draft" : (data.state?.toLowerCase() ?? "open")
  const review = reviewValue(data.reviewDecision)
  const merge = parseMerge(data)
  const result: PRResult = {
    id: data.id,
    number: data.number,
    ...oids(data),
    title: data.title ?? "",
    body: data.body ?? "",
    ...(typeof data.author?.login === "string" ? { author: data.author.login } : {}),
    ...(typeof data.createdAt === "string" ? { createdAt: data.createdAt } : {}),
    url: data.url ?? "",
    state,
    review,
    ...(merge ? { merge } : {}),
    additions: data.additions ?? 0,
    deletions: data.deletions ?? 0,
    files: data.changedFiles ?? 0,
  }
  if (Array.isArray(data.statusCheckRollup)) result.checks = checks(data.statusCheckRollup)
  if (Array.isArray(data.reviewRequests) && Array.isArray(data.reviews)) {
    result.reviewers = parseReviewers(data.reviewRequests as GhReviewRequest[], data.reviews as GhReview[])
  }
  return result
}

/** The commit SHAs `gh pr view --json` exposes, when present. */
export function oids(data: Record<string, unknown>): Pick<PRResult, "baseRefOid" | "headRefOid" | "mergeCommit"> {
  const merge = (data.mergeCommit as { oid?: unknown } | null | undefined)?.oid
  return {
    ...(typeof data.baseRefOid === "string" ? { baseRefOid: data.baseRefOid } : {}),
    ...(typeof data.headRefOid === "string" ? { headRefOid: data.headRefOid } : {}),
    ...(typeof merge === "string" ? { mergeCommit: merge } : {}),
  }
}

export function parseMerge(data: Record<string, unknown>): PRResult["merge"] {
  const mergeable = mergeability(data.mergeable)
  const state = mergeState(data.mergeStateStatus)
  const auto = mergeMethod((data.autoMergeRequest as Record<string, unknown> | undefined)?.mergeMethod)
  if (!mergeable && !state && auto === undefined) return undefined
  return {
    mergeable: mergeable ?? "unknown",
    state: state ?? "unknown",
    auto: auto ?? null,
  }
}

export function mergeability(value: unknown): PRMergeability | undefined {
  if (value === "MERGEABLE") return "mergeable"
  if (value === "CONFLICTING") return "conflicting"
  if (value === "UNKNOWN") return "unknown"
  return undefined
}

export function mergeState(value: unknown): PRMergeState | undefined {
  if (typeof value !== "string") return undefined
  const values: Record<string, PRMergeState> = {
    CLEAN: "clean",
    BEHIND: "behind",
    BLOCKED: "blocked",
    DIRTY: "dirty",
    UNSTABLE: "unstable",
    DRAFT: "draft",
    HAS_HOOKS: "has_hooks",
    UNKNOWN: "unknown",
  }
  return values[value]
}

export function mergeMethod(value: unknown): PRMergeMethod | undefined {
  if (value === "MERGE") return "merge"
  if (value === "SQUASH") return "squash"
  if (value === "REBASE") return "rebase"
  return undefined
}

export function reviewValue(value: unknown): ReviewDecision | null {
  if (value === "APPROVED") return "approved"
  if (value === "CHANGES_REQUESTED") return "changes_requested"
  if (value === "REVIEW_REQUIRED") return "pending"
  return null
}