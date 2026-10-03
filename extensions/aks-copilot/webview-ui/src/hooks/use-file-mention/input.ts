import {
  AT_PATTERN,
  defaultMentionIndex,
  filePickerNamed,
  filterMentionResults,
  findMentionRange,
  getMentionRemovalRange,
  isCursorAtMentionEnd,
  mentionNamed,
} from "../file-mention-utils"
import type { Ctx } from "./context"

export function setupInput($ctx: Ctx) {
  $ctx.onInput = (val: string, cursor: number) => {
    $ctx.syncScope()
    $ctx.syncMentionedPaths(val)
    if ($ctx.suppress) return
    $ctx.pruneInserted()
    $ctx.closeSessionPicker()
    $ctx.setWorktreePicker(false)
    $ctx.setModelPicker(false)
    const before = val.substring(0, cursor)
    const match = before.match(AT_PATTERN)
    if (!match) {
      $ctx.closeMention()
      return
    }
    const query = match[1] ?? ""
    $ctx.at = (match.index ?? 0) + (/^\s/.test(match[0]) ? 1 : 0)
    if ($ctx.dead && $ctx.dead.at === $ctx.at && query.startsWith($ctx.dead.query)) {
      $ctx.closeMention()
      return
    }
    // The query already covers a mention at this "@" plus more text, so the
    // rest is prose being written after it, not a longer filename. Only what is
    // already on offer can decide this synchronously; anything else waits for
    // the search, so a new query is not closed by an earlier mention in the text.
    if ($ctx.settledByOffer(query, $ctx.mentionResults(), $ctx.atIndex(before, $ctx.at))) {
      $ctx.dead = { at: $ctx.at, query }
      $ctx.closeMention()
      return
    }
    $ctx.dead = undefined
    $ctx.touched = false
    $ctx.setMentionQuery(query)
    const items = $ctx.readCache($ctx.workspaceDir)
    if (!query) {
      const empty = $ctx.results("", items)
      $ctx.setMentionResults(empty)
      $ctx.setMentionIndex(defaultMentionIndex(empty, ""))
      $ctx.requestFileSearch("")
      return
    }
    // Only a typed query can match a chat title, so the list is fetched on the
    // first character rather than on every bare "@".
    $ctx.loadSessions()
    $ctx.setMentionResults((prev: any) => {
      const base = prev.length ? prev : $ctx.results("", items)
      return $ctx.results(query, $ctx.files(filterMentionResults(query, base)))
    })
    $ctx.setMentionIndex(defaultMentionIndex($ctx.mentionResults(), query))
    $ctx.requestFileSearch(query)
  }

  $ctx.onKeyDown = (
    e: KeyboardEvent,
    textarea: HTMLTextAreaElement | undefined,
    setText: (text: string) => void,
    onSelect?: () => void,
  ): boolean => {
    if (!$ctx.showMention()) return false
    if (e.isComposing) return false

    if (e.key === "ArrowDown") {
      e.preventDefault()
      $ctx.touched = true
      $ctx.setMentionIndex((i: number) => Math.min(i + 1, Math.max($ctx.mentionResults().length - 1, 0)))
      return true
    }
    if (e.key === "ArrowUp") {
      e.preventDefault()
      $ctx.touched = true
      $ctx.setMentionIndex((i: number) => Math.max(i - 1, 0))
      return true
    }
    if (e.key === "Enter" || e.key === "Tab") {
      const result = $ctx.mentionResults()[$ctx.mentionIndex()]
      if (!result) return false
      // Browse files always stays on offer, so a spaced query that found
      // nothing else leaves it highlighted with nothing behind it. Sending the
      // message wins there, unless the query actually names the entry.
      const query = $ctx.mentionQuery() ?? ""
      if (result.type === "file-picker" && /\s/.test(query) && !filePickerNamed(query)) return false
      // A spaced query the highlighted result only loosely fits is prose the
      // close has not caught up with, so Enter sends the message rather than
      // trading the draft for a fuzzy hit. Choosing the result by hand still wins.
      if (/\s/.test(query) && !$ctx.touched && !mentionNamed(query, result)) return false
      e.preventDefault()
      if (textarea) $ctx.selectMention(result, textarea, setText, onSelect)
      return true
    }
    if (e.key === "Escape") {
      e.preventDefault()
      e.stopPropagation()
      // Dismissing the query dismisses everything typed onward from it too, so
      // the dropdown does not return on the very next keystroke.
      $ctx.dead = { at: $ctx.at, query: $ctx.mentionQuery() ?? "" }
      $ctx.closeMention()
      return true
    }

    return false
  }

  $ctx.handleBackspace = (
    e: KeyboardEvent,
    textarea: HTMLTextAreaElement | undefined,
    _setText: (text: string) => void,
    _adjust?: () => void,
  ): boolean => {
    if (e.key !== "Backspace" || e.isComposing || !textarea) return false

    const val = textarea.value
    const cursor = textarea.selectionStart ?? 0
    if (textarea.selectionStart !== textarea.selectionEnd) return false

    const charBefore = val[cursor - 1]
    if (charBefore !== " " && charBefore !== "\n") return false
    if (!isCursorAtMentionEnd(val, cursor - 1, $ctx.mentionTokens())) return false

    // Cursor is on the space right after a mention — remove the entire
    // mention + trailing space in one step via execCommand so the change
    // lands on the browser's native undo stack.
    const range = getMentionRemovalRange(val, cursor - 1, $ctx.mentionTokens())
    if (!range) return false

    e.preventDefault()
    $ctx.suppress = true
    try {
      textarea.setSelectionRange(range.start, range.end)
      document.execCommand("insertText", false, "")
    } finally {
      $ctx.suppress = false
    }
    return true
  }

  $ctx.resolvePendingArrowSnap = (textarea: HTMLTextAreaElement) => {
    const pending = $ctx.pendingArrowSnap
    if (!pending) return

    clearTimeout(pending.timer)
    $ctx.pendingArrowSnap = undefined

    if (textarea.value !== pending.prevValue) return
    const start = textarea.selectionStart ?? 0
    const end = textarea.selectionEnd ?? 0
    if (start !== end) return

    if (start === pending.prevPosition) return

    const range = findMentionRange(pending.prevValue, start, $ctx.mentionTokens())
    if (!range) return

    const pos = start > pending.prevPosition ? range.end : range.start
    if (pos === start) return

    textarea.setSelectionRange(pos, pos)
  }

  $ctx.handleArrowKey = (e: KeyboardEvent, textarea: HTMLTextAreaElement | undefined): boolean => {
    if (!textarea) return false
    $ctx.resolvePendingArrowSnap(textarea)

    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return false
    // Don't interfere with selection (Shift) or word/line navigation (Ctrl/Cmd/Alt)
    if (e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return false
    // Only when there's no active selection
    if (textarea.selectionStart !== textarea.selectionEnd) return false

    const prevPosition = textarea.selectionStart ?? 0
    const prevValue = textarea.value

    // Let the textarea perform its native bidi-aware caret move,
    // then read the updated selection and snap only if it landed inside a mention.
    const timer = setTimeout(() => {
      $ctx.resolvePendingArrowSnap(textarea)
    }, 0)
    $ctx.pendingArrowSnap = { timer, prevValue, prevPosition }
    return false
  }

  $ctx.snapSelection = (textarea: HTMLTextAreaElement): void => {
    if ($ctx.snapping) return
    const start = textarea.selectionStart
    const end = textarea.selectionEnd
    const dir = textarea.selectionDirection
    if (start === end) {
      $ctx.last = undefined
      return // cursor, not a selection
    }

    const val = textarea.value
    const paths = $ctx.mentionTokens()
    let snapped = start
    let snappedEnd = end

    const startRange = findMentionRange(val, start, paths)
    if (startRange) {
      const shrink = dir === "backward" && $ctx.last?.start === startRange.start && $ctx.last.end === end
      snapped = shrink ? startRange.end : startRange.start
    }

    const endRange = findMentionRange(val, end, paths)
    if (endRange) {
      const shrink = dir === "forward" && $ctx.last?.start === start && $ctx.last.end === endRange.end
      snappedEnd = shrink ? endRange.start : endRange.end
    }

    if (snapped !== start || snappedEnd !== end) {
      $ctx.snapping = true
      textarea.setSelectionRange(snapped, snappedEnd, dir)
      $ctx.snapping = false
    }
    $ctx.last = { start: snapped, end: snappedEnd }
  }
}
