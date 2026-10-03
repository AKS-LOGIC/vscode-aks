import type { FileAttachment, SessionSearchItem } from "../../src/types/messages"
import {
  MODEL_RESULT,
  PAST_CHATS_RESULT,
  WORKTREES_RESULT,
  buildSessionAttachments,
  buildWorktreeAttachments,
  rankMentionResults,
  type MentionResult,
  type WorktreeReference,
} from "../../src/hooks/file-mention-utils"

/**
 * The three entries the New Worktree dialog can mention. @file and friends are
 * deliberately absent: the worktree does not exist yet when the dialog runs, so
 * resolving file paths against it would be unsafe.
 */
export const WORKTREE_MENTION_ENTRIES: MentionResult[] = [MODEL_RESULT, PAST_CHATS_RESULT, WORKTREES_RESULT]

/**
 * Rank the dialog's mentions for a query. A bare `@` lists the three entries in
 * order; a query ranks those entries together with any matching past chats, so
 * the best answer comes first whatever kind of reference it is.
 */
export function buildWorktreeMentionResults(query: string, sessions: MentionResult[] = []): MentionResult[] {
  if (!query) return [...WORKTREE_MENTION_ENTRIES]
  return rankMentionResults(query, [...WORKTREE_MENTION_ENTRIES, ...sessions])
}

/**
 * Build the mention attachments for a prompt. Sessions travel as `session:`
 * URLs the backend resolves into transcript context; worktrees travel as
 * metadata-only data URLs. Model references are inline text and never produce
 * an attachment, so they stay out of this list.
 */
export function buildWorktreeMentionFiles(
  text: string,
  sessions: Map<string, SessionSearchItem>,
  worktrees: WorktreeReference[],
): FileAttachment[] {
  return [...buildSessionAttachments(text, sessions), ...buildWorktreeAttachments(text, worktrees)]
}
