import { createMemo, type Accessor } from "solid-js"
import type { PRStatus } from "../../../src/types/messages"

interface Meta {
  projectId?: () => string | undefined
  worktreeId: () => string
  pr: () => PRStatus
}

interface Retained<T> {
  project?: string
  worktree: string
  number: number
  url: string
  value: T
  hasEarlier?: boolean
}

function samePr(prev: Retained<unknown> | undefined, props: Meta): boolean {
  return (
    !!prev &&
    prev.project === props.projectId?.() &&
    prev.worktree === props.worktreeId() &&
    prev.number === props.pr().number &&
    prev.url === props.pr().url
  )
}

/**
 * Retain the last comment list for this PR across polls that arrive without
 * comments, so a transient fetch failure never discards the expanded card or
 * the scroll position.
 */
export function retainedComments(
  props: Meta,
): Accessor<Retained<NonNullable<PRStatus["comments"]>> | undefined> {
  return createMemo<Retained<NonNullable<PRStatus["comments"]>> | undefined>((prev) => {
    const next = props.pr().comments
    if (next)
      return {
        project: props.projectId?.(),
        worktree: props.worktreeId(),
        number: props.pr().number,
        url: props.pr().url,
        value: next,
      }
    if (samePr(prev, props)) return prev
    return undefined
  })
}

/** Same retention rule for the conversation timeline. */
export function retainedConversation(
  props: Meta,
): Accessor<Retained<NonNullable<PRStatus["conversation"]>> | undefined> {
  return createMemo<Retained<NonNullable<PRStatus["conversation"]>> | undefined>((prev) => {
    const next = props.pr().conversation
    if (next)
      return {
        project: props.projectId?.(),
        worktree: props.worktreeId(),
        number: props.pr().number,
        url: props.pr().url,
        value: next,
        hasEarlier: props.pr().conversationHasEarlier,
      }
    if (samePr(prev, props)) return prev
    return undefined
  })
}

export function createdTime(pr: () => PRStatus): Accessor<number | undefined> {
  return createMemo(() => {
    const value = pr().createdAt
    if (!value) return undefined
    const time = Date.parse(value)
    return Number.isFinite(time) ? time : undefined
  })
}
