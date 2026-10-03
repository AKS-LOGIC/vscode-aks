import type { SessionSearchItem } from "../../types/messages"
import { convertToMentionPath } from "../../utils/path-mentions"
import {
  AT_PATTERN,
  modelReferenceToken,
  sessionMentionText,
  sessionMentionToken,
  type MentionResult,
  type PromptMentionDrop,
  type WorktreeReference,
} from "../file-mention-utils"
import { TERMINAL_MENTION } from "../terminal-context-utils"
import type { Ctx } from "./context"

export function setupInsert($ctx: Ctx) {
  // Replace a textarea range through execCommand so the change lands on the
  // browser's native undo stack. Restore focus first: pickers and drags can
  // leave the textarea unfocused, which makes execCommand silently no-op.
  $ctx.replaceRange = (textarea: HTMLTextAreaElement, start: number, end: number, value: string) => {
    textarea.focus()
    $ctx.suppress = true
    try {
      textarea.setSelectionRange(start, end)
      document.execCommand("insertText", false, value)
    } finally {
      $ctx.suppress = false
    }
  }

  $ctx.selectMention = (
    result: MentionResult,
    textarea: HTMLTextAreaElement,
    _setText: (text: string) => void,
    onSelect?: () => void,
  ) => {
    const val = textarea.value
    const cursor = textarea.selectionStart ?? val.length
    const before = val.substring(0, cursor)
    const after = val.substring(cursor)

    if (result.type === "file-picker") {
      const match = before.match(AT_PATTERN)!
      const prefix = /^\s/.test(match[0]) ? 1 : 0
      const atPos = match.index! + prefix
      $ctx.filePickerCounter++
      const requestId = `file-picker-${$ctx.filePickerCounter}`
      $ctx.pickerState = { requestId, textarea, atStart: atPos, atEnd: cursor, setText: _setText, onSelect }
      $ctx.closeMention()
      $ctx.vscode.postMessage({ type: "requestFilePicker", requestId })
      return
    }

    if (result.type === "worktrees") {
      $ctx.references()
      $ctx.setWorktreePicker(true)
      return
    }

    if (result.type === "past-chats") {
      // Switch the dropdown into the AM-style session search; the actual
      // insertion happens when a session is picked there.
      $ctx.openSessionPicker()
      return
    }

    if (result.type === "model") {
      // Switch the dropdown into the model picker; the actual insertion
      // happens when a model is picked there.
      const match = before.match(AT_PATTERN)!
      const prefix = /^\s/.test(match[0]) ? 1 : 0
      const atPos = match.index! + prefix
      $ctx.modelPickerState = { textarea, atStart: atPos, atEnd: cursor }
      $ctx.closeMention()
      $ctx.setModelPicker(true)
      return
    }

    // Past chats resolve their token again here: inline results are built from
    // a shared candidate list, so two chats with the same title would otherwise
    // insert the same token and overwrite each other in knownSessions.
    const token = result.type === "session" ? sessionMentionToken(result.session, $ctx.knownSessions) : result.value

    // Add to knownPaths BEFORE execCommand so syncMentionedPaths (triggered
    // by the input event) can discover the new path.
    if (result.type === "file" || result.type === "folder" || result.type === "opened-file") $ctx.knownPaths.add(token)
    if (result.type === "session") $ctx.knownSessions.set(token, result.session)

    // Replace the @query with the selected @path via execCommand so the
    // change lands on the browser's native undo stack. AT_PATTERN is
    // guaranteed to match here — the dropdown only opens when it matched.
    const match = before.match(AT_PATTERN)!
    const prefix = /^\s/.test(match[0]) ? 1 : 0
    const atPos = match.index! + prefix
    const suffix = /^\s/.test(after) ? "" : " "
    $ctx.remember(textarea.value, atPos, token)
    $ctx.replaceRange(textarea, atPos, cursor, `@${token}${suffix}`)

    textarea.focus()

    if (result.type === "file" || result.type === "folder" || result.type === "opened-file")
      $ctx.setMentionedPaths((prev: Set<string>) => new Set([...prev, token]))
    if (result.type === "session")
      $ctx.setMentionedSessions((prev: Map<string, SessionSearchItem>) => new Map(prev).set(token, result.session))
    $ctx.closeMention()
    onSelect?.()
  }

  $ctx.selectWorktree = (
    worktree: WorktreeReference,
    textarea: HTMLTextAreaElement,
    setText: (text: string) => void,
    onSelect?: () => void,
  ) => {
    if (worktree.disabled) return
    $ctx.knownWorktrees.set(worktree.path, worktree)
    $ctx.selectMention({ type: "file", value: worktree.path }, textarea, setText, onSelect)
  }

  $ctx.selectSession = (
    session: SessionSearchItem,
    textarea: HTMLTextAreaElement,
    setText: (text: string) => void,
    onSelect?: () => void,
  ) =>
    $ctx.selectMention(
      { type: "session", value: sessionMentionToken(session, $ctx.knownSessions), session },
      textarea,
      setText,
      onSelect,
    )

  $ctx.selectModelReference = (providerID: string, modelID: string, onSelect?: () => void) => {
    const state = $ctx.modelPickerState
    $ctx.modelPickerState = null
    $ctx.setModelPicker(false)
    if (!state) return
    const textarea = state.textarea
    if (!textarea.isConnected) return
    const token = modelReferenceToken(providerID, modelID)
    const after = textarea.value.substring(state.atEnd)
    const suffix = /^\s/.test(after) ? "" : " "
    // Add to knownModels BEFORE execCommand so syncMentionedPaths (triggered by
    // the input event) can discover the new reference. Model tokens stay out of
    // knownPaths so they are never turned into file attachments.
    $ctx.knownModels.add(token)
    $ctx.remember(textarea.value, state.atStart, token)
    // Restore focus before execCommand: the picker's search field owns focus,
    // which makes execCommand silently no-op.
    textarea.focus()
    $ctx.suppress = true
    try {
      textarea.setSelectionRange(state.atStart, state.atEnd)
      document.execCommand("insertText", false, `@${token}${suffix}`)
    } finally {
      $ctx.suppress = false
    }
    $ctx.setMentionedModels((prev: Set<string>) => new Set([...prev, token]))
    onSelect?.()
  }

  $ctx.insertToken = (
    token: string,
    textarea: HTMLTextAreaElement,
    setText: (text: string) => void,
    onSelect?: () => void,
  ): boolean => {
    const val = textarea.value
    const start = textarea.selectionStart ?? val.length
    const end = textarea.selectionEnd ?? start
    const before = val.substring(0, start)
    const after = val.substring(end)
    const prefix = before.length > 0 && !/\s$/.test(before) ? " " : ""
    // Always leave a trailing space so the user can keep typing after a drop.
    const suffix = /^\s/.test(after) ? "" : " "
    $ctx.remember(val, start + prefix.length, token)
    $ctx.replaceRange(textarea, start, end, `${prefix}@${token}${suffix}`)
    // The browser fires an input event for execCommand, but tests and some edge
    // paths do not, so sync from the textarea to register the mention.
    $ctx.syncMentionedPaths(textarea.value)
    setText(textarea.value)
    $ctx.closeMention()
    onSelect?.()
    // execCommand can silently no-op when the editor is not editable. Report the
    // drop as unhandled when the text did not change so callers do not treat a
    // failed insert as a consumed drag.
    return textarea.value !== val
  }

  $ctx.insertDrop = (
    drop: PromptMentionDrop,
    textarea: HTMLTextAreaElement,
    setText: (text: string) => void,
    cwd: string,
    onSelect?: () => void,
  ): boolean => {
    if (drop.kind === "worktree") {
      if (drop.worktree.disabled) return false
      // Register before execCommand so the input sync finds the path and it is
      // not turned into a plain file attachment.
      $ctx.knownWorktrees.set(drop.worktree.path, drop.worktree)
      $ctx.knownPaths.add(drop.worktree.path)
      return $ctx.insertToken(drop.worktree.path, textarea, setText, onSelect)
    }
    if (drop.kind === "session") {
      const normalized = { ...drop.session, title: sessionMentionText(drop.session.title) }
      const token = sessionMentionToken(normalized, $ctx.knownSessions)
      // Register before execCommand so the input sync finds the token.
      $ctx.knownSessions.set(token, normalized)
      return $ctx.insertToken(token, textarea, setText, onSelect)
    }
    if (drop.kind === "terminal") return $ctx.insertToken(TERMINAL_MENTION, textarea, setText, onSelect)
    const resolved = convertToMentionPath(drop.path, cwd)
    if (cwd) $ctx.workspaceDir = cwd
    // Register before execCommand so the input sync finds the path.
    $ctx.knownPaths.add(resolved)
    return $ctx.insertToken(resolved, textarea, setText, onSelect)
  }
}
