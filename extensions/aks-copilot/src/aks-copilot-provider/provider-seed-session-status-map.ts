import { aks_copilot_provider_start_stats_polling } from "./provider-start-stats-polling"
import * as vscode from "vscode"
import { buildWebviewHtml, isCursorHost } from "../utils"
import { pushTelemetryState } from "../services/telemetry"
import { seedSessionStatuses, seedSessionWakeups } from "../session-status"
import { retry } from "../services/cli-backend/retry"
import type { Agent } from "./provider-external-types"
import { indexingConsentStore, registeredProjects } from "../indexing-consent"
import { buildIndexingSettingsMessage } from "./indexing-settings"

export class aks_copilot_provider_seed_session_status_map extends aks_copilot_provider_start_stats_polling {
  protected async seedSessionStatusMap(reconcile = true): Promise<void> {
    if (!this.client || this.connectionState !== "connected") return
    const client = this.client
    // Status snapshots are directory-scoped, including sessions in inactive projects.
    const dirs = new Set([
      this.getWorkspaceDirectory(),
      ...(this.opts.worktreeDirectories?.() ?? []),
      ...this.sessionDirectories.values(),
      ...[...this.owners.values()].map((owner) => owner.dir),
      ...[...this.trackedSessionIds].map((id) => this.getWorkspaceDirectory(id)),
    ])
    await Promise.all(
      [...dirs].map(async (dir) => {
        const epoch = this.epoch
        const request = this.begin(dir)
        await seedSessionStatuses(
          client,
          dir,
          this.sessionStatusMap,
          (message) => this.postMessage(message),
          reconcile,
          (sessionID, status) =>
            (this.isCurrentProjectDirectory(dir) || this.owned(sessionID, dir)) &&
            this.latest(dir, request) &&
            this.accept(sessionID, status, dir, epoch),
        )
      }),
    )
  }


  protected async seedSessionWakeups(): Promise<void> {
    if (!this.client || this.connectionState !== "connected") return
    if (this.wakeupSeeding) return
    this.wakeupSeeding = true
    // Snapshot before the awaits and record live events that arrive while the
    // seed requests are in flight: they are newer than the responses, so they
    // override both the snapshot and `seen` below.
    const before = new Set(this.wakeupSessions)
    this.wakeupLive = new Map()
    try {
      const { seen, complete } = await seedSessionWakeups(
        this.client,
        this.connectionService.getKnownDirectories(),
        (message) => this.postMessage(message),
        (sessionID) => !this.removedSessionIds.has(sessionID),
      )
      // Only reconcile when every directory answered. A failed directory is
      // absent from `seen`, so clearing on a partial result would drop valid
      // wakeups for that directory's sessions.
      if (complete) {
        const live = this.wakeupLive
        const next = new Set(seen)
        for (const [sessionID, pending] of live) {
          if (pending > 0) next.add(sessionID)
          else next.delete(sessionID)
        }
        // A wakeup that fired or was cancelled while disconnected is absent
        // from the seed response, so clear any session the previous seed saw
        // that no live event has since updated. A session scheduled during the
        // seed is absent from `seen` but present in `live`, so it survives.
        for (const sessionID of before) {
          if (!seen.has(sessionID) && !live.has(sessionID))
            this.postMessage({ type: "sessionWakeup", sessionID, pending: 0 })
        }
        this.wakeupSessions = next
      } else {
        // Keep tracking sessions from failed directories so a later complete
        // seed can still reconcile them.
        this.wakeupSessions = new Set([...this.wakeupSessions, ...seen])
      }
    } catch (error) {
      console.error("[aks-copilot New] aks_copilot_provider: Failed to seed session wakeups:", error)
    } finally {
      this.wakeupSeeding = false
    }
  }

  /**
   * Fetch the latest merged config and push it as configUpdated.
   * Called when global.config.updated SSE fires (config changed without a full dispose).
   */

  protected async syncWebviewState(reason: string): Promise<void> {
    const serverInfo = this.connectionService.getServerInfo()
    console.log("[aks-copilot New] aks_copilot_provider: 🔄 syncWebviewState()", {
      reason,
      isWebviewReady: this.isWebviewReady,
      connectionState: this.connectionState,
      hasClient: !!this.client,
      hasServerInfo: !!serverInfo,
    })

    if (!this.isWebviewReady) {
      console.log("[aks-copilot New] aks_copilot_provider: ⏭️ syncWebviewState skipped (webview not ready)")
      return
    }

    // Always push connection state first so the UI can render appropriately.
    this.postConnectionState()
    pushTelemetryState((m) => this.postMessage(m))

    // Re-send ready so the webview can recover after refresh.
    if (serverInfo) {
      const langConfig = vscode.workspace.getConfiguration("aks-copilot.new")
      this.postMessage({
        type: "ready",
        serverInfo,
        extensionVersion: this.extensionVersion,
        vscodeLanguage: vscode.env.language,
        languageOverride: langConfig.get<string>("language"),
        workspaceDirectory: this.getProjectDirectory(this.currentSession?.id),
      })
    }

    // Always attempt to fetch+push profile when connected.
    // Profile returns 401 when user isn't logged into aks_copilot Gateway — that's expected.
    // Use fire-and-forget (no throwOnError) to match old getProfile() which returned null on error.
    if (this.connectionState === "connected" && this.client) {
      console.log("[aks-copilot New] aks_copilot_provider: 👤 syncWebviewState fetching profile...")
      const profileResult = await retry(() => this.client!.kilo.profile())
      const profileData = profileResult.data ?? null
      console.log("[aks-copilot New] aks_copilot_provider: 👤 syncWebviewState profile:", profileData ? "received" : "null")
      this.postMessage({
        type: "profileData",
        data: profileData,
      })

      if (this.currentSession) {
        this.refreshSessionDetails(this.currentSession.id, this.getWorkspaceDirectory(this.currentSession.id))
      }

      // Re-send cached worktree stats and git status after webview reload.
      if (this.cachedStats) this.postMessage(this.cachedStats)
      this.postMessage({ type: "gitStatus", repo: this.cachedGitRepo })

      void this.seedSessionStatusMap()
      void this.seedSessionWakeups()

      this.sendRemoteStatus()
    }
  }


  protected _getHtmlForWebview(webview: vscode.Webview, sidebar = false): string {
    return buildWebviewHtml(webview, {
      // The rail follows the physical workbench edge. RTL text direction must not move it between chat and code.
      sidebar: sidebar
        ? vscode.workspace.getConfiguration("workbench").get("sideBar.location") === "right"
          ? "right"
          : "left"
        : undefined,
      scriptUri: webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, "dist", "webview.js")),
      styleUri: webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, "dist", "webview.css")),
      iconsBaseUri: webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, "assets", "icons")),
      workerUri: webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, "dist", "shiki-worker.js")),
      title: "aks-copilot",
      port: this.connectionService.getServerInfo()?.port,
      extraStyles: `.container { height: 100vh; }`,
      // Dedicated single-purpose panels (Settings, Profile, Sub-Agent Viewer)
      // never show the bar. Sidebar and "Open in Tab" only need it in Cursor —
      // VS Code's native toolbar (restored in package.json) works everywhere.
      topBar: this.opts.hideTopBar !== true && isCursorHost(),
      topBarSurface: this.opts.topBarSurface === "tab" ? "tab_title" : "sidebar_title",
      agentManagerSettings: this.opts.agentManagerSettings !== undefined,
    })
  }


  protected setFocusTarget(target: "prompt" | "mainTerminal" | "sideTerminal" | "other"): void {
    const contexts = this.opts.focusTargetContext
    if (!contexts) return
    void vscode.commands.executeCommand("setContext", contexts.prompt, target === "prompt")
    void vscode.commands.executeCommand("setContext", contexts.mainTerminal, target === "mainTerminal")
    void vscode.commands.executeCommand("setContext", contexts.sideTerminal, target === "sideTerminal")
  }


  protected async sendIndexingSettings(projectId?: string) {
    if (!this.extensionContext) {
      this.postMessage(buildIndexingSettingsMessage())
      return undefined
    }
    const request = ++this.indexingSettingsRequest
    const store = indexingConsentStore(this.extensionContext)
    const projects = await store.list(this.getRootDirectory(), registeredProjects(this.extensionContext))
    if (request !== this.indexingSettingsRequest) return undefined
    const id = projects.some((project) => project.id === projectId)
      ? projectId
      : projects.some((project) => project.id === this.indexingProjectId)
        ? this.indexingProjectId
        : projects[0]?.id
    this.indexingProjectId = id
    this.postMessage(buildIndexingSettingsMessage(id ? store.enabled(id) : false, projects, id))
    return projects.find((project) => project.id === id)
  }


  protected acknowledge(message: Record<string, unknown>): boolean {
    if (message.type !== "acknowledgeSession") return false
    if (typeof message.sessionID === "string" && typeof message.eventID === "string") {
      this.connectionService.notifySessionAcknowledged(message.sessionID, message.eventID)
    }
    return true
  }


  protected get questionCtx() {
    return {
      client: this.client,
      currentSessionId: this.currentSession?.id,
      trackedSessionIds: this.trackedSessionIds,
      sessionDirectories: this.sessionDirectories,
      extraDirectories: this.opts.worktreeDirectories,
      postMessage: (msg: unknown) => this.postMessage(msg),
      getWorkspaceDirectory: (sid?: string) => this.getWorkspaceDirectory(sid),
      recordQuestionDirectory: (id: string, dir: string) => this.connectionService.recordQuestionDirectory(id, dir),
      getQuestionDirectory: (id: string) => this.connectionService.getQuestionDirectory(id),
      clearQuestionDirectory: (id: string) => this.connectionService.clearQuestionDirectory(id),
      getQuestionRevision: () => this.connectionService.getQuestionRevision(),
      pruneQuestionDirectories: (active: Set<string>, dirs: Set<string>) =>
        this.connectionService.pruneQuestionDirectories(active, dirs),
    }
  }

  // Cloud session handlers extracted to aks-copilot-provider/handlers/cloud-session.ts

}
