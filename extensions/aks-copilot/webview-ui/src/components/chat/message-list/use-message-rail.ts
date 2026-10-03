/**
 * Prompt-rail derivation for MessageList: tick entries, the active turn, the
 * seek-to-first paging state machine, and the task-timeline highlight signal.
 */

import { createEffect, createMemo, createSignal, onCleanup } from "solid-js"
import type { VirtualizerHandle } from "virtua/solid"
import type { SessionContextValue } from "../../../context/session-types"
import type { TranscriptPartition, TranscriptRow } from "../../../context/transcript-rows"
import { onTimelineHighlight, type TimelineHighlight } from "../../../utils/timeline/highlight"
import { historyAction, promptItems, railEntries } from "../prompt-rail"

export function useMessageRail(opts: {
  session: SessionContextValue
  rows: () => TranscriptRow[]
  partition: () => TranscriptPartition
  virtualizer: () => VirtualizerHandle | undefined
  scrollEl: () => HTMLElement | undefined
  height: () => number
  jump: (key: string) => void
}) {
  const { session, rows, partition, virtualizer, scrollEl, height, jump } = opts

  // Prompt rail: one tick per user prompt, positioned to the left of the
  // readable lane, opening a card of prompt/answer previews on hover.
  const items = createMemo(() => promptItems(rows()))
  // Until the transcript is measured there is no height to cap against, and
  // rendering every prompt would spill ticks past the rail on long sessions.
  const entries = createMemo(() => railEntries(items(), height(), session.hasOlderMessages()))
  const [activeTurn, setActiveTurn] = createSignal<string>()
  const railActiveKey = createMemo(() => items().find((item) => item.turn === activeTurn())?.key)

  const [seek, setSeek] = createSignal<{ sid: string; count: number }>()
  let paging = false

  const first = () => {
    const item = items()[0]
    if (!session.hasOlderMessages()) {
      if (item) jump(item.key)
      return
    }
    const sid = session.currentSessionID()
    if (!sid || session.loadingOlderMessages()) return
    setSeek({ sid, count: session.messages().length })
    if (!session.loadOlderMessages()) setSeek(undefined)
  }

  // Loading the first prompt is deliberate and progressive: each completed
  // prepend advances the existing page cursor, while hover/open remains free
  // of network and full-history work. Stop if a request makes no progress so
  // backend failures cannot turn into a retry loop.
  createEffect(() => {
    const loading = session.loadingOlderMessages()
    const target = seek()
    if (!target) {
      paging = loading
      return
    }
    if (target.sid !== session.currentSessionID()) {
      paging = false
      setSeek(undefined)
      return
    }
    if (loading) {
      paging = true
      return
    }
    if (!paging) return
    paging = false
    const count = session.messages().length
    const action = historyAction(target.count, count, session.hasOlderMessages())
    if (action === "stop") {
      const item = items()[0]
      setSeek(undefined)
      if (item) jump(item.key)
      return
    }
    if (action === "load") {
      setSeek({ sid: target.sid, count })
      if (!session.loadOlderMessages()) setSeek(undefined)
      return
    }
    const item = items()[0]
    setSeek(undefined)
    if (item) jump(item.key)
  })

  const trackActive = () => {
    const list = items()
    if (list.length === 0) return setActiveTurn(undefined)
    const handle = virtualizer()
    const offset = handle?.scrollOffset
    if (handle && offset !== undefined && offset > 1) {
      const row = partition().virtual[handle.findItemIndex(offset)]
      if (row) return setActiveTurn(row.turn)
    }
    const el = scrollEl()
    if (handle && el && el.scrollHeight > el.clientHeight + 1) {
      const row = partition().virtual[0]
      if (row) return setActiveTurn(row.turn)
    }
    setActiveTurn(list.at(-1)?.turn)
  }
  let activeFrame: number | undefined
  const scheduleActive = () => {
    if (activeFrame !== undefined) return
    activeFrame = requestAnimationFrame(() => {
      activeFrame = undefined
      trackActive()
    })
  }
  onCleanup(() => {
    if (activeFrame !== undefined) cancelAnimationFrame(activeFrame)
  })
  // Re-derive the active turn whenever the transcript changes so the rail
  // reflects a newly started turn even before any scrolling happens.
  createEffect(() => {
    items()
    partition()
    scheduleActive()
  })

  // Highlights the part behind the currently hovered/focused timeline bar
  // (dispatched by TaskTimeline) so the two stay visually correlated.
  const [highlight, setHighlight] = createSignal<TimelineHighlight>()
  onCleanup(onTimelineHighlight(setHighlight))

  return { items, entries, activeTurn, railActiveKey, first, scheduleActive, seeking: () => Boolean(seek()), highlight }
}
