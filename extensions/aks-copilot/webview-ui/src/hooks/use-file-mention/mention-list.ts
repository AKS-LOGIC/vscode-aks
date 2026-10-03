import { defaultMentionIndex, mentionSettled, type MentionResult } from "../file-mention-utils"
import { GIT_CHANGES_MENTION } from "../git-changes-context-utils"
import { TERMINAL_MENTION } from "../terminal-context-utils"
import type { Ctx } from "./context"

export function setupMentionList($ctx: Ctx) {
  $ctx.replaceResults = (items: MentionResult[]) => {
    const index = $ctx.mentionIndex()
    const selected = $ctx.mentionResults()[index]
    $ctx.setMentionResults(items)
    // An untouched selection follows the results in: it sat on Browse files
    // only for want of a candidate, so an arriving one should take it.
    if (!$ctx.touched || !selected) {
      $ctx.setMentionIndex(defaultMentionIndex(items, $ctx.mentionQuery() ?? ""))
      return
    }
    const next = items.findIndex((item) => item.type === selected.type && item.value === selected.value)
    $ctx.setMentionIndex(next >= 0 ? next : Math.min(index, Math.max(items.length - 1, 0)))
  }

  /** Move the selection on the user's behalf, pinning it against later results. */
  $ctx.chooseIndex = (index: number) => {
    $ctx.touched = true
    $ctx.setMentionIndex(index)
  }

  /**
   * Apply a prose-close that was held back until the past chats which could
   * still rescue the query were known. Re-ranking first keeps a query that a
   * chat title matches open, so only a query nothing answers is closed.
   */
  $ctx.resolvePending = () => {
    if (!$ctx.pending) return
    const query = $ctx.pending.query
    $ctx.pending = undefined
    if ($ctx.mentionQuery() !== query) return
    const next = $ctx.results(query, $ctx.files($ctx.mentionResults()))
    const chat = next.some((item: MentionResult) => item.type === "session")
    if (!chat && ($ctx.settled(query, next) || next.every((item: MentionResult) => item.type === "file-picker"))) {
      $ctx.dead = { at: $ctx.at, query }
      $ctx.closeMention()
      return
    }
    $ctx.replaceResults(next)
  }

  // Record the mention selected at an "@", bounded so a long session cannot
  // grow the map without limit. Entries whose "@" is edited to a different
  // occurrence simply stop matching, which only costs the synchronous close.
  $ctx.remember = (text: string, offset: number, token: string) => {
    const index = $ctx.atIndex(text, offset)
    $ctx.inserted.delete(index)
    $ctx.inserted.set(index, token)
    while ($ctx.inserted.size > 16) {
      const oldest = $ctx.inserted.keys().next().value
      if (oldest === undefined) return
      $ctx.inserted.delete(oldest)
    }
  }

  /** Drop records whose mention is no longer present in the text. */
  $ctx.pruneInserted = () => {
    const live = $ctx.mentionTokens()
    for (const [index, token] of $ctx.inserted) {
      if (!live.has(token)) $ctx.inserted.delete(index)
    }
  }

  /**
   * Whether a spaced query is prose past a completed mention, judged against
   * the files on offer and, for a query typed after a picked mention, the
   * mention inserted at this "@". Folders are offered with a trailing slash
   * that a hand-typed `@agents ` does not have, so both forms count.
   *
   * This is the synchronous check: it must not read mentions elsewhere in the
   * text, because the results on screen can still belong to the previous query
   * and a new `@src utils` would then close on an earlier `@src` before the
   * search that could extend it has answered. Late results settle through
   * `settled`, which knows the files the query actually answers to.
   */
  $ctx.settledByOffer = (query: string, items: MentionResult[], index: number) => {
    if (!/\s/.test(query)) return false
    const tokens = new Set<string>([TERMINAL_MENTION, GIT_CHANGES_MENTION])
    const picked = $ctx.inserted.get(index)
    if (picked) tokens.add(picked)
    for (const file of $ctx.files(items)) {
      tokens.add(file.path)
      tokens.add(file.path.replace(/\/$/, ""))
    }
    return mentionSettled(query, tokens)
  }

  /**
   * Whether a spaced query is prose past a completed mention, judged against
   * every mention present in the text and the files a finished search returned.
   * Used once results are known, so a query that a longer offered path still
   * extends stays open.
   */
  $ctx.settled = (query: string, items: MentionResult[]) => {
    if (!/\s/.test(query)) return false
    const tokens = new Set<string>([...$ctx.mentionTokens(), TERMINAL_MENTION, GIT_CHANGES_MENTION])
    for (const file of $ctx.files(items)) {
      tokens.add(file.path)
      tokens.add(file.path.replace(/\/$/, ""))
    }
    return mentionSettled(query, tokens)
  }

  $ctx.closeMention = () => {
    if ($ctx.fileSearchTimer) clearTimeout($ctx.fileSearchTimer)
    $ctx.fileSearchRevision++
    $ctx.fileSearchRequest = undefined
    $ctx.setMentionQuery(null)
    $ctx.setMentionResults([])
    $ctx.setSessionPicker(false)
    $ctx.setWorktreePicker(false)
    $ctx.setModelPicker(false)
  }
}
