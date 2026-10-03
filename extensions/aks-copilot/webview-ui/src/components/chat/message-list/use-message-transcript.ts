/**
 * Transcript partitioning for MessageList: holds the direct (non-virtualized)
 * turn, splits rows into virtual/direct/queued buckets, and keeps the stable
 * key/index/fingerprint lookups Virtua needs.
 */

import { createEffect, createMemo, createSignal, on, type Accessor } from "solid-js"
import type { VirtualizerHandle } from "virtua/solid"
import type { SessionContextValue } from "../../../context/session-types"
import { retainTurn, partitionRows, type TranscriptHold, type TranscriptRow } from "../../../context/transcript-rows"
import { rowFingerprint } from "../transcript-cache"

type AutoScroll = { userScrolled: Accessor<boolean>; scrollToBottom: () => void }

export function useMessageTranscript(opts: {
  session: SessionContextValue
  autoScroll: AutoScroll
  rows: Accessor<TranscriptRow[]>
  activeUserID: Accessor<string | undefined>
  virtualizer: Accessor<VirtualizerHandle | undefined>
}) {
  const { session, autoScroll, rows, activeUserID } = opts

  const [held, setHeld] = createSignal<TranscriptHold>()
  createEffect(() => {
    const id = activeUserID()
    const sid = session.currentSessionID()
    const paused = autoScroll.userScrolled()
    setHeld((prev) => retainTurn(prev, sid, id, paused))
  })
  const direct = createMemo(() => {
    const item = held()
    const ids = new Set<string>()
    if (item && item.sid === session.currentSessionID()) ids.add(item.turn)
    const active = activeUserID()
    if (active) ids.add(active)
    return ids
  })
  // Virtua continues to own completed history and stable live chunks, but not
  // the growing assistant suffix whose measurements would produce visible jumps.
  const partition = createMemo(() => partitionRows(rows(), direct()))
  const tail = createMemo(() => partition().direct.map((row) => row.key))
  const lookup = createMemo(() => new Map(rows().map((row) => [row.key, row])))
  const keys = createMemo(() => partition().virtual.map((row) => row.key))
  // Virtua keys its items by identity. Row objects are rebuilt whenever turn
  // meta changes (live flag at completion, copy anchor), which would remount
  // every row of the turn at the 260px estimate and bounce the transcript.
  // Feed it the stable keys and resolve the row reactively, like the tail.
  const indexes = createMemo(() => new Map(keys().map((key, index) => [key, index])))
  const fingerprint = createMemo(() => rowFingerprint(keys()))

  // A row handed from the direct tail to Virtua (each new step of the same
  // turn moves the previous assistant message) mounts at the 260px estimate
  // until Virtua's ResizeObserver measures it. The auto-scroll pins to that
  // shorter layout, the correction lands in the same ResizeObserver pass, and
  // the follow-up pin is deferred to the next frame, so one frame paints with
  // the transcript sitting below the bottom. Measure the handed rows in the
  // same task and re-pin before anything is painted.
  createEffect(
    on(
      () => ({ sid: session.currentSessionID(), keys: keys() }),
      (now, prev) => {
        if (!prev || prev.sid !== now.sid) return
        if (now.keys.length <= prev.keys.length || now.keys.at(-1) === prev.keys.at(-1)) return
        queueMicrotask(() => {
          const handle = opts.virtualizer()
          if (!handle) return
          handle.measure()
          autoScroll.scrollToBottom()
        })
      },
    ),
  )

  return { held, direct, partition, tail, lookup, keys, indexes, fingerprint }
}
