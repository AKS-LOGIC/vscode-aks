import type { SessionSearchItem, FileSearchItem, ExtensionMessage } from "../../types/messages"
import { filePickerNamed, sessionMentionText, type MentionResult } from "../file-mention-utils"
import type { Ctx } from "./context"
import { FILE_SEARCH_CACHE_LIMIT, FILE_SEARCH_CACHE_MS, FILE_SEARCH_DEBOUNCE_MS, SESSION_FETCH_GRACE_MS } from "./state"

export function setupSearch($ctx: Ctx) {
  $ctx.readCache = (dir: string): Array<FileSearchItem | string> => {
    if (!dir) return []
    const entry = $ctx.cache.get(dir)
    if (!entry) return []
    if (Date.now() - entry.updated <= FILE_SEARCH_CACHE_MS) return entry.items
    $ctx.cache.delete(dir)
    return []
  }

  $ctx.writeCache = (dir: string, items: Array<FileSearchItem | string>, revision: number) => {
    if (!dir) return
    const entry = $ctx.cache.get(dir)
    if (entry && entry.revision > revision) return
    $ctx.cache.delete(dir)
    $ctx.cache.set(dir, { items, updated: Date.now(), revision })
    while ($ctx.cache.size > FILE_SEARCH_CACHE_LIMIT) {
      const oldest = $ctx.cache.keys().next().value
      if (!oldest) return
      $ctx.cache.delete(oldest)
    }
  }

  $ctx.writeDir = (id: string, dir: string) => {
    $ctx.dirs.delete(id)
    $ctx.dirs.set(id, dir)
    while ($ctx.dirs.size > FILE_SEARCH_CACHE_LIMIT) {
      const oldest = $ctx.dirs.keys().next().value
      if (oldest === undefined) return
      $ctx.dirs.delete(oldest)
    }
  }

  $ctx.applyFiles = (query: string, items: FileSearchItem[]) => {
    const next = $ctx.results(query, items)
    // The folder the query names may only arrive now, when the space was typed
    // before the search for the name came back.
    const prose =
      /\s/.test(query) && !filePickerNamed(query) && next.every((item: MentionResult) => item.type === "file-picker")
    if ($ctx.settled(query, next) || prose) {
      // Unless this scope's past chats are still on the way: a chat title is
      // exactly the kind of spaced query that no file can answer, so hold the
      // close until the list that could match it has arrived.
      if ($ctx.sessionsInFlight) {
        $ctx.pending = { query }
        $ctx.replaceResults(next)
        return
      }
      $ctx.dead = { at: $ctx.at, query }
      $ctx.closeMention()
      return
    }
    $ctx.pending = undefined
    $ctx.replaceResults(next)
  }

  $ctx.applySessions = (sessions: SessionSearchItem[]) => {
    // Most recently updated first; with a query the List re-ranks by fuzzy score.
    $ctx.setSessionCandidates(
      sessions
        .map((session) => ({ ...session, title: sessionMentionText(session.title) }))
        .filter((session) => session.title)
        .sort((a, b) => b.updated - a.updated),
    )
    if ($ctx.sessionTimer) clearTimeout($ctx.sessionTimer)
    $ctx.sessionTimer = undefined
    $ctx.sessionsInFlight = false
    $ctx.resolvePending()
    // The list can land while the menu is already open on a query that could
    // match a chat title, so re-rank what is on screen.
    const open = $ctx.mentionQuery()
    if (open) $ctx.replaceResults($ctx.results(open, $ctx.files($ctx.mentionResults())))
  }

  $ctx.handleMessage = (message: ExtensionMessage) => {
    if (message.type === "sessionSearchResult") {
      if (message.requestId === `session-search-${$ctx.sessionSearchCounter}`) $ctx.applySessions(message.sessions)
      return
    }
    if (message.type !== "fileSearchResult") return
    const request =
      message.requestId === $ctx.fileSearchRequest?.id
        ? $ctx.fileSearchRequest
        : message.requestId === $ctx.prewarmRequest?.id
          ? $ctx.prewarmRequest
          : undefined
    if (!request || request.scope !== $ctx.scope()) return
    if (request === $ctx.fileSearchRequest) $ctx.fileSearchRequest = undefined
    if (request === $ctx.prewarmRequest) $ctx.prewarmRequest = undefined
    if (request.revision < $ctx.fileSearchRevision) return

    const items = message.items ?? message.paths.map((path: string) => ({ path, type: "file" as const }))
    if (message.dir) {
      $ctx.writeDir(request.scope, message.dir)
      $ctx.workspaceDir = message.dir
    }
    if (!request.query) $ctx.writeCache(message.dir, items, request.revision)
    if (!$ctx.showMention() || request.query !== $ctx.mentionQuery()) return
    $ctx.applyFiles(request.query, items)
  }

  $ctx.requestFileSearch = (query: string) => {
    if ($ctx.fileSearchTimer) clearTimeout($ctx.fileSearchTimer)
    const revision = ++$ctx.fileSearchRevision
    const request = {
      id: `file-search-${++$ctx.fileSearchCounter}`,
      query,
      scope: $ctx.syncScope(),
      revision,
    }
    $ctx.fileSearchRequest = request
    const send = () => {
      $ctx.vscode.postMessage({
        type: "requestFileSearch",
        query,
        requestId: request.id,
        ...(request.scope ? { sessionID: request.scope } : {}),
      })
    }
    if (!query) {
      send()
      return
    }
    $ctx.fileSearchTimer = setTimeout(send, FILE_SEARCH_DEBOUNCE_MS)
  }

  // Past chats are searched client-side (fuzzysort, same as the Agent Manager
  // session search) over a directory-scoped list fetched from the extension.
  // The same list backs both the inline results and the dedicated picker.
  $ctx.requestSessions = () => {
    $ctx.sessionSearchCounter++
    $ctx.sessionsInFlight = true
    // A reply that never arrives must not leave the prose-close disabled for
    // the rest of the session, so the wait is bounded.
    if ($ctx.sessionTimer) clearTimeout($ctx.sessionTimer)
    $ctx.sessionTimer = setTimeout(() => {
      $ctx.sessionTimer = undefined
      $ctx.sessionsInFlight = false
      $ctx.resolvePending()
    }, SESSION_FETCH_GRACE_MS)
    const id = $ctx.sessionID?.()
    $ctx.vscode.postMessage({
      type: "requestSessionSearch",
      requestId: `session-search-${$ctx.sessionSearchCounter}`,
      ...(id ? { sessionID: id } : {}),
    })
  }

  /** Load the scope's past chats once, so an "@" query can rank titles. */
  $ctx.loadSessions = () => {
    const id = $ctx.syncScope()
    if ($ctx.sessionScope === id) return
    $ctx.sessionScope = id
    $ctx.requestSessions()
  }

  $ctx.openSessionPicker = () => {
    $ctx.setSessionPicker(true)
    $ctx.requestSessions()
  }

  // Kept for parity with the original close helpers; the picker only owns one flag.
  $ctx.closeSessionPicker = () => {
    $ctx.setSessionPicker(false)
  }
}
