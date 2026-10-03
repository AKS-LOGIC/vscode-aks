import type { FileAttachment } from "../../types/messages"
import { GIT_CHANGES_MENTION } from "../git-changes-context-utils"
import { TERMINAL_MENTION } from "../terminal-context-utils"
import type { WorktreeReference } from "./entries"

/**
 * The in-progress `@mention` query ending at the cursor.
 *
 * The query may contain spaces so paths like `@my report.txt` stay searchable,
 * but it never spans a newline or a later ` @`, so a second mention starts its
 * own query instead of swallowing the previous one.
 */
export const AT_PATTERN = /(?:^|\s)@(?![^\n]*\s@)([^\n]*)$/

/**
 * Whether an in-progress query continues past a completed mention, meaning the
 * user moved on to writing prose rather than typing a longer filename.
 */
export function mentionSettled(query: string, tokens: Set<string>): boolean {
  for (const token of tokens) {
    if (token.length > query.length && token.startsWith(query)) return false
  }
  for (const token of tokens) {
    if (!token || query.length <= token.length) continue
    if (!query.startsWith(token)) continue
    if (/\s/.test(query[token.length] ?? "")) return true
  }
  return false
}

/**
 * Sync the set of mentioned paths against the current text.
 *
 * Uses boundary-aware matching and processes paths longest-first to prevent
 * `@src/a.ts` from false-matching `@src/a.tsx`.
 */
export function syncMentionedPaths(prev: Set<string>, text: string): Set<string> {
  const next = new Set<string>()
  const sorted = [...prev].sort((a, b) => b.length - a.length)
  const accepted: string[] = []
  for (const path of sorted) {
    const token = `@${path}`
    let search = 0
    const valid = (() => {
      while (true) {
        const idx = text.indexOf(token, search)
        if (idx === -1) return false
        const before = idx === 0 || /\s/.test(text[idx - 1] ?? "")
        const end = idx + token.length
        const after = end >= text.length || /\s/.test(text[end] ?? "")
        const collides = accepted.some((other) => other !== path && text.startsWith(`@${other}`, idx))
        if (before && after && !collides) return true
        search = idx + 1
      }
    })()
    if (!valid) continue
    accepted.push(path)
    next.add(path)
  }
  return next
}

/**
 * Replace the @mention pattern before the cursor with the selected path.
 * Appends a trailing space after the inserted @mention unless the text
 * immediately after the cursor already starts with whitespace.
 */
export function buildTextAfterMentionSelect(before: string, after: string, path: string): string {
  const replaced = before.replace(AT_PATTERN, (match) => {
    const prefix = match.startsWith(" ") ? " " : ""
    return `${prefix}@${path}`
  })
  const suffix = /^\s/.test(after) ? "" : " "
  return replaced + suffix + after
}

/**
 * Return the character range [start, end) of a mention ending at `position`,
 * including one trailing whitespace character if present.
 */
export function getMentionRemovalRange(
  text: string,
  position: number,
  paths: Set<string>,
): { start: number; end: number } | null {
  const before = text.slice(0, position)
  const all = [...[...paths].sort((a, b) => b.length - a.length), TERMINAL_MENTION, GIT_CHANGES_MENTION]
  for (const path of all) {
    const token = `@${path}`
    if (before.endsWith(token)) {
      const start = position - token.length
      const trailing = /^\s/.test(text.slice(position)) ? 1 : 0
      return { start, end: position + trailing }
    }
  }
  return null
}

/** Check whether the cursor sits immediately after a known mention. */
export function isCursorAtMentionEnd(text: string, position: number, paths: Set<string>): boolean {
  const before = text.slice(0, position)
  const sorted = [...paths].sort((a, b) => b.length - a.length)
  for (const path of sorted) {
    if (before.endsWith(`@${path}`)) return true
  }
  for (const builtin of [TERMINAL_MENTION, GIT_CHANGES_MENTION]) {
    if (before.endsWith(`@${builtin}`)) return true
  }
  return false
}

/**
 * If the cursor is inside (or at a boundary of) a known @mention token,
 * return the token's start and end offsets. Returns null otherwise.
 */
export function findMentionRange(
  text: string,
  position: number,
  paths: Set<string>,
): { start: number; end: number } | null {
  const all = [...paths, TERMINAL_MENTION, GIT_CHANGES_MENTION]
  all.sort((a, b) => b.length - a.length)
  for (const path of all) {
    const token = `@${path}`
    let idx = text.indexOf(token)
    while (idx !== -1) {
      const end = idx + token.length
      if (position > idx && position < end) {
        return { start: idx, end }
      }
      idx = text.indexOf(token, idx + token.length)
    }
  }
  return null
}

function isAbsolutePath(path: string): boolean {
  return path.startsWith("/") || /^[A-Za-z]:[\\\/]/.test(path) || path.startsWith("\\\\")
}

/**
 * Collapse "." and ".." segments in a forward-slash path so a traversal like
 * "/workspace/../../etc/passwd" resolves to its real location.
 */
function normalizeAbsolutePath(input: string): string {
  const drive = input.match(/^[A-Za-z]:/)?.[0] ?? ""
  const rest = drive ? input.slice(drive.length) : input
  const root = rest.startsWith("//") ? "//" : rest.startsWith("/") ? "/" : ""
  const segments = rest
    .slice(root.length)
    .split("/")
    .filter((s) => s.length > 0 && s !== ".")
  const stack: string[] = []
  for (const seg of segments) {
    if (seg === "..") {
      if (stack.length > 0) stack.pop()
      continue
    }
    stack.push(seg)
  }
  return `${drive}${root}${stack.join("/")}`
}

/** Whether `abs` is the workspace root or lives under it (both already normalized). */
function isInsideWorkspace(abs: string, dir: string): boolean {
  return abs === dir || abs.startsWith(`${dir}/`)
}

/**
 * Build FileAttachment objects from currently mentioned paths in the text.
 *
 * Paths outside the workspace are deliberately excluded. Every resolved path
 * is normalized before the containment check.
 */
export function buildFileAttachments(
  text: string,
  mentionedPaths: Set<string>,
  workspaceDir: string,
): FileAttachment[] {
  const result: FileAttachment[] = []
  const dir = normalizeAbsolutePath(workspaceDir.replaceAll("\\", "/")).replace(/\/+$/, "")
  for (const path of mentionedPaths) {
    const token = `@${path}`
    const idx = text.indexOf(token)
    if (idx !== -1) {
      const raw = isAbsolutePath(path) ? path.replaceAll("\\", "/") : `${dir}/${path}`
      const abs = normalizeAbsolutePath(raw)
      if (!isInsideWorkspace(abs, dir)) continue
      const url = new URL("file://")
      url.pathname = (abs.startsWith("/") ? abs : `/${abs}`).replace(/%/g, "%25").replace(/ /g, "%20")
      result.push({
        mime: "text/plain",
        url: url.href,
        source: {
          type: "file",
          path,
          text: { value: token, start: idx, end: idx + token.length },
        },
      })
    }
  }
  return result
}

export function buildWorktreeAttachments(text: string, worktrees: WorktreeReference[]): FileAttachment[] {
  const paths = syncMentionedPaths(new Set(worktrees.map((worktree) => worktree.path)), text)
  return worktrees
    .filter((worktree) => paths.has(worktree.path))
    .map((worktree) => {
      const value = `@${worktree.path}`
      const start = text.indexOf(value)
      const content = [
        "Agent Manager worktree reference (metadata only, not file contents or conversation history).",
        "Use the directory to inspect files or git changes. Use the session IDs with Agent Manager or recall if needed.",
        JSON.stringify(
          {
            worktreeID: worktree.id,
            name: worktree.name,
            directory: worktree.path,
            branch: worktree.branch,
            baseBranch: worktree.base,
            sessions: worktree.sessions,
          },
          null,
          2,
        ),
      ].join("\n\n")
      return {
        mime: "text/plain",
        url: `data:text/plain;charset=utf-8,${encodeURIComponent(content)}`,
        filename: `worktree-${worktree.id}.txt`,
        source: { type: "file", path: worktree.path, text: { value, start, end: start + value.length } },
      }
    })
}
