import type { FileAttachment, SessionSearchItem } from "../../types/messages"
import {
  buildFileAttachments,
  buildSessionAttachments,
  buildWorktreeAttachments,
  sessionMentionText,
  syncMentionedPaths as _syncMentionedPaths,
  syncMentionedSessions as _syncMentionedSessions,
} from "../file-mention-utils"
import type { Ctx } from "./context"

export function setupMentions($ctx: Ctx) {
  $ctx.syncMentionedPaths = (text: string) => {
    if (!text) {
      $ctx.setMentionedPaths((prev: Set<string>) => (prev.size ? new Set<string>() : prev))
      $ctx.setMentionedSessions((prev: Map<string, SessionSearchItem>) =>
        prev.size ? new Map<string, SessionSearchItem>() : prev,
      )
      $ctx.setMentionedModels((prev: Set<string>) => (prev.size ? new Set<string>() : prev))
      return
    }
    $ctx.references()
    $ctx.reclassifyModels()
    $ctx.setMentionedPaths(() => _syncMentionedPaths($ctx.knownPaths, text))
    $ctx.setMentionedSessions(() => _syncMentionedSessions($ctx.knownSessions, text))
    $ctx.setMentionedModels(() => _syncMentionedPaths($ctx.knownModels, text))
  }

  // A restored draft can be seeded before the model catalog has loaded, so the
  // seed-time split between files and models is not final. Re-run it against the
  // live catalog so a model reference that was momentarily treated as a file
  // moves to the model set instead of becoming a bogus attachment.
  $ctx.reclassifyModels = () => {
    if (!$ctx.knownPaths.size) return
    const keys = $ctx.modelKeys?.()
    if (!keys?.size) return
    for (const key of $ctx.knownPaths) {
      if (!keys.has(key)) continue
      $ctx.knownPaths.delete(key)
      $ctx.knownModels.add(key)
    }
  }

  $ctx.addPaths = (paths: string[], cwd: string) => {
    if (cwd) $ctx.workspaceDir = cwd
    for (const p of paths) $ctx.knownPaths.add(p)
    $ctx.setMentionedPaths((prev: Set<string>) => {
      const next = new Set(prev)
      for (const p of paths) next.add(p)
      return next
    })
  }

  // Mention tokens that count as atomic units for cursor movement, deletion
  // and selection snapping: file paths, past-chat title tokens and model
  // references.
  $ctx.mentionTokens = () =>
    new Set([...$ctx.mentionedPaths(), ...$ctx.mentionedSessions().keys(), ...$ctx.mentionedModels()])

  $ctx.parseFileAttachments = (text: string): FileAttachment[] => {
    if (!text) return []
    const worktrees = $ctx.references()
    $ctx.reclassifyModels()
    const keys = $ctx.modelKeys?.()
    const paths = new Set(
      [..._syncMentionedPaths($ctx.knownPaths, text)].filter(
        (path: string) => !$ctx.knownWorktrees.has(path) && !keys?.has(path),
      ),
    )
    return [
      ...buildFileAttachments(text, paths, $ctx.workspaceDir),
      ...buildSessionAttachments(text, $ctx.mentionedSessions()),
      ...buildWorktreeAttachments(text, worktrees),
    ]
  }

  $ctx.seedFromText = (text: string) => {
    // The optional drive-letter prefix is scoped to a single letter directly after
    // @ (e.g. "C:") so a colon elsewhere in the match (as in "@https://example.com")
    // doesn't get mistaken for a Windows path.
    const re = /@((?:[A-Za-z]:)?(?:[\w./-]+\.[\w]+|[\w.-]+\/[\w./-]+))/g
    let m: RegExpExecArray | null
    while ((m = re.exec(text))) {
      const token = m[1]!
      // A known model reference is inline text, not a path, so it must not be
      // seeded into knownPaths where it would become a file attachment.
      if ($ctx.modelKeys?.().has(token)) $ctx.knownModels.add(token)
      else $ctx.knownPaths.add(token)
    }
    $ctx.syncMentionedPaths(text)
  }

  // Seed known paths from a set of already-confirmed exact paths (e.g. the
  // file attachments of a message being restored after a revert), then prune
  // mentionedPaths against the current text. Unlike seedFromText, this does
  // not re-derive candidate paths from the text via regex: that regex cannot
  // distinguish a complete mention from a truncated prefix when the real
  // path contains a space (e.g. it would discover only "dir/my" from
  // "@dir/my report.txt", which then passes syncMentionedPaths' boundary
  // check too, since a real space genuinely follows "my" in the full name).
  $ctx.seedFromParts = (paths: string[], text: string) => {
    for (const p of paths) $ctx.knownPaths.add(p)
    $ctx.syncMentionedPaths(text)
  }

  $ctx.seedSessions = (sessions: SessionSearchItem[], text: string) => {
    for (const session of sessions) {
      const token = sessionMentionText(session.title)
      if (token) $ctx.knownSessions.set(token, { ...session, title: token })
    }
    $ctx.syncMentionedPaths(text)
  }

  $ctx.insertFilePickerResult = (path: string, requestId: string) => {
    const state = $ctx.pickerState
    if (!state || state.requestId !== requestId) return
    if (!path) {
      $ctx.pickerState = null
      return
    }
    const norm = path.replaceAll("\\", "/")
    $ctx.pickerState = null
    const textarea = state.textarea
    if (!textarea.isConnected) return
    const after = textarea.value.substring(state.atEnd)
    const suffix = /^\s/.test(after) ? "" : " "
    // Insert as a styled @mention so it renders like any other file reference and
    // is clickable to preview (openFile is a plain editor action on the user's own
    // disk, unrelated to the AI permission system). The actual security boundary
    // lives in buildFileAttachments: paths outside the workspace are never turned
    // into an auto-read FileAttachment, regardless of how they were mentioned, so
    // a prior "deny" decision can't be bypassed by picking/attaching this way. If
    // the model wants the file's contents it must call the Read tool, which
    // enforces the normal external-directory permission checks.
    // Restore focus before execCommand: after the native dialog closes the textarea
    // is no longer the active element, so execCommand would otherwise silently no-op.
    $ctx.remember(textarea.value, state.atStart, norm)
    textarea.focus()
    $ctx.suppress = true
    try {
      textarea.setSelectionRange(state.atStart, state.atEnd)
      document.execCommand("insertText", false, `@${norm}${suffix}`)
    } finally {
      $ctx.suppress = false
    }
    $ctx.knownPaths.add(norm)
    $ctx.setMentionedPaths((prev: Set<string>) => new Set([...prev, norm]))
    $ctx.syncMentionedPaths(textarea.value)
    state.setText(textarea.value)
    state.onSelect?.()
  }
}
