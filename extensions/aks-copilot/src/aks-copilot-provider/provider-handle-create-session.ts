import { aks_copilot_provider_handle_send_command } from "./provider-handle-send-command"
import * as path from "path"
import { sessionToWebview, getErrorMessage } from "../aks-copilot-provider-utils"
import { retry } from "../services/cli-backend/retry"
import { slimInfo, slimParts } from "./slim-metadata"
import { fetchMessagePage, MESSAGE_PAGE_LIMIT } from "./message-page"
import { editPaths } from "./session-edits"
import { sandboxSessionMetadata } from "../shared/sandbox-session"
import { canonicalizePath } from "../agent-manager/project/paths"
import { type MessageLoadMode } from "./provider-types"

export class aks_copilot_provider_handle_create_session extends aks_copilot_provider_handle_send_command {
  protected async handleCreateSession(): Promise<void> {
    if (!this.client) {
      this.postMessage({
        type: "error",
        message: "Not connected to CLI backend",
      })
      return
    }

    try {
      const workspaceDir = this.getContextDirectory()
      const metadata = await sandboxSessionMetadata()
      const { data: session } = await this.client.session.create(
        { directory: workspaceDir, platform: this.opts.platform, metadata },
        { throwOnError: true },
      )
      this.stopCurrentSessionProcesses(session.id)
      this.setCurrentSession(session)
      this.contextSessionID = session.id
      this.focusSession(session.id)
      this.trackDirectory(session.id, workspaceDir)
      this.trackedSessionIds.add(session.id)

      // Notify webview of the new session
      this.postMessage({
        type: "sessionCreated",
        projectId: this.opts.projectQualifier?.()?.projectId,
        session: this.sessionToWebview(this.currentSession!),
      })
    } catch (error) {
      console.error("[aks-copilot New] aks_copilot_provider: Failed to create session:", error)
      this.postMessage({
        type: "error",
        message: getErrorMessage(error) || "Failed to create session",
      })
    }
  }

  /** Non-blocking: refresh session metadata + status for the webview after switching. */

  protected isCurrentProjectGitDirectory(directory: string, sessionID?: string): boolean {
    const roots = this.opts.projectQualifier?.()
      ? [this.getRootDirectory(), ...(this.opts.worktreeDirectories?.() ?? [])]
      : [this.getWorkspaceDirectory(sessionID)]
    return roots.some((root) => {
      const rel = path.relative(canonicalizePath(root), canonicalizePath(directory))
      return rel === "" || (!path.isAbsolute(rel) && rel !== ".." && !rel.startsWith(`..${path.sep}`))
    })
  }


  protected async refreshGitStatusFromParts(parts: unknown[], sessionID?: string, recover = false): Promise<boolean> {
    const base = this.getWorkspaceDirectory(sessionID)
    const edits = editPaths(parts, base)
    if (!recover && edits.length === 0) return false

    const cached = sessionID ? this.sessionGitDirectories.get(sessionID) : undefined
    if (cached) {
      await this.refreshGitStatus(cached, sessionID)
      return true
    }

    const root = await this.resolveGitRoot(base)
    if (root) {
      await this.refreshGitStatus(root, sessionID)
      return true
    }

    const file = edits.find((item) => this.isCurrentProjectGitDirectory(item, sessionID))
    if (!file) return false
    await this.refreshGitStatus(path.dirname(file), sessionID)
    return sessionID ? this.sessionGitDirectories.has(sessionID) : true
  }


  protected async recoverSessionGitStatus(parts: unknown[], sessionID: string, cursor?: string): Promise<void> {
    if (await this.refreshGitStatusFromParts(parts, sessionID, true)) return
    if (!cursor || !this.client || !this.trackedSessionIds.has(sessionID)) return
    if (this.sessionGitRecoveries.has(sessionID)) return
    this.sessionGitRecoveries.add(sessionID)

    const directory = this.getWorkspaceDirectory(sessionID)
    const history = await retry(() =>
      this.client!.session.messages({ sessionID, directory, limit: 0 }, { throwOnError: true }),
    ).catch((error: unknown) => {
      console.warn("[aks-copilot New] aks_copilot_provider: Failed to recover session Git directory:", error)
      return undefined
    })
    if (!history) {
      this.sessionGitRecoveries.delete(sessionID)
      return
    }
    if (!this.trackedSessionIds.has(sessionID)) return
    await this.refreshGitStatusFromParts(
      history.data.flatMap((message) => message.parts),
      sessionID,
    )
  }


  protected async handleLoadMessages(
    sessionID: string,
    options: {
      mode?: MessageLoadMode
      focus?: boolean
      before?: string
      limit?: number
      preserveStream?: boolean
    } = {},
  ): Promise<void> {
    const mode = options.mode ?? "replace"
    if (mode === "replace" || mode === "focus") {
      this.trackedSessionIds.add(sessionID)
      if (options.focus !== false) {
        this.stopCurrentSessionProcesses(sessionID)
        this.focusSession(sessionID)
        this.contextSessionID = sessionID
      }
    }
    if (!this.client) {
      this.postMessage({ type: "error", message: "Not connected to CLI backend", sessionID })
      return
    }
    const dir = this.getWorkspaceDirectory(sessionID)
    if (mode === "focus") {
      this.refreshSessionDetails(sessionID, dir)
      // Reconcile tail so SSE drops self-heal. Throttled to skip rapid tab-switching bursts.
      if (Date.now() - (this.lastReconciledAt.get(sessionID) ?? 0) < 1000) return
      await this.handleLoadMessages(sessionID, { mode: "reconcile", limit: options.limit ?? MESSAGE_PAGE_LIMIT })
      return
    }
    // Replace competes for the spinner and cancels earlier loads; prepend/reconcile run in parallel.
    const abort = mode === "replace" && options.focus !== false ? new AbortController() : undefined
    if (abort) {
      this.loadMessagesAbort?.abort()
      this.loadMessagesAbort = abort
    }
    const revision = this.revisions.get(sessionID)
    const details = abort ? this.refreshSessionDetails(sessionID, dir, abort.signal) : undefined
    const since = mode === "reconcile" ? Date.now() : undefined
    try {
      const page = await fetchMessagePage(this.client, {
        sessionID,
        workspaceDir: dir,
        limit: options.limit ?? MESSAGE_PAGE_LIMIT,
        before: options.before,
        signal: abort?.signal,
        tail:
          details &&
          (async () => {
            const session = await details
            return !!session && !session.revert && this.revisions.get(sessionID) === revision
          }),
      })
      if (abort?.signal.aborted) return
      // Drop results for a session deleted mid-fetch. Prepend/reconcile have
      // no abort controller, so this guard prevents ghost entries.
      if (!this.trackedSessionIds.has(sessionID)) return
      const messages = page.items.map((m) => ({
        ...this.slimInfo(m.info),
        parts: this.slimParts(m.parts),
        createdAt: new Date(m.info.time.created).toISOString(),
      }))
      if (mode === "replace" || mode === "reconcile") {
        void this.recoverSessionGitStatus(
          page.items.flatMap((message) => message.parts),
          sessionID,
          page.cursor,
        )
      }
      for (const message of messages) {
        this.connectionService.recordMessageSessionId(message.id, message.sessionID)
      }
      if (mode === "replace" || mode === "reconcile") this.resetMessageCosts(sessionID, messages)
      // Authoritative snapshots normally supersede buffered deltas. A newly
      // opened sub-agent viewer has no earlier renderer state, so its buffered
      // updates arrived during this fetch and must follow the snapshot.
      if ((mode === "replace" || mode === "reconcile") && !options.preserveStream) this.streams.drop(sessionID)
      if (mode === "reconcile") this.lastReconciledAt.set(sessionID, Date.now())
      this.postMessage({
        type: "messagesLoaded",
        sessionID,
        messages,
        mode,
        cursor: page.cursor,
        hasMore: Boolean(page.cursor),
        since,
      })
      if (options.preserveStream) this.streams.flush(sessionID)
      // Recover any prompts missed while the webview was loading or during an SSE reconnection.
      this.recoverPendingPrompts()
    } catch (error) {
      if (abort?.signal.aborted) return
      console.error("[aks-copilot New] aks_copilot_provider: Failed to load messages:", error)
      this.postMessage({ type: "error", message: getErrorMessage(error) || "Failed to load messages", sessionID })
    }
  }

  /**
   * Handle syncing a child session (e.g. spawned by the task tool).
   * Tracks the session for SSE events and fetches its messages.
   */

  protected fetchAndSendSessionModelUsage(sessionID: string, requestID: string): Promise<void> {
    const directory = this.getWorkspaceDirectory(sessionID)
    return this.connectionService
      .getClientAsync(directory)
      .then((client) => client.kilocode.sessionModelUsage({ sessionID, directory }, { throwOnError: true }))
      .then((response) => {
        this.modelUsageSessionIds = new Set(response.data.sessionIDs)
        this.postMessage({ type: "sessionModelUsageLoaded", sessionID, requestID, data: response.data })
      })
      .catch((error: unknown) => {
        console.warn("[aks-copilot New] aks_copilot_provider: Failed to load session model usage:", error)
        this.postMessage({ type: "sessionModelUsageLoaded", sessionID, requestID })
      })
  }

}
