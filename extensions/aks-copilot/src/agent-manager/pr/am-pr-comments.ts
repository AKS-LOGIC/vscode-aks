import type { GhAuthor, GhComment, GhReactionGroup, GhThread, GhReviewRequest, GhReview, GhConversationComment, GhReviewWithBody } from "./am-pr-types"
import type { PRComment, PRCommentReply, PRConversationComment, PRReaction, PRReviewer } from "../types"
import { isPRReactionContent } from "./PRActions"
import { REVIEWER_STATE } from "./am-pr-checks"



export function parseReactions(groups?: GhReactionGroup[]): PRReaction[] {
  return (groups ?? []).flatMap((group) => {
    const content = group.content
    const count = group.reactors?.totalCount ?? group.users?.totalCount
    if (
      !content ||
      !isPRReactionContent(content) ||
      typeof count !== "number" ||
      !Number.isSafeInteger(count) ||
      count < 1
    ) {
      return []
    }
    return [{ content, count, viewerHasReacted: group.viewerHasReacted === true }]
  })
}

export function location(
  thread: GhThread,
  first: GhComment,
): Pick<PRComment, "file" | "side" | "line" | "originalLine" | "startLine"> {
  const originalLine = thread.originalLine ?? first.originalLine ?? undefined
  const line = thread.line ?? first.line ?? originalLine
  const side = thread.diffSide === "LEFT" ? "deletions" : thread.diffSide === "RIGHT" ? "additions" : undefined
  const startLine = side && thread.startDiffSide === thread.diffSide ? (thread.startLine ?? undefined) : undefined
  return {
    file: thread.path ?? first.path,
    ...(side ? { side } : {}),
    ...(line === undefined ? {} : { line }),
    ...(originalLine === undefined ? {} : { originalLine }),
    ...(startLine === undefined ? {} : { startLine }),
  }
}

export function parseReply(node: GhComment): PRCommentReply {
  const reactions = parseReactions(node.reactionGroups)
  return {
    id: node.id,
    canEdit: node.viewerDidAuthor === true && node.viewerCanUpdate === true,
    canDelete: node.viewerDidAuthor === true && node.viewerCanDelete === true,
    author: node.author?.login ?? "unknown",
    body: node.body ?? "",
    ...(node.author?.avatarUrl ? { avatar: node.author.avatarUrl } : {}),
    ...(node.createdAt ? { createdAt: new Date(node.createdAt).getTime() } : {}),
    ...(node.url ? { url: node.url } : {}),
    ...(reactions.length > 0 ? { reactions } : {}),
  }
}

export function parseReplies(nodes: GhComment[]): PRComment["replies"] {
  const list = nodes.slice(1).map(parseReply)
  return list.length > 0 ? list : undefined
}

export function parseThread(thread: GhThread): PRComment | undefined {
  // Keep the root and include recent replies beyond the first page.
  const original = thread.comments?.nodes ?? []
  const ids = new Set(original.map((node) => node.id))
  const nodes = [...original, ...(thread.latest?.nodes ?? []).filter((node) => !ids.has(node.id))]
  const first = nodes.at(0)
  if (!first) return undefined
  const current = thread.line === undefined ? first.line : thread.line
  const reactions = parseReactions(first.reactionGroups)
  return {
    id: first.id,
    canEdit: first.viewerDidAuthor === true && first.viewerCanUpdate === true,
    canDelete: first.viewerDidAuthor === true && first.viewerCanDelete === true,
    threadId: thread.id ?? first.id,
    author: first.author?.login ?? "unknown",
    avatar: first.author?.avatarUrl,
    body: first.body ?? "",
    ...location(thread, first),
    url: first.url,
    resolved: thread.isResolved ?? false,
    outdated: thread.isOutdated ?? false,
    createdAt: first.createdAt ? new Date(first.createdAt).getTime() : undefined,
    diffHunk: first.diffHunk,
    ...(typeof current === "number" ? {} : { unmapped: true, previewUnavailable: true }),
    replies: parseReplies(nodes),
    ...(reactions.length > 0 ? { reactions } : {}),
  }
}

export function parseComments(threads: GhThread[]): PRComment[] {
  const items: PRComment[] = []
  for (const thread of threads) {
    const item = parseThread(thread)
    if (item) items.push(item)
  }
  return items
}

export function parseReviewers(requests: GhReviewRequest[], reviews: GhReview[]): PRReviewer[] {
  const map = new Map<string, PRReviewer>()
  for (const node of requests) {
    const user = node.requestedReviewer ?? node
    if (!user?.login) continue
    map.set(user.login, { login: user.login, avatar: user.avatarUrl, state: "pending" })
  }
  for (const node of reviews) {
    const login = node.author?.login
    const state = REVIEWER_STATE[node.state ?? ""]
    if (!login || !state) continue
    if (!map.has(login) || state !== "commented") {
      map.set(login, { login, avatar: node.author?.avatarUrl, state })
    }
  }
  return [...map.values()]
}

export function bot(author?: GhAuthor & { __typename?: string }): boolean {
  if (!author?.login) return false
  return author.__typename === "Bot" || author.login.endsWith("[bot]") || author.login === "aks-copilot-bot"
}

export function commentItem(node: GhConversationComment): PRConversationComment | null {
  if (!node.id || !node.body?.trim()) return null
  const reactions = parseReactions(node.reactionGroups)
  return {
    id: node.id,
    kind: "issue",
    canEdit: node.viewerDidAuthor === true && node.viewerCanUpdate === true,
    canDelete: node.viewerDidAuthor === true && node.viewerCanDelete === true,
    author: node.author?.login ?? "unknown",
    avatar: node.author?.avatarUrl,
    body: node.body,
    createdAt: node.createdAt ? new Date(node.createdAt).getTime() : undefined,
    url: node.url,
    isBot: bot(node.author) || undefined,
    ...(reactions.length > 0 ? { reactions } : {}),
  }
}

export function reviewItem(node: GhReviewWithBody): PRConversationComment | null {
  // A review without text is still an event: an approval or a change request
  // has to show in the conversation even when the reviewer wrote nothing.
  if (!node.id) return null
  const state = REVIEWER_STATE[node.state ?? ""]
  if (!node.body?.trim() && !state) return null
  const reactions = parseReactions(node.reactionGroups)
  return {
    id: node.id,
    kind: "review",
    canEdit: false,
    canDelete: false,
    author: node.author?.login ?? "unknown",
    avatar: node.author?.avatarUrl,
    body: node.body ?? "",
    createdAt: node.submittedAt ? new Date(node.submittedAt).getTime() : undefined,
    url: node.url,
    state,
    isBot: bot(node.author) || undefined,
    ...(reactions.length > 0 ? { reactions } : {}),
  }
}