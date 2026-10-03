import { aks_copilot_provider_fetch_and_send_providers } from "./provider-fetch-and-send-providers"
import * as vscode from "vscode"
import type { Session } from "./provider-external-types"
import { previewSound, testOSNotification } from "../services/attention"
import { FileIgnoreController } from "../services/autocomplete/shims/FileIgnoreController"
import { sessionToWebview, getErrorMessage, loadSessions as loadSessionsUtil, loadMoreSessions as loadMoreSessionsUtil, resolveNewSessionDirectory } from "../aks-copilot-provider-utils"
import { handleRequestMigrationData, handleStartMigration, type MigrationContext, type MigrationSource } from "./handlers/migration"
import type { MigrationSelections } from "../legacy-migration/legacy-types"
import type { Agent } from "./provider-external-types"
import { sandboxSessionMetadata } from "../shared/sandbox-session"

export class aks_copilot_provider_handle_load_sessions extends aks_copilot_provider_fetch_and_send_providers {
  protected async handleLoadSessions(more = false): Promise<void> {
    const revision = ++this.sessionRefreshRevision
    const scope = this.opts.projectQualifier?.()?.projectId
    if (!more && scope !== undefined) this.projectID = undefined
    const ctx = this.getSessionRefreshContext(revision)
    try {
      if (more) {
        await loadMoreSessionsUtil(ctx)
      } else {
        const resolved = await loadSessionsUtil(ctx)
        if (resolved && scope === this.opts.projectQualifier?.()?.projectId) this.projectID = resolved
      }
    } catch (error) {
      console.error("[aks-copilot New] aks_copilot_provider: Failed to load sessions:", error)
      if (!more) {
        this.postMessage({
          type: "error",
          message: getErrorMessage(error) || "Failed to load sessions",
        })
      }
    }
    this.pendingSessionRefresh = ctx.pendingSessionRefresh
  }


  public refreshSessions(): void {
    void this.handleLoadSessions()
  }

  /** Register a listener invoked when a plan follow-up session is adopted. */

  protected get migrationCtx(): MigrationContext {
    return {
      client: this.client,
      extensionContext: this.extensionContext,
      postMessage: (msg) => this.postMessage(msg),
      migrationCache: this.migrationCache,
      refreshSessions: () => this.refreshSessions(),
    }
  }

  // ── Worktree stats polling (sidebar diff badge) ──────────────────

  protected handleMigrationMessage(message: { type: string }): boolean {
    switch (message.type) {
      case "requestMigrationData": {
        const msg = message as unknown as { source: MigrationSource; operationId: string }
        void handleRequestMigrationData(this.migrationCtx, msg.source, msg.operationId)
        break
      }
      case "startMigration": {
        const msg = message as unknown as {
          source: MigrationSource
          operationId: string
          selections: MigrationSelections
        }
        void handleStartMigration(this.migrationCtx, msg.source, msg.operationId, msg.selections)
        break
      }
      default:
        return false
    }
    return true
  }


  protected sendNotificationSettings(): void {
    const attention = vscode.workspace.getConfiguration("aks-copilot.new.attention")
    this.postMessage({
      type: "notificationSettingsLoaded",
      settings: {
        attentionEnabled: attention.get<boolean>("enabled", false),
        attentionNotifications: attention.get<boolean>("notifications", false),
        attentionOSNotifications: attention.get<boolean>("OSNotifications", false),
        attentionSound: attention.get<string>("sound", "default"),
        osNotificationsAvailable: ["win32", "darwin", "linux"].includes(process.platform),
      },
    })
  }


  protected async handleTestOSNotification(): Promise<void> {
    const result = await testOSNotification()
    this.postMessage({ type: "osNotificationTestResult", ...result })
  }


  protected handleNotificationSettingsMessage(message: { type: string; sound?: string }): boolean {
    switch (message.type) {
      case "requestNotificationSettings":
        this.sendNotificationSettings()
        break
      case "testNotification":
        previewSound(message.sound ?? "default")
        break
      case "testOSNotification":
        void this.handleTestOSNotification()
        break
      default:
        return false
    }
    return true
  }


  protected flushPendingKiloModel(): void {
    if (!this.webview || !this.isWebviewReady || !this.client || !this.pendingKiloModel) return

    const pending = this.pendingKiloModel
    this.pendingKiloModel = null
    this.postMessage({ type: "selectKiloModel", ...pending })
  }


  protected trackDirectory(sessionId: string, dir: string) {
    // Agent Manager Local sessions must retain their explicit project root.
    // Removing same-root entries would silently retarget them after switching
    // the panel's active project.
    this.sessionDirectories.set(sessionId, dir)
  }


  protected async resolveSession(sessionID?: string, draftID?: string, context?: string, contextDirectory?: string) {
    if (!this.client) return undefined

    // Agent Manager: consult the shared route service for an exact directory
    // before the legacy sessionDirectories/workspace-root resolution. When a
    // raw session id is ambiguous across projects, refuse to resolve rather
    // than fall back to the active root or a stale single-entry map — share,
    // unshare, send, and other command paths route through here. A project
    // qualifier (when configured) disambiguates to the exact directory.
    let routedDir: string | null | undefined = undefined
    if (sessionID) {
      routedDir = this.routeSessionDirectory(sessionID)
      if (routedDir === null) {
        throw new Error(
          `Session ${sessionID} is ambiguous across projects; cannot resolve a directory without a project qualifier.`,
        )
      }
    }

    const dir =
      routedDir ??
      resolveNewSessionDirectory({
        sessionID,
        currentSessionID: this.currentSession?.id,
        contextSessionID: this.contextSessionID,
        agentManagerContext: context,
        contextDirectory,
        sessionDirectories: this.sessionDirectories,
        workspaceDirectory: this.getRootDirectory(),
      })

    const key = `${draftID ?? context ?? "new"}\0${dir}`
    const now = Date.now()
    for (const [draft, session] of this.draftSessions) {
      if (session.expires <= now) this.draftSessions.delete(draft)
    }
    if (!sessionID && draftID) {
      const resolved = this.draftSessions.get(key)
      if (resolved) {
        this.trackedSessionIds.add(resolved.sid)
        return { sid: resolved.sid, dir: resolved.dir }
      }
    }

    if (!sessionID && (draftID || !this.currentSession)) {
      const pending = this.sessionCreations.get(key)
      if (pending) return pending
      if (draftID) this.creatingDrafts.add(draftID)
      const creation = (async () => {
        const metadata = await sandboxSessionMetadata()
        const { data: session } = await this.client!.session.create(
          { directory: dir, platform: this.opts.platform, metadata },
          { throwOnError: true },
        )
        if (draftID && this.closedDrafts.delete(draftID)) {
          await this.client!.session.delete({ sessionID: session.id, directory: dir }, { throwOnError: true })
          return undefined
        }
        this.stopCurrentSessionProcesses(session.id)
        this.setCurrentSession(session)
        this.contextSessionID = session.id
        this.focusSession(session.id)
        this.trackDirectory(session.id, dir)
        this.trackedSessionIds.add(session.id)
        this.postMessage({
          type: "sessionCreated",
          projectId: this.opts.projectQualifier?.()?.projectId,
          session: this.sessionToWebview(session),
          draftID,
        })
        const resolved = { sid: session.id, dir }
        if (draftID) this.draftSessions.set(key, { ...resolved, expires: Date.now() + 60_000 })
        return resolved
      })().finally(() => {
        this.sessionCreations.delete(key)
        if (draftID) this.creatingDrafts.delete(draftID)
      })
      this.sessionCreations.set(key, creation)
      return creation
    }

    const sid = sessionID || this.currentSession?.id
    if (!sid) throw new Error("No session available")
    this.trackedSessionIds.add(sid)
    return { sid, dir }
  }

  /** Drafts closed while their backend session is being created or submitted. */

  protected async getIgnoreController(workspaceDir: string): Promise<FileIgnoreController> {
    if (this.ignoreController && this.ignoreControllerDir === workspaceDir) {
      return this.ignoreController
    }
    const controller = new FileIgnoreController(workspaceDir)
    await controller.initialize()
    this.ignoreController = controller
    this.ignoreControllerDir = workspaceDir
    return controller
  }

}
