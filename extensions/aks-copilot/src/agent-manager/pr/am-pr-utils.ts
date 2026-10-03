import { createHash } from "node:crypto"
import { serialize } from "../../util/serialize"
import type {
  CheckStatus,
  PRCheck,
  PRComment,
  PRCommentReply,
  PRConversationComment,
  PRMergeability,
  PRMergeMethod,
  PRMergeState,
  PRReaction,
  PRReviewer,
  PRStatus,
  ReviewDecision,
  ReviewerState,
} from "../types"
import { isConversationComment } from "../../../webview-ui/agent-manager/pr/pr-types"
import { isPRReactionContent } from "./PRActions"
import type {
  PRResult,
  GhAuthor,
  GhComment,
  GhReactionGroup,
  GhThread,
  GhReviewRequest,
  GhReview,
  GhConversationComment,
  GhReviewWithBody,
} from "./am-pr-types"
import { checks, summarize, checkStatus, formatCheckDuration, REVIEWER_STATE } from "./am-pr-checks"
import { parseReactions, location, parseReply, parseReplies, parseThread, parseComments, parseReviewers, bot, commentItem, reviewItem } from "./am-pr-comments"
import { parsePRResult, oids, parseMerge, mergeability, mergeState, mergeMethod, reviewValue } from "./am-pr-parse"
export { parsePRResult, oids, parseMerge, mergeability, mergeState, mergeMethod, reviewValue } from "./am-pr-parse"
export { parseReactions, location, parseReply, parseReplies, parseThread, parseComments, parseReviewers, bot, commentItem, reviewItem } from "./am-pr-comments"
export { checks, summarize, checkStatus, formatCheckDuration, REVIEWER_STATE } from "./am-pr-checks"

/**
 * Short, user-facing reason from a failed `gh` invocation. The raw message
 * repeats the whole command line, which is useless inside a comment card.
 */
export function ghErrorReason(message: string): string {
  const lines = message
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("Command failed"))
  const last = [...lines].reverse().find((line) => !line.startsWith("query") && !line.startsWith("mutation"))
  return (last ?? message.trim()).replace(/^gh:\s*/, "").slice(0, 200)
}

/**
 * Carry review threads across a status that has none. Only the selected worktree
 * fetches comments, and that fetch can fail, so a plain replace would collapse
 * the open comment list in the panel while the user is reading it.
 */
export function mergePRStatus(prev: PRStatus | undefined, next: PRStatus): PRStatus {
  if (!prev || prev.number !== next.number || prev.url !== next.url) return next
  const current = prev.baseRefOid === next.baseRefOid && prev.headRefOid === next.headRefOid ? prev : undefined
  return {
    ...next,
    viewerDidAuthor: next.viewerDidAuthor ?? prev.viewerDidAuthor,
    id: next.id ?? prev.id,
    comments: next.comments ?? current?.comments,
    unresolvedThreads: next.unresolvedThreads ?? next.comments?.unresolved ?? current?.unresolvedThreads,
    conversation: next.conversation ?? prev.conversation,
    conversationHasEarlier: next.conversationHasEarlier ?? prev.conversationHasEarlier,
  }
}

export function signature(pr: PRStatus): string {
  return serialize([
    pr.viewerDidAuthor,
    pr.id,
    pr.url,
    pr.number,
    pr.baseRefOid ?? null,
    pr.headRefOid ?? null,
    pr.title,
    pr.state,
    pr.review,
    [
      pr.checks.status,
      pr.checks.passed,
      pr.checks.total,
      pr.checks.checks.map((check) => [check.name, check.status, check.url ?? "", check.duration ?? ""]),
    ],
    pr.reviewers.map((r) => [r.login, r.state, r.avatar ?? ""]),
    pr.body ?? "",
    [
      pr.comments?.total ?? null,
      pr.comments?.unresolved ?? null,
      pr.unresolvedThreads ?? null,
      commentsSig(pr.comments?.comments),
    ],
    pr.conversation?.map((item) =>
      isConversationComment(item)
        ? [
            item.id,
            item.author,
            item.body,
            item.state ?? "",
            item.isBot ? 1 : 0,
            item.reactions?.map((reaction) => [reaction.content, reaction.count, reaction.viewerHasReacted]) ?? [],
            item.kind,
            item.canEdit,
            item.canDelete,
          ]
        : [
            item.kind,
            item.id,
            item.createdAt ?? null,
            item.kind === "commit" ? item.sha : item.event,
            item.kind === "event" ? (item.detail ?? "") : "",
          ],
    ) ?? [],
  ])
}

/**
 * Whether a merged or closed PR belongs to this checkout. gh's finder (and the
 * batched lookup that mirrors it) returns the newest merged or closed PR of a
 * branch name, so a branch recreated with the name of an old PR branch
 * inherits that PR. Keep the PR when its head is reachable from HEAD and the
 * merge into the base is not: a recreated branch contains neither, and a branch
 * created from the base after the merge contains both.
 *
 * `merge-base --is-ancestor` is reflexive, so a worktree sitting on the PR head
 * is covered without reading HEAD. A commit that git cannot resolve is absent
 * from the local object store, so it cannot be in HEAD's history either.
 */
export async function related(pr: PRResult, git: (args: string[]) => Promise<string>): Promise<boolean> {
  if (pr.state === "open" || pr.state === "draft" || !pr.headRefOid) return true
  const contains = (oid: string) =>
    git(["merge-base", "--is-ancestor", oid, "HEAD"]).then(
      () => true,
      () => false,
    )
  if (!(await contains(pr.headRefOid))) return false
  return pr.mergeCommit === undefined || !(await contains(pr.mergeCommit))
}

export function retainPRStatus(
  prev: PRStatus | undefined,
  prevBranch: string | undefined,
  branch: string | undefined,
  next: PRStatus | null,
): boolean {
  return !next && prev !== undefined && branch !== undefined && branch === prevBranch
}

/**
 * Signature of the comment threads, for poll deduplication. Thread and
 * unresolved counts alone hide edits and new replies, which the panel renders.
 */
export function commentsSig(comments?: PRComment[]): string {
  if (!comments?.length) return ""
  return createHash("sha256")
    .update(JSON.stringify(comments ?? []))
    .digest("hex")
}
