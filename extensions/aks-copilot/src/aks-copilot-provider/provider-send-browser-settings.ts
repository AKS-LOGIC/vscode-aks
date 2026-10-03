import { aks_copilot_provider_seed_session_status_map } from "./provider-seed-session-status-map"
import * as vscode from "vscode"
import type { Session } from "./provider-external-types"
import { exportTranscript } from "./export-transcript"
import { getErrorMessage } from "../aks-copilot-provider-utils"
import * as Board from "./session-board"
import { fetchAndSendPendingPermissions, type PermissionContext } from "./handlers/permission-handler"
import { fetchAndSendPendingQuestions } from "./handlers/question"
import { fetchAndSendPendingSuggestions } from "./handlers/suggestion"

export class aks_copilot_provider_send_browser_settings extends aks_copilot_provider_seed_session_status_map {
  protected sendBrowserSettings(): void {
    const config = vscode.workspace.getConfiguration("aks-copilot.new.browserAutomation")
    const root = vscode.workspace.getConfiguration("aks-copilot.new")
    this.postMessage({
      type: "browserSettingsLoaded",
      settings: {
        enabled: config.get<boolean>("enabled", false),
        useSystemChrome: config.get<boolean>("useSystemChrome", true),
        headless: config.get<boolean>("headless", false),
        mode: config.get<"builtin" | "external">("mode", "builtin"),
        searchViaBrowser: root.get<boolean>("searchViaBrowser", false),
        searchEngine: root.get<"google" | "bing" | "duckduckgo" | "brave" | "custom">("searchEngine", "google"),
        searchEngineCustomUrl: root.get<string>("searchEngineCustomUrl", ""),
      },
    })
  }

  /**
   * Read the current Claude Code compatibility setting and push it to the webview.
   */

  protected async handleExportSessionTranscript(sessionID: string): Promise<void> {
    if (!this.client) {
      this.postMessage({ type: "error", message: "Not connected to CLI backend" })
      return
    }

    try {
      const saved = await exportTranscript(this.client, {
        sessionID,
        dir: this.getWorkspaceDirectory(sessionID),
      })
      if (saved) void vscode.window.showInformationMessage("Session transcript exported as Markdown.")
    } catch (error) {
      console.error("[aks-copilot New] aks_copilot_provider: Failed to export session transcript:", error)
      this.postMessage({
        type: "error",
        message: getErrorMessage(error) || "Failed to export session transcript",
      })
    }
  }


  protected async handleResumeSession(sessionID: string, messageID: string, requestID: string): Promise<void> {
    try {
      if (!this.client) throw new Error("Not connected to CLI backend")
      const directory = this.getWorkspaceDirectory(sessionID)
      await this.checkpoints.get(sessionID)
      await this.client.kilocode.resumeSession(
        { sessionID, messageID, directory, snapshotInitialization: this.opts.snapshotInitialization },
        { throwOnError: true },
      )
      this.postMessage({ type: "sessionResumeResult", sessionID, requestID })
    } catch (error) {
      console.error("[aks-copilot New] Failed to resume session:", error)
      this.postMessage({
        type: "sessionResumeResult",
        sessionID,
        requestID,
        error: getErrorMessage(error) || "Failed to resume session",
      })
    }
  }


  protected get permissionCtx(): PermissionContext {
    return {
      client: this.client,
      currentSessionId: this.currentSession?.id,
      trackedSessionIds: this.trackedSessionIds,
      sessionDirectories: this.sessionDirectories,
      extraDirectories: this.opts.worktreeDirectories,
      postMessage: (msg) => this.postMessage(msg),
      getWorkspaceDirectory: (sid) => this.getWorkspaceDirectory(sid),
      recordPermissionDirectory: (id, dir, sid) => this.connectionService.recordPermissionDirectory(id, dir, sid),
      getPermissionDirectory: (id) => this.connectionService.getPermissionDirectory(id),
      getPermissionSession: (id) => this.connectionService.getPermissionSession(id),
      clearPermissionDirectory: (id) => this.connectionService.clearPermissionDirectory(id),
      getPermissionRevision: () => this.connectionService.getPermissionRevision(),
      prunePermissionDirectories: (active, dirs) => this.connectionService.prunePermissionDirectories(active, dirs),
      runPermissionResponse: (id, sid, action) => this.connectionService.runPermissionResponse(id, sid, action),
      isPermissionResponseClaimed: (id) => this.connectionService.isPermissionResponseClaimed(id),
      clearPermissionResponse: (id) => this.connectionService.clearPermissionResponse(id),
    }
  }


  protected async flushPendingPrompts(): Promise<void> {
    while (this.promptRecoveryQueued && this.isWebviewReady) {
      if (!this.client) return
      this.promptRecoveryQueued = false
      await Promise.all([
        fetchAndSendPendingPermissions(this.permissionCtx),
        fetchAndSendPendingQuestions(this.questionCtx),
        fetchAndSendPendingSuggestions(this.questionCtx),
      ])
    }
  }


  public recoverPendingPrompts(): void {
    this.promptRecoveryQueued = true
    if (!this.isWebviewReady) return
    if (!this.client) return
    if (this.promptRecovery) return

    this.promptRecovery = this.flushPendingPrompts().finally(() => {
      this.promptRecovery = null
      if (this.promptRecoveryQueued && this.isWebviewReady && this.client) this.recoverPendingPrompts()
    })
  }


  protected trackOpenSessions(ids: string[]): void {
    const next = new Set(ids)
    for (const id of this.openSessionIds) {
      if (!next.has(id)) this.trackedSessionIds.delete(id)
    }
    this.openSessionIds.clear()
    for (const id of next) {
      this.openSessionIds.add(id)
      this.trackedSessionIds.add(id)
    }
    const now = Date.now()
    for (const [key, session] of this.draftSessions) {
      if (next.has(session.sid) || session.expires <= now) this.draftSessions.delete(key)
    }
    this.registerPresence()
    this.recoverPendingPrompts()
  }


  protected async fetchAndSendBackgroundJobs(sessionID: string, requestID: string): Promise<void> {
    const client = this.client
    if (!client || this.connectionState !== "connected") {
      this.postMessage({ type: "backgroundJobsLoaded", sessionID, requestID, jobs: [], error: "Not connected" })
      return
    }
    try {
      const { data } = await client.kilocode.backgroundJobs(
        { directory: this.getWorkspaceDirectory(sessionID), sessionID },
        { throwOnError: true },
      )
      this.postMessage({ type: "backgroundJobsLoaded", sessionID, requestID, jobs: data })
    } catch (error) {
      console.error("[aks-copilot New] aks_copilot_provider: Failed to fetch background jobs:", error)
      this.postMessage({
        type: "backgroundJobsLoaded",
        sessionID,
        requestID,
        jobs: [],
        error: getErrorMessage(error) || "Failed to fetch background jobs",
      })
    }
  }


  protected handleBoardMessage(message: Record<string, unknown>): Promise<boolean> {
    return Board.handle(message, {
      client: this.connectionState === "connected" ? this.client : null,
      routes: this.opts.routeService,
      projectId: this.opts.projectQualifier?.()?.projectId,
      directories: this.sessionDirectories,
      session: this.currentSession,
      post: (msg) => this.postMessage(msg),
    })
  }


  protected async cancelBackgroundJob(jobID: string, sessionID: string, requestID: string): Promise<void> {
    const client = this.client
    if (!client || this.connectionState !== "connected") {
      this.postMessage({ type: "backgroundJobsLoaded", sessionID, requestID, jobs: [], error: "Not connected" })
      return
    }
    try {
      await client.kilocode.backgroundJob.cancel(
        { jobID, directory: this.getWorkspaceDirectory(sessionID) },
        { throwOnError: true },
      )
      await this.fetchAndSendBackgroundJobs(sessionID, requestID)
    } catch (error) {
      console.error("[aks-copilot New] aks_copilot_provider: Failed to cancel background job:", error)
      this.postMessage({
        type: "backgroundJobsLoaded",
        sessionID,
        requestID,
        jobs: [],
        error: getErrorMessage(error) || "Failed to cancel background job",
      })
    }
  }


  protected async promoteBackgroundJob(jobID: string, sessionID: string): Promise<void> {
    const client = this.client
    if (!client || this.connectionState !== "connected") return
    try {
      await client.kilocode.backgroundJob.promote(
        { jobID, directory: this.getWorkspaceDirectory(sessionID) },
        { throwOnError: true },
      )
    } catch (error) {
      console.error("[aks-copilot New] aks_copilot_provider: Failed to promote background job:", error)
    }
  }


  public canReceiveReviewComments(): boolean {
    return this.webview !== null
  }

  /** Return the Git root used by the Changes panel for a session. */
}
