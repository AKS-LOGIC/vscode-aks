/**
 * Session listing/refreshing across the workspace and worktree directories.
 */
import type { Session } from "@aks-copilot/sdk/v2/client"
import {
  createSessionPageState,
  mergeSessions,
  type SessionPage,
  type SessionPageState,
} from "../aks-copilot-provider/session-page"
import { getErrorMessage } from "./errors"
import { sessionToWebview } from "./session-view"

/**
 * Shared interface for the subset of aks_copilot_provider state needed by session-refresh helpers.
 * Extracted here so the logic can be tested without importing aks_copilot_provider (and vscode).
 */
export interface SessionRefreshContext {
  pendingSessionRefresh: boolean
  connectionState: "connecting" | "connected" | "disconnected" | "error"
  listSessions: ((dir: string) => Promise<Session[]>) | null
  listSessionPage?: ((dir: string, cursor?: number) => Promise<SessionPage>) | null
  page?: SessionPageState
  sessionDirectories: Map<string, string>
  worktreeDirectories?: () => string[]
  workspaceDirectory: string
  isCurrent?: () => boolean
  postMessage(message: unknown): void
}

/** Prefer the paged lister, and fall back to wrapping a plain session list. */
function pageSource(ctx: SessionRefreshContext): ((dir: string, cursor?: number) => Promise<SessionPage>) | null {
  if (ctx.listSessionPage) return ctx.listSessionPage
  const list = ctx.listSessions
  if (!list) return null
  return (dir) => list(dir).then((sessions) => ({ sessions }))
}

/** Workspace root plus every registered worktree directory, deduplicated. */
function sessionDirs(ctx: SessionRefreshContext): string[] {
  const dirs = [ctx.workspaceDirectory]
  const seen = new Set(dirs)
  const extra = ctx.worktreeDirectories ? ctx.worktreeDirectories() : [...ctx.sessionDirectories.values()]
  for (const dir of extra) {
    if (seen.has(dir)) continue
    seen.add(dir)
    dirs.push(dir)
  }
  return dirs
}

async function listPages(
  list: (dir: string, cursor?: number) => Promise<SessionPage>,
  targets: Array<{ dir: string; cursor?: number }>,
  fatal?: string,
) {
  const failed = new Set<string>()
  let cause: unknown
  const results = await Promise.all(
    targets.map((target) =>
      list(target.dir, target.cursor).catch((err: unknown) => {
        console.error(`[aks_copilot] Failed to list sessions for ${target.dir}:`, err)
        failed.add(target.dir)
        if (target.dir === fatal) cause = err
        return undefined
      }),
    ),
  )
  return { results, failed, cause }
}

/**
 * Load one page of sessions from the workspace and all registered worktree
 * directories. `more` continues from the per-directory cursors and appends;
 * otherwise it starts over and reconciles. Sets pendingSessionRefresh when the
 * HTTP client isn't ready yet. Returns the resolved projectID (if any).
 */
async function loadPage(ctx: SessionRefreshContext, more: boolean): Promise<string | undefined> {
  const list = pageSource(ctx)
  if (!list) {
    ctx.pendingSessionRefresh = true
    if (!more && ctx.connectionState !== "connecting") {
      ctx.postMessage({ type: "error", message: "Not connected to CLI backend" })
    }
    if (more) ctx.postMessage({ type: "sessionsLoaded", sessions: [], append: true, hasMore: false })
    return
  }
  if (!more) ctx.pendingSessionRefresh = false

  const page = ctx.page ?? (ctx.page = createSessionPageState())
  const fatal = more ? undefined : ctx.workspaceDirectory
  const targets = more
    ? [...page.dirs.entries()].filter(([, entry]) => entry.more).map(([dir, entry]) => ({ dir, cursor: entry.cursor }))
    : sessionDirs(ctx).map((dir) => ({ dir }))
  if (more && targets.length === 0) {
    page.hasMore = false
    // Nothing left to page, so clear the load-more spinner in the webview.
    ctx.postMessage({ type: "sessionsLoaded", sessions: [], append: true, hasMore: false })
    return
  }
  if (!more) page.dirs = new Map()

  const { results, failed, cause } = await listPages(list, targets, fatal)
  if (ctx.isCurrent && !ctx.isCurrent()) return

  // A failed workspace listing is fatal: posting a partial list would make the
  // webview reconcile away root history it still holds. Let the caller surface
  // the error instead.
  if (fatal !== undefined && failed.has(fatal)) {
    throw cause ?? new Error("Failed to list workspace sessions")
  }

  const batches: Session[][] = []
  targets.forEach((target, index) => {
    const result = results[index]
    if (!result) {
      // Keep the directory pageable so a later load-more retries it.
      if (!more) page.dirs.set(target.dir, { more: true })
      return
    }
    batches.push(result.sessions)
    page.dirs.set(target.dir, { cursor: result.cursor, more: result.cursor != null })
  })
  page.hasMore = [...page.dirs.values()].some((entry) => entry.more)

  if (more) {
    ctx.postMessage({
      type: "sessionsLoaded",
      sessions: mergeSessions(batches).map((s) => sessionToWebview(s)),
      append: true,
      hasMore: page.hasMore,
    })
    return
  }

  // Sessions whose worktree directories failed to list — the webview must
  // not delete these during reconciliation since the absence is transient.
  const preserve: string[] = []
  if (failed.size) {
    for (const [sid, dir] of ctx.sessionDirectories) {
      if (failed.has(dir)) preserve.push(sid)
    }
  }

  ctx.postMessage({
    type: "sessionsLoaded",
    sessions: mergeSessions(batches).map((s) => sessionToWebview(s)),
    ...(preserve.length ? { preserveSessionIds: preserve } : {}),
    hasMore: page.hasMore,
  })

  return results[0]?.sessions[0]?.projectID
}

export const loadSessions = (ctx: SessionRefreshContext) => loadPage(ctx, false)
export const loadMoreSessions = (ctx: SessionRefreshContext) => loadPage(ctx, true)

/**
 * Flush a deferred session refresh when the HTTP client becomes available.
 */
export async function flushPendingSessionRefresh(ctx: SessionRefreshContext): Promise<string | undefined> {
  if (!ctx.pendingSessionRefresh) return

  if (!pageSource(ctx)) {
    if (ctx.connectionState === "connecting") return
    ctx.postMessage({ type: "error", message: "Not connected to CLI backend" })
    return
  }

  try {
    return await loadSessions(ctx)
  } catch (error) {
    // Keep the refresh pending so the next flush retries, and surface the
    // failure instead of leaving the history empty without feedback.
    ctx.pendingSessionRefresh = true
    if (ctx.connectionState !== "connecting") {
      ctx.postMessage({ type: "error", message: getErrorMessage(error) || "Failed to load sessions" })
    }
    return
  }
}
