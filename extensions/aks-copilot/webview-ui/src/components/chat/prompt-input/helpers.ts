import {
  beginPendingSend,
  clearPendingDraftDiscarded,
  finishPendingSend,
  isPendingDraftDiscarded,
} from "../../../utils/draft-store"
import type { ReviewCommentEntry } from "../../../types/messages"

export function mergeReviewComments(
  current: ReviewCommentEntry[],
  incoming: ReviewCommentEntry[],
): ReviewCommentEntry[] {
  if (incoming.length === 0) return current
  const map = new Map(current.map((item) => [item.id, item]))
  for (const item of incoming) {
    map.set(item.id, item)
  }
  return [...map.values()]
}

export function finishPending(id: string | undefined): boolean {
  if (!id) return false
  finishPendingSend(id)
  if (!isPendingDraftDiscarded(id)) return false
  clearPendingDraftDiscarded(id)
  return true
}

export function beginPending(id: string | undefined) {
  if (id) beginPendingSend(id)
}

export function readTerminalContext(read: (() => string | undefined) | undefined): string | undefined {
  return read?.()
}
