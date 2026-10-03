/**
 * Transcript jump-to-row for MessageList: virtualizer/direct-row scrolling and
 * the task-timeline "scrollToMessage" event bridge.
 */

import { createEffect, createSignal, onCleanup, type Accessor } from "solid-js"
import type { VirtualizerHandle } from "virtua/solid"
import type { SessionContextValue } from "../../../context/session-types"
import type { TranscriptRow } from "../../../context/transcript-rows"

interface AutoScroll {
  pause: () => void
}

export function useMessageJump(opts: {
  session: SessionContextValue
  rows: Accessor<TranscriptRow[]>
  virtualizer: Accessor<VirtualizerHandle | undefined>
  indexes: Accessor<Map<string, number>>
  scrollEl: Accessor<HTMLElement | undefined>
  autoScroll: AutoScroll
}) {
  const { session, rows, virtualizer, indexes, scrollEl, autoScroll } = opts
  const [pending, setPending] = createSignal<{ sid: string; key: string }>()

  // Scrolls the transcript to a row by key. Virtualized rows jump through
  // the virtualizer; direct/live/queued rows are mounted, so they use
  // the transcript scroller. Pauses auto-follow first so the jump isn't snapped back.
  const jump = (key: string) => {
    autoScroll.pause()
    const index = indexes().get(key)
    if (index !== undefined) {
      const handle = virtualizer()
      if (handle) {
        setPending(undefined)
        handle.scrollToIndex(index, { align: "start" })
        return
      }
      const sid = session.currentSessionID()
      if (sid) setPending({ sid, key })
      return
    }
    const el = scrollEl()
    const target = el?.querySelector<HTMLElement>(`[data-row-key="${CSS.escape(key)}"]`)
    if (el && target) {
      setPending(undefined)
      el.scrollBy({ top: target.getBoundingClientRect().top - el.getBoundingClientRect().top - el.clientTop })
      return
    }
    const sid = session.currentSessionID()
    if (sid) setPending({ sid, key })
  }

  // Keep unresolved targets by stable row key. Virtual rows resolve once
  // Virtua installs its handle; direct/live rows resolve once Solid mounts
  // their DOM node.
  createEffect(() => {
    const target = pending()
    if (!target) return
    if (target.sid !== session.currentSessionID()) {
      setPending(undefined)
      return
    }
    const index = indexes().get(target.key)
    const handle = virtualizer()
    if (index !== undefined && handle) {
      setPending(undefined)
      autoScroll.pause()
      handle.scrollToIndex(index, { align: "start" })
      return
    }
    const el = scrollEl()
    const row = el?.querySelector<HTMLElement>(`[data-row-key="${CSS.escape(target.key)}"]`)
    if (!el || !row) return
    setPending(undefined)
    autoScroll.pause()
    el.scrollBy({ top: row.getBoundingClientRect().top - el.getBoundingClientRect().top - el.clientTop })
  })

  // Clicking a bar in the task timeline scrolls the transcript to that message.
  // Jumps land instantly (no smooth animation): while pinned at the bottom, a
  // smooth scroll's initial frames sit within createAutoScroll's near-bottom
  // threshold, which resumes auto-follow mid-animation and snaps back down.
  const onScrollToMessage = (e: Event) => {
    const detail = (e as CustomEvent<{ id: string; partId?: string }>).detail
    if (!detail?.id) return
    const matches = rows().filter((r) => r.type === "assistant" && r.message.id === detail.id)
    // Long messages split into multiple rows (chunks); land on the chunk that
    // actually contains the clicked part, not just the message's first chunk.
    const row = matches.find((r) => r.type === "assistant" && r.parts.some((p) => p.id === detail.partId)) ?? matches[0]
    if (!row) return
    jump(row.key)
  }
  window.addEventListener("scrollToMessage", onScrollToMessage)
  onCleanup(() => window.removeEventListener("scrollToMessage", onScrollToMessage))

  return { jump }
}
