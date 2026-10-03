/**
 * Transcript search for MessageList: pattern/matches derivation, CSS Custom
 * Highlight painting, incremental older-history loading, and jump-to-match.
 */

import { createEffect, createMemo, on, onCleanup, type Accessor } from "solid-js"
import type { VirtualizerHandle } from "virtua/solid"
import type { SessionContextValue } from "../../../context/session-types"
import { useTranscriptSearch, type SearchMatch } from "../../../context/transcript-search"
import type { TranscriptRow } from "../../../context/transcript-rows"
import { escapeRegExp } from "../../../utils/escape-regexp"
import { applyTranscriptHighlights, clearTranscriptHighlights } from "../transcript-search-highlight"
import { rowSearchText, type SearchTextRange } from "../transcript-search-text"

interface AutoScroll {
  pause: () => void
}

export function useMessageSearch(opts: {
  session: SessionContextValue
  rows: Accessor<TranscriptRow[]>
  scrollEl: Accessor<HTMLElement | undefined>
  virtualizer: Accessor<VirtualizerHandle | undefined>
  indexes: Accessor<Map<string, number>>
  autoScroll: AutoScroll
}) {
  const { session, rows, scrollEl, virtualizer, indexes, autoScroll } = opts
  const search = useTranscriptSearch()

  function rangeAt(ranges: SearchTextRange[], index: number): SearchTextRange | undefined {
    return ranges.find((r) => index >= r.start && index < r.end)
  }

  function buildPattern(query: string, matchCase: boolean, wholeWord: boolean, regex: boolean): RegExp | undefined {
    if (!query) return undefined
    try {
      let pattern = query
      if (!regex) {
        pattern = escapeRegExp(query)
      }
      if (wholeWord) {
        // Unicode-aware boundary: plain `\b` only treats ASCII letters/
        // digits/underscore as "word" characters, so it silently breaks
        // whole-word matching for Cyrillic, Arabic, CJK, and other non-ASCII
        // text. `\p{L}`/`\p{M}`/`\p{N}` (letters/marks/numbers) require the
        // `u` flag, applied below for every pattern, not just this one.
        pattern = `(?<![\\p{L}\\p{M}\\p{N}_])(?:${pattern})(?![\\p{L}\\p{M}\\p{N}_])`
      }
      return new RegExp(pattern, matchCase ? "gu" : "giu")
    } catch {
      return undefined
    }
  }

  const pattern = createMemo(() => {
    const q = search.query()
    if (!search.active() || !q) return undefined
    return buildPattern(q, search.matchCase(), search.wholeWord(), search.regex())
  })

  // An invalid regex (e.g. an unbalanced group) compiles to `undefined` from
  // buildPattern, which otherwise looks identical to "no matches" — surface
  // it explicitly so the widget can show a real error instead.
  createEffect(() => {
    const q = search.query()
    search.setInvalid(search.active() && !!q && search.regex() && !pattern())
  })

  // Sessions only load the most recent page (session.tsx's MESSAGE_PAGE_LIMIT)
  // up front; matches() only ever sees currently-loaded rows(). Without this,
  // an active search would silently miss everything in older, not-yet-loaded
  // history — undermining the main "find something in a long session" use
  // case, and a partial match count while some history remains unsearched
  // could actively mislead a user into the wrong conclusion. While a query
  // is active, keep requesting older pages until there aren't any more or
  // the search is no longer active; each completed load feeds back into
  // hasOlderMessages()/loadingOlderMessages(), both tracked here, so this
  // effect naturally re-fires and continues the chain without an explicit
  // loop. searchingHistory (surfaced to the widget) stays true for that
  // whole stretch, so "No results"/a final count aren't shown until the
  // entire session has actually been searched.
  //
  // Deliberately uncapped: an earlier revision capped this and offered an
  // opt-in to search further, but a possibly-incomplete count is worse than
  // the cost of loading a very long session's full history. Revisit with a
  // cap (or a lazy/incremental search strategy) in a follow-up if this
  // proves too slow/expensive in practice on very long sessions.
  createEffect(() => {
    const searching = search.active() && !!search.query() && session.hasOlderMessages()
    search.setSearchingHistory(searching)
    if (!searching || session.loadingOlderMessages()) return
    session.loadOlderMessages()
  })

  const matches = createMemo(() => {
    const p = pattern()
    if (!p) return []
    const list = rows()
    const result: SearchMatch[] = []
    for (const row of list) {
      const { text, ranges } = rowSearchText(row)
      p.lastIndex = 0
      let occurrence = 0
      let hit = p.exec(text)
      while (hit) {
        if (hit[0].length === 0) {
          p.lastIndex += 1
          hit = p.exec(text)
          continue
        }
        const range = rangeAt(ranges, hit.index)
        result.push({ key: row.key, occurrence, partId: range?.partId })
        occurrence += 1
        hit = p.exec(text)
      }
    }
    return result
  })

  createEffect(
    on(matches, (m) => {
      search.setCount(m.length)
      if (m.length === 0) {
        search.setIndex(0)
        return
      }
      const idx = search.index()
      if (idx >= m.length) search.setIndex(m.length - 1)
    }),
  )

  createEffect(
    on(
      () => [search.query(), search.matchCase(), search.wholeWord(), search.regex()],
      () => {
        search.setIndex(0)
        // Jump straight to the first match as the user types/toggles an
        // option, instead of leaving them to press Enter/an arrow just to
        // see where the current query actually landed. `requestJump` is a
        // no-op when there are no matches (guarded in the jump effect).
        search.requestJump()
      },
    ),
  )

  // Closing/switching to a different session leaves stale query/matches
  // bound to a transcript that's no longer displayed if left untouched —
  // reset the whole widget whenever the current session changes. `defer:
  // true` skips the initial run so mounting doesn't immediately "reset" a
  // session that was never open in this search widget.
  createEffect(
    on(
      () => session.currentSessionID(),
      () => {
        search.setActive(false)
        search.setQuery("")
        search.setMatchCase(false)
        search.setWholeWord(false)
        search.setRegex(false)
        search.setIndex(0)
        search.setCount(0)
      },
      { defer: true },
    ),
  )

  const activeKey = createMemo(() => {
    const m = matches()
    const idx = search.index()
    return m[idx]?.key
  })

  const activeMatch = createMemo(() => matches()[search.index()])

  // Maps a row's key to the part ids the data model could attribute matches
  // to there. A row with NO entry here has zero data-level matches, so the
  // highlighter must scan nothing in it at all — otherwise unindexed text (a
  // static button label, a sibling part that didn't match) could get
  // highlighted despite never being counted. An entry always exists for
  // every row that has at least one match, and a match in a row with no
  // resolvable part scope (e.g. a user message, whose parts carry no
  // data-part-id marker) falls back to scanning the whole row.
  const matchedPartsByRow = createMemo(() => {
    const map = new Map<string, Set<string>>()
    for (const match of matches()) {
      const set = map.get(match.key) ?? new Set<string>()
      if (match.partId) set.add(match.partId)
      map.set(match.key, set)
    }
    return map
  })

  // Highlights every rendered occurrence of the query (not just matching
  // rows) via the CSS Custom Highlight API, and returns the precise Range of
  // the current occurrence so navigation can judge whether it needs to
  // scroll at all (several occurrences can share one message).
  let highlightFrame: number | undefined
  let highlightFrameInner: number | undefined
  let pendingCenter = false
  const paintHighlights = () => {
    const el = scrollEl()
    if (!el || !search.active()) {
      clearTranscriptHighlights()
      return
    }
    const active = activeMatch()
    const range = applyTranscriptHighlights(
      el,
      pattern(),
      active && { key: active.key, occurrence: active.occurrence },
      matchedPartsByRow(),
    )
    if (!pendingCenter) return
    pendingCenter = false
    if (!range) return
    // Only nudge the scroll position when the match isn't already
    // comfortably placed — re-centering on every single step (even when
    // the match is already visible) reads as constant, distracting jumping
    // when several occurrences share one message.
    const rect = range.getClientRects()[0]
    if (!rect) return
    const box = el.getBoundingClientRect()
    const fullyVisible = rect.top >= box.top && rect.bottom <= box.bottom
    // Comfort band covers the middle 70% of the viewport (15% margin top
    // and bottom) — wide enough that most steps between nearby matches
    // don't scroll at all, while still recentering before a match gets
    // uncomfortably close to the edge.
    const comfortMargin = box.height * 0.35
    const centered = Math.abs(rect.top + rect.height / 2 - (box.top + box.height / 2)) <= comfortMargin
    if (fullyVisible && centered) return
    // Scroll only the transcript, not VS Code's outer webview container.
    el.scrollBy({ top: rect.top + rect.height / 2 - box.top - el.clientTop - el.clientHeight / 2 })
  }

  // Two frames of margin so the virtualizer has settled the DOM for the new
  // scroll position before we scan it for the precise occurrence to center.
  // Both frame ids are tracked so cleanup can cancel whichever leg of the
  // chain hasn't fired yet — cancelling only the outer id left the inner,
  // already-scheduled frame free to fire (and touch reactive state) after
  // the component had already unmounted.
  const scheduleHighlight = () => {
    if (highlightFrame !== undefined) return
    highlightFrame = requestAnimationFrame(() => {
      highlightFrameInner = requestAnimationFrame(() => {
        highlightFrame = undefined
        highlightFrameInner = undefined
        paintHighlights()
      })
    })
  }

  createEffect(
    on(
      () => [search.query(), search.matchCase(), search.wholeWord(), search.regex(), search.active(), activeMatch()],
      scheduleHighlight,
    ),
  )

  createEffect(
    on(
      () => search.jump(),
      () => {
        const m = matches()
        const idx = search.index()
        if (!m.length || idx < 0 || idx >= m.length) return
        const match = m[idx]
        if (!match) return
        autoScroll.pause()
        pendingCenter = true
        const el = scrollEl()
        const mounted = el?.querySelector<HTMLElement>(`[data-row-key="${CSS.escape(match.key)}"]`)
        // Only force the coarse row-level scroll when the row isn't in the
        // DOM at all (virtualized out). If it's already mounted, defer
        // entirely to the precise per-occurrence check in paintHighlights,
        // which only scrolls when the exact match actually needs it.
        if (!mounted) {
          const index = indexes().get(match.key)
          if (index !== undefined) {
            virtualizer()?.scrollToIndex(index, { align: "center" })
          }
        }
        scheduleHighlight()
      },
    ),
  )

  onCleanup(() => {
    if (highlightFrame !== undefined) cancelAnimationFrame(highlightFrame)
    if (highlightFrameInner !== undefined) cancelAnimationFrame(highlightFrameInner)
    clearTranscriptHighlights()
  })

  return { activeKey, activeMatch, scheduleHighlight, search }
}
