import fuzzysort from "fuzzysort"
import type { FileSearchItem, SessionSearchItem } from "../../types/messages"
import { GIT_CHANGES_MENTION } from "../git-changes-context-utils"
import { TERMINAL_MENTION } from "../terminal-context-utils"

export type WorktreeReference = {
  id: string
  name: string
  branch: string
  path: string
  base: string
  sessions: { id: string; title?: string }[]
  disabled: boolean
}

/**
 * A mention inserted directly at the caret without an open `@` query, for
 * example when a session tab or worktree card is dropped on the prompt.
 */
export type PromptMentionDrop =
  | { kind: "worktree"; worktree: WorktreeReference }
  | { kind: "session"; session: SessionSearchItem }
  | { kind: "terminal" }
  | { kind: "file"; path: string }

export const PAST_CHATS_MENTION = "past-chats"

const model = {
  result: {
    type: "model",
    value: "model",
    label: "Model",
    description: "Reference a model for subagents",
  },
  aliases: ["models", "llm"],
  gate: null,
} as const

const terminal = {
  result: {
    type: "terminal",
    value: TERMINAL_MENTION,
    label: "Terminal",
    description: "Active terminal output",
  },
  aliases: [],
  gate: null,
} as const

const changes = {
  result: {
    type: "git-changes",
    value: GIT_CHANGES_MENTION,
    label: "Git changes",
    description: "Current session/worktree changes",
  },
  aliases: [],
  gate: "git",
} as const

const chats = {
  result: {
    type: "past-chats",
    value: PAST_CHATS_MENTION,
    label: "Past chats",
    description: "Search previous sessions",
  },
  aliases: ["sessions", "history"],
  gate: null,
} as const

const worktrees = {
  result: { type: "worktrees", value: "worktrees" },
  aliases: ["branches", "search worktrees"],
  gate: "worktrees",
} as const

const picker = {
  result: {
    type: "file-picker",
    value: "file-picker",
    label: "Browse files...",
    description: "Select a file outside the workspace",
  },
  aliases: [],
  gate: null,
} as const

const entries = [model, terminal, changes, chats, worktrees, picker] as const
type MentionEntry = (typeof entries)[number]["result"]

export type MentionResult =
  | MentionEntry
  | { type: "file"; value: string }
  | { type: "opened-file"; value: string }
  | { type: "folder"; value: string }
  | { type: "session"; value: string; session: SessionSearchItem }

/**
 * Compare mention labels and queries on equal footing: case-insensitive, with
 * hyphens and runs of whitespace treated as a single separator.
 */
export function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\s-]+/g, " ")
    .trim()
}

export const TERMINAL_RESULT = terminal.result
export const GIT_CHANGES_RESULT = changes.result
export const FILE_PICKER_RESULT = picker.result
export const PAST_CHATS_RESULT = chats.result
export const WORKTREES_RESULT = worktrees.result
export const MODEL_RESULT = model.result

/**
 * Whether the query spells out the Browse files entry rather than just leaving
 * it on offer.
 */
export function filePickerNamed(query: string): boolean {
  return mentionNamed(query, FILE_PICKER_RESULT)
}

/**
 * Whether the query reads as this result, on the same scale the ranking uses.
 */
export function mentionNamed(query: string, item: MentionResult): boolean {
  if (!normalize(query)) return false
  return score(query, item) >= FLOOR
}

export function isMentionEntry(item: MentionResult): boolean {
  return entries.some((entry) => entry.result.type === item.type)
}

/** Score of a query that matched nothing, which sorts below every real match. */
const MISS = -1
const FLOOR = 0.7

/** Everything a result answers to, so one query can be scored against them all. */
function labels(item: MentionResult): string[] {
  const entry = entries.find((candidate) => candidate.result.type === item.type)
  if (entry) return [...("label" in item ? [item.label] : []), item.value, ...entry.aliases]
  if (item.type === "session") return [item.session.title, item.session.worktreeName ?? ""].filter(Boolean)
  return [item.value]
}

function score(query: string, item: MentionResult): number {
  const value = normalize(query)
  const best = labels(item).reduce(
    (top, label) => Math.max(top, fuzzysort.single(value, normalize(label))?.score ?? MISS),
    MISS,
  )
  if (item.type === "file-picker" && best === MISS) return MISS - 1
  return best
}

/**
 * Order every offer by how well it answers the query, so a menu entry, a past
 * chat and a file compete on the same scale.
 */
export function rankMentionResults(query: string, items: MentionResult[]): MentionResult[] {
  if (!query) return items
  return items
    .map((item) => ({ item, score: score(query, item) }))
    .filter((entry) => {
      if (entry.item.type === "file-picker") return true
      if (isMentionEntry(entry.item) || entry.item.type === "session") return entry.score >= FLOOR
      return true
    })
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.item)
}

/**
 * Where the selection starts.
 */
export function defaultMentionIndex(items: MentionResult[], query: string): number {
  if (query) return 0
  const index = items.findIndex((item) => !isMentionEntry(item))
  return index === -1 ? 0 : index
}

/**
 * Everything the `@` menu can offer for a query, ranked as one list.
 */
export function buildMentionResults(
  query: string,
  items: Array<FileSearchItem | string>,
  git = true,
  worktrees = false,
  sessions: MentionResult[] = [],
): MentionResult[] {
  const gates = { git, worktrees }
  const references = entries.filter((entry) => entry.gate === null || gates[entry.gate]).map((entry) => entry.result)
  const results: MentionResult[] = items.map((item) => {
    if (typeof item === "string") return { type: "file", value: item }
    if (item.type === "folder") return { type: "folder", value: item.path }
    if (item.type === "opened-file") return { type: "opened-file", value: item.path }
    return { type: "file", value: item.path }
  })
  return rankMentionResults(query, [...references, ...sessions, ...results])
}

export function filterSessions(sessions: SessionSearchItem[], query: string) {
  if (!query) return sessions.slice(0, 50)
  return fuzzysort
    .go(query.toLowerCase(), sessions, { keys: ["title", "worktreeName"], limit: 50 })
    .map((item) => item.obj)
}

export function filterMentionResults(query: string, items: MentionResult[]): MentionResult[] {
  const value = query.toLowerCase()
  if (!value) return items
  return items.filter((item) => {
    if (item.type === "file-picker") return true
    if (isMentionEntry(item)) return score(query, item) >= FLOOR
    if (item.type === "session") return normalize(item.value).includes(normalize(query))
    return item.value.toLowerCase().includes(value)
  })
}
