/**
 * Sticky thread/conversation memos for the PR panel.
 *
 * A poll replaces the whole status, so a refresh can arrive without comments
 * (the selected worktree's fetch can fail). Dropping the section would discard
 * the expanded card and the scroll position, so the last list for the same PR
 * stays until a different PR replaces it.
 */
import { createMemo } from "solid-js"
import type { PRStatus } from "../../../src/types/messages"

interface Source {
  projectId?: string
  worktreeId: string
  pr: PRStatus
}

type Identity = { project?: string; worktree: string; number: number; url: string }

/** Same PR context, so the previous list is still meaningful. */
function samePR(prev: Identity | undefined, props: Source): boolean {
  return (
    !!prev &&
    prev.project === props.projectId &&
    prev.worktree === props.worktreeId &&
    prev.number === props.pr.number &&
    prev.url === props.pr.url
  )
}

export function createStickyComments(props: Source) {
  return createMemo<
    | {
        project?: string
        worktree: string
        number: number
        url: string
        value: NonNullable<PRStatus["comments"]>
      }
    | undefined
  >((prev) => {
    const next = props.pr.comments
    if (next)
      return {
        project: props.projectId,
        worktree: props.worktreeId,
        number: props.pr.number,
        url: props.pr.url,
        value: next,
      }
    return prev && samePR(prev, props) ? prev : undefined
  })
}

export function createStickyConversation(props: Source) {
  return createMemo<
    | {
        project?: string
        worktree: string
        number: number
        url: string
        value: NonNullable<PRStatus["conversation"]>
        hasEarlier?: boolean
      }
    | undefined
  >((prev) => {
    const next = props.pr.conversation
    if (next)
      return {
        project: props.projectId,
        worktree: props.worktreeId,
        number: props.pr.number,
        url: props.pr.url,
        value: next,
        hasEarlier: props.pr.conversationHasEarlier,
      }
    return prev && samePR(prev, props) ? prev : undefined
  })
}
