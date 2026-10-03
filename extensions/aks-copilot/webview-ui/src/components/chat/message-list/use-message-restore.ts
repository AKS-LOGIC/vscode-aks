/**
 * Scroller ownership for MessageList: scroll element/virtualizer signals,
 * measurement + scroll-position caching, older-history paging, layout
 * fingerprinting, and session-switch restore. Kept separate from the view.
 */

import { createEffect, createMemo, createSignal, on, onCleanup, type Accessor, type Setter } from "solid-js"
import type { VirtualizerHandle } from "virtua/solid"
import type { SessionContextValue } from "../../../context/session-types"
import type { TranscriptPartition } from "../../../context/transcript-rows"
import {
  getMeasurement,
  getScroll,
  layoutFingerprint,
  resolveAnchor,
  setMeasurement,
  setScroll,
} from "../transcript-cache"

interface AutoScroll {
  contentRef: (el: HTMLElement) => void
  scrollRef: (el: HTMLElement | undefined) => void
  handleScroll: () => void
  forceScrollToBottom: () => void
  pause: () => void
  resume: () => void
  userScrolled: Accessor<boolean>
}

export function useMessageRestore(opts: {
  session: SessionContextValue
  autoScroll: AutoScroll
  keys: Accessor<string[]>
  fingerprint: Accessor<string>
  introduction: Accessor<boolean | undefined>
  turns: () => unknown[]
  partition: Accessor<TranscriptPartition>
  scrollEl: Accessor<HTMLElement | undefined>
  setScrollEl: Setter<HTMLElement | undefined>
  virtualizer: Accessor<VirtualizerHandle | undefined>
  setVirtualizer: Setter<VirtualizerHandle | undefined>
}) {
  const { session, autoScroll, keys, fingerprint, scrollEl, setScrollEl, virtualizer, setVirtualizer } = opts

  const [layout, setLayout] = createSignal("")
  // Transcript height, kept reactive so the prompt rail re-caps on resize.
  const [height, setHeight] = createSignal(0)

  const measurement = createMemo(() => {
    const id = session.currentSessionID()
    const token = layout()
    if (!id || !token || session.loading() || keys().length === 0) return undefined
    return getMeasurement(id, fingerprint(), token)
  })

  let active = { id: session.currentSessionID(), keys: keys(), fingerprint: fingerprint() }
  createEffect(() => {
    const id = session.currentSessionID()
    const current = keys()
    const value = fingerprint()
    if (!id || session.loading() || active.id !== id) return
    active = { id, keys: current, fingerprint: value }
  })

  const save = (id: string | undefined, handle?: VirtualizerHandle, saved = active) => {
    const el = scrollEl()
    if (!id || !el || saved.id !== id) return
    const token = layout()
    if (handle && token && saved.keys.length > 0) {
      setMeasurement(id, saved.fingerprint, token, handle.cache)
    }
    if (!autoScroll.userScrolled()) {
      setScroll(id, { type: "bottom" })
      return
    }
    if (!handle || saved.keys.length === 0) return
    const index = handle.findItemIndex(handle.scrollOffset)
    const key = saved.keys[index]
    if (!key) return
    setScroll(id, { type: "anchor", key, offset: handle.scrollOffset - handle.getItemOffset(index) })
  }

  const maybeLoadOlder = () => {
    const el = scrollEl()
    if (!el || el.scrollTop > 600) return
    session.loadOlderMessages()
  }

  // A synthetic scroll only exists to let virtua re-read the offset after a
  // remount. It must not page history for the session that just became active.
  let syncing = false
  const handleScroll = () => {
    autoScroll.handleScroll()
    if (!syncing) maybeLoadOlder()
  }

  let resize: ResizeObserver | undefined
  const refreshLayout = () => {
    const el = scrollEl()
    if (!el) return
    const style = getComputedStyle(el)
    setHeight(el.clientHeight)
    setLayout(
      layoutFingerprint({
        width: Math.round(el.clientWidth),
        ratio: window.devicePixelRatio,
        font: style.fontFamily,
        size: style.fontSize,
        line: style.lineHeight,
      }),
    )
  }
  const setScrollRef = (el: HTMLElement | undefined) => {
    resize?.disconnect()
    setScrollEl(el)
    if (!el) return
    refreshLayout()
    resize = new ResizeObserver(refreshLayout)
    resize.observe(el)
  }
  window.addEventListener("resize", refreshLayout)
  document.fonts?.addEventListener("loadingdone", refreshLayout)
  onCleanup(() => {
    resize?.disconnect()
    window.removeEventListener("resize", refreshLayout)
    document.fonts?.removeEventListener("loadingdone", refreshLayout)
  })

  createEffect(() => {
    const el = scrollEl()
    autoScroll.scrollRef(opts.introduction() ? undefined : el)
    if (opts.introduction() && el) el.scrollTop = 0
  })

  const [pendingRestore, setPendingRestore] = createSignal<string>()

  createEffect(
    on(session.currentSessionID, (id, prev) => {
      save(prev)
      active = { id, keys: [], fingerprint: "" }
      setPendingRestore(id)
    }),
  )

  // Clicking Show on the session that is already selected leaves
  // currentSessionID untouched, so the effect above never re-arms. Arm the same
  // restore pass from the request itself; it resolves to a scroll-to-bottom.
  createEffect(
    on(session.scrollBottomID, (id) => {
      if (id && id === session.currentSessionID()) setPendingRestore(id)
    }),
  )

  createEffect(() => {
    const id = pendingRestore()
    if (!id || session.loading()) return
    opts.turns()
    requestAnimationFrame(() => {
      if (pendingRestore() !== id) return
      const el = scrollEl()
      if (!el) return
      if (session.consumeScrollBottom(id)) {
        autoScroll.forceScrollToBottom()
        setPendingRestore(undefined)
        return
      }
      const state = getScroll(id)
      const anchor = resolveAnchor(state, keys())
      const handle = virtualizer()
      if (state?.type === "anchor" && anchor && handle) {
        handle.scrollToIndex(anchor.index, { offset: anchor.offset })
        autoScroll.pause()
        maybeLoadOlder()
      } else {
        autoScroll.forceScrollToBottom()
      }
      setPendingRestore(undefined)
    })
  })

  onCleanup(() => save(session.currentSessionID()))

  // Virtua keeps measured sizes by index, not by key. Give each session its
  // own instance so rows never inherit another session's sizes, which left
  // blank gaps above the last message until the user scrolled.
  const instance = () => (scrollEl() && opts.partition().virtual.length > 0 ? session.currentSessionID() : undefined)

  return {
    setScrollRef,
    layout,
    height,
    measurement,
    save,
    maybeLoadOlder,
    handleScroll,
    setSyncing: (value: boolean) => (syncing = value),
    instance,
  }
}
