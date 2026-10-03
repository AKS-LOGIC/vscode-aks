import { createSignal } from "solid-js"
import type { FileSearchItem, SessionSearchItem } from "../../types/messages"
import {
  buildMentionResults,
  filterSessions,
  sessionMentionToken,
  type MentionResult,
  type WorktreeReference,
} from "../file-mention-utils"
import type { Ctx } from "./context"

export const FILE_SEARCH_DEBOUNCE_MS = 150
/** Past chats offered to the ranking, bounded so chats cannot flood the list. */
export const SESSION_RESULT_LIMIT = 3
/** How long a spaced query waits for past chats before it counts as prose. */
export const SESSION_FETCH_GRACE_MS = 3000
export const FILE_SEARCH_CACHE_MS = 5000
export const FILE_SEARCH_CACHE_LIMIT = 8

export function setupState($ctx: Ctx) {
  const [mentionedPaths, setMentionedPaths] = createSignal<Set<string>>(new Set())
  const [mentionedSessions, setMentionedSessions] = createSignal<Map<string, SessionSearchItem>>(new Map())
  const [mentionedModels, setMentionedModels] = createSignal<Set<string>>(new Set())
  const [mentionQuery, setMentionQuery] = createSignal<string | null>(null)
  const [mentionResults, setMentionResults] = createSignal<MentionResult[]>([])
  const [mentionIndex, setMentionIndex] = createSignal(0)
  const [sessionPicker, setSessionPicker] = createSignal(false)
  const [sessionCandidates, setSessionCandidates] = createSignal<SessionSearchItem[]>([])
  const [modelPicker, setModelPicker] = createSignal(false)
  const [worktreePicker, setWorktreePicker] = createSignal(false)

  $ctx.mentionedPaths = mentionedPaths
  $ctx.setMentionedPaths = setMentionedPaths
  $ctx.mentionedSessions = mentionedSessions
  $ctx.setMentionedSessions = setMentionedSessions
  $ctx.mentionedModels = mentionedModels
  $ctx.setMentionedModels = setMentionedModels
  $ctx.mentionQuery = mentionQuery
  $ctx.setMentionQuery = setMentionQuery
  $ctx.mentionResults = mentionResults
  $ctx.setMentionResults = setMentionResults
  $ctx.mentionIndex = mentionIndex
  $ctx.setMentionIndex = setMentionIndex
  $ctx.sessionPicker = sessionPicker
  $ctx.setSessionPicker = setSessionPicker
  $ctx.sessionCandidates = sessionCandidates
  $ctx.setSessionCandidates = setSessionCandidates
  $ctx.modelPicker = modelPicker
  $ctx.setModelPicker = setModelPicker
  $ctx.worktreePicker = worktreePicker
  $ctx.setWorktreePicker = setWorktreePicker

  $ctx.workspaceDir = ""
  $ctx.cache = new Map<string, any>()
  $ctx.dirs = new Map<string, string>()
  // Accumulates every path ever mentioned so syncMentionedPaths can
  // rediscover them after a native undo restores the text.
  $ctx.knownPaths = new Set<string>()
  // Same accumulation for past-chat mentions, keyed by their exact visible
  // token. Duplicate titles receive a numeric suffix so they cannot overwrite.
  $ctx.knownSessions = new Map<string, SessionSearchItem>()
  // Model references are kept apart from knownPaths: they are inline text
  // tokens, not files, so they must never turn into file attachments.
  $ctx.knownModels = new Set<string>()
  $ctx.knownWorktrees = new Map<string, WorktreeReference>()

  $ctx.fileSearchTimer = undefined
  $ctx.fileSearchCounter = 0
  $ctx.fileSearchRevision = 0
  $ctx.fileSearchRequest = undefined
  $ctx.prewarmRequest = undefined
  $ctx.filePickerCounter = 0
  $ctx.sessionSearchCounter = 0
  $ctx.sessionScope = undefined
  $ctx.sessionsInFlight = false
  $ctx.sessionTimer = undefined
  $ctx.pending = undefined
  $ctx.pickerState = null
  $ctx.modelPickerState = null
  $ctx.pendingArrowSnap = undefined
  $ctx.at = 0
  $ctx.dead = undefined
  // Mentions inserted by selection, keyed by how many "@" the text holds before
  // them rather than by absolute offset: an edit before the mention shifts its
  // offset but not that count. Entries are pruned as soon as their token leaves
  // the text, so deleting a picked mention cannot close a later query that
  // happens to reuse the same "@" count.
  $ctx.inserted = new Map<number, string>()
  // Whether the user has moved the selection themselves, which later results
  // must not undo. Typing a new query hands the choice back to the default.
  $ctx.touched = false
  // When true, onInput skips dropdown logic (used during execCommand changes)
  $ctx.suppress = false
  $ctx.snapping = false
  $ctx.last = undefined

  $ctx.worktreeCandidates = () =>
    $ctx.worktrees?.().filter((worktree: WorktreeReference) => !worktree.disabled) ?? []

  const references = () => {
    for (const worktree of $ctx.worktrees?.() ?? []) {
      $ctx.knownWorktrees.set(worktree.path, worktree)
      $ctx.knownPaths.add(worktree.path)
    }
    return [...$ctx.knownWorktrees.values()]
  }
  $ctx.references = references

  // Past chats rank into the main list like files do, so an "@" query finds a
  // chat by title without first opening the dedicated picker. Only a query can
  // match a title; an empty "@" keeps offering the Past chats entry instead of
  // burying the file list under every recent session.
  $ctx.sessionResults = (query: string): MentionResult[] => {
    if (!query) return []
    return filterSessions($ctx.sessionCandidates(), query)
      .slice(0, SESSION_RESULT_LIMIT)
      .map((session) => ({ type: "session", value: sessionMentionToken(session, $ctx.knownSessions), session }))
  }

  $ctx.results = (query: string, items: Array<FileSearchItem | string>) => {
    references()
    return buildMentionResults(
      query,
      items,
      $ctx.git?.() ?? true,
      $ctx.worktrees !== undefined,
      $ctx.sessionResults(query),
    )
  }

  /** The file-ish entries of a result list, in the shape the builder accepts. */
  $ctx.files = (items: MentionResult[]): FileSearchItem[] =>
    items.flatMap((item) =>
      item.type === "file" || item.type === "folder" || item.type === "opened-file"
        ? [{ path: item.value, type: item.type }]
        : [],
    )

  $ctx.showMention = () => $ctx.mentionQuery() !== null
  $ctx.scope = () => $ctx.sessionID?.() ?? ""
  $ctx.activeScope = $ctx.scope()

  $ctx.syncScope = () => {
    const value = $ctx.scope()
    if (value === $ctx.activeScope) return value
    $ctx.activeScope = value
    $ctx.dead = undefined
    $ctx.inserted.clear()
    if ($ctx.fileSearchTimer) clearTimeout($ctx.fileSearchTimer)
    $ctx.fileSearchRevision++
    $ctx.fileSearchRequest = undefined
    $ctx.prewarmRequest = undefined
    $ctx.workspaceDir = $ctx.dirs.get(value) ?? ""
    $ctx.sessionScope = undefined
    $ctx.sessionsInFlight = false
    $ctx.pending = undefined
    if ($ctx.sessionTimer) clearTimeout($ctx.sessionTimer)
    $ctx.sessionTimer = undefined
    $ctx.setSessionCandidates([])
    $ctx.setWorktreePicker(false)
    $ctx.setModelPicker(false)
    $ctx.modelPickerState = null
    $ctx.setMentionResults([])
    $ctx.setMentionIndex(0)
    return value
  }

  /** How many "@" the text holds before `position`. */
  $ctx.atIndex = (text: string, position: number) => {
    let count = 0
    for (let i = 0; i < position; i++) if (text[i] === "@") count++
    return count
  }
}
