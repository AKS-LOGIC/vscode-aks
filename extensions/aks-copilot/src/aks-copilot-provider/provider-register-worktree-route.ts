import { aks_copilot_provider_handle_webview_message } from "./provider-handle-webview-message"
import * as vscode from "vscode"
import type { Session } from "./provider-external-types"
import { getErrorMessage } from "../aks-copilot-provider-utils"
import { retry } from "../services/cli-backend/retry"
import { disposeGitChangesTarget } from "./git-changes-target"
import { clearNetworkWaits } from "./network"
import type { Agent } from "./provider-external-types"
import type { SessionRef, WorktreeRef } from "../agent-manager/project/route"

export class aks_copilot_provider_register_worktree_route extends aks_copilot_provider_handle_webview_message {
  public registerWorktreeRoute(ref: WorktreeRef, directory: string, generation: number): void {
    this.opts.routeService?.registerWorktree(ref, directory, generation)
  }

  /** Register a session directory under a project (exact routing). */

  public registerSessionRoute(ref: SessionRef, directory: string, generation: number): void {
    this.opts.routeService?.registerSession(ref, directory, generation)
  }

  /** Drop one session route, keeping the raw ambiguity index consistent. */

  public unregisterSessionRoute(ref: SessionRef): void {
    this.opts.routeService?.unregisterSession(ref)
  }

  /** Whether a raw session id is known to be ambiguous across projects. */

  public routeSessionDirectoryFor(ref: SessionRef): string | undefined {
    return this.opts.routeService?.trySessionDirectoryFor(ref)
  }


  public async getSessionInfo(sessionId: string): Promise<Session | undefined> {
    await this.initializeConnection()
    const client = this.client
    if (!client) return
    // Agent Manager: never query an ambiguous raw session id against the
    // active root. The same id may exist in two projects, and the
    // sessionDirectories map can only hold one entry per raw id, so falling
    // back to the active root would silently resolve the wrong project's
    // session. Require an exact route (qualified or unambiguous) instead.
    const routed = this.routeSessionDirectory(sessionId)
    if (routed === null) return undefined
    const directory = routed ?? this.getWorkspaceDirectory(sessionId)
    return retry(() => client.session.get({ sessionID: sessionId, directory }, { throwOnError: true }))
      .then((result) => result.data)
      .catch((error: unknown) => {
        console.warn("[aks-copilot New] aks_copilot_provider: Failed to resolve managed session:", error)
        return undefined
      })
  }

  /** Return the currently active session ID, if any. */

  public getCurrentSessionId(): string | undefined {
    return this.currentSession?.id ?? undefined
  }


  public getSessionGitDirectory(sessionId: string): string | undefined {
    return this.sessionGitDirectories.get(sessionId)
  }

  /**
   * Re-fetch and send the full session list to the webview.
   * Called by AgentManagerProvider after worktree recovery completes.
   */

  public onFollowupAdopted(cb: (session: Session, directory: string) => void): void {
    this.followupListeners.push(cb)
  }

  /** Recover permission/question prompts after sessions and directories are tracked. */

  public openCloudSession(sessionId: string): void {
    this.postMessage({ type: "openCloudSession", sessionId })
  }


  public rememberSession(sessionID: string, directory?: string): void {
    if (directory) this.sessionDirectories.set(sessionID, directory)
  }


  public waitForReady(): Promise<void> {
    if (this.isWebviewReady && this.webview) return Promise.resolve()
    const deferred = Promise.withResolvers<void>()
    this.readyResolvers.push(deferred.resolve)
    return deferred.promise
  }
  /** Post a message to the webview. Public so toolbar button commands can send messages. */

  public async openSession(sessionID: string, directory?: string): Promise<void> {
    this.rememberSession(sessionID, directory)
    await this.waitForReady()
    this.postMessage({ type: "openSession", sessionID })
  }


  public selectKiloModel(modelID?: string, agent?: string): void {
    if (!modelID && !agent) return
    this.pendingKiloModel = { ...(modelID && { modelID }), ...(agent && { agent }) }
    this.flushPendingKiloModel()
  }


  public setContinueInWorktreeHandler(
    handler: (sessionId: string, progress: (status: string, detail?: string, error?: string) => void) => Promise<void>,
  ): void {
    this.continueInWorktreeHandler = handler
  }


  public setCreateWorktreeHandler(handler: (baseBranch?: string, branchName?: string) => Promise<void>): void {
    this.createWorktreeHandler = handler
  }


  public attachToWebview(
    webview: vscode.Webview,
    options?: { onBeforeMessage?: (msg: Record<string, unknown>) => Promise<Record<string, unknown> | null> },
  ): void {
    this.isWebviewReady = false
    this.webview = webview
    if (!this.autoApproveBridge) this.onBeforeMessage = options?.onBeforeMessage ?? null
    this.setupWebviewMessageHandler(webview)
    this.initializeConnection()
  }


  public acknowledgeDraft(draftID: string, sessionID: string): void {
    for (const [k, v] of this.draftSessions) {
      if (v.sid === sessionID) {
        this.draftSessions.delete(k)
        break
      }
    }
    this.closedDrafts.delete(draftID)
  }


  public async abortSessions(ids: readonly string[]): Promise<void> {
    const sessions = [...new Set(ids)]
    const targets = new Set(sessions.filter((sid) => !sid.startsWith("pending:")))
    for (const draft of sessions.filter((sid) => sid.startsWith("pending:"))) {
      let sid: string | undefined
      for (const [k, v] of this.draftSessions) {
        if (k.startsWith(`${draft}\0`)) {
          sid = v.sid
          break
        }
      }
      if (!sid && !this.creatingDrafts.has(draft)) continue
      this.closedDrafts.add(draft)
      if (sid) targets.add(sid)
    }
    await Promise.all([...targets].map((sid) => this.stopSession(sid)))
  }


  async reload(): Promise<void> {
    return this.handleReload()
  }


  public async showMemory(sessionID?: string): Promise<void> {
    await this.memory.show(sessionID ?? this.currentSession?.id)
  }


  public async toggleMemory(sessionID?: string): Promise<void> {
    try {
      const operation = await this.memory.toggle(sessionID ?? this.currentSession?.id)
      if (operation) {
        void vscode.window.showInformationMessage(`Project memory ${operation === "enable" ? "enabled" : "disabled"}.`)
      }
    } catch (error) {
      console.error("[aks-copilot New] aks_copilot_provider: Failed to toggle memory:", error)
      void vscode.window.showErrorMessage(getErrorMessage(error) || "Failed to toggle memory")
    }
  }


  dispose(): void {
    if (this.opts.focusContext) {
      void vscode.commands.executeCommand("setContext", this.opts.focusContext, false)
    }
    this.setFocusTarget("other")
    this.latch?.dispose()
    this.latch = undefined
    this.unsubscribeRemote?.()
    this.streams.focus(undefined)
    this.connectionService.unregisterVisible(this.instanceId)
    this.connectionService.unregisterAttached(this.instanceId)
    this.setStatsVisible(false)
    this.statsGitOps?.dispose()
    this.unsubscribeEvent?.()
    this.unsubscribeState?.()
    this.unsubscribeNotificationDismiss?.()
    this.unsubscribeLanguageChange?.()
    this.unsubscribeProfileChange?.()
    this.unsubscribeFavoritesChange?.()
    this.unsubscribeModelSelectorExpanded?.()
    this.unsubscribeClearPendingPrompts?.()
    this.unsubscribeDirectoryProvider?.()
    this.unsubscribeSandboxPreference?.()
    this.unsubscribeAcknowledged?.()
    this.viewStateDisposable?.dispose()
    this.visibilityDisposable?.dispose()
    this.webviewMessageDisposable?.dispose()
    this.autocompleteConfigDisposable?.dispose()
    this.indexingConfigDisposable?.dispose()
    this.chatConfigDisposable?.dispose()
    this.throughputConfigDisposable?.dispose()
    this.autoApprovalReasonConfigDisposable?.dispose()
    this.pushFixesConfigDisposable?.dispose()
    this.telemetryStateDisposable?.dispose()
    this.autoApproveBridge?.dispose()
    this.marketplace.dispose()
    this.visibleTaskStreams.clear()
    this.inputs.dispose()
    this.streams.dispose()
    this.isWebviewReady = false
    this.webview = null
    // Release any waitForReady() awaiters so their callers don't hang after disposal.
    this.readyResolvers.splice(0).forEach((r) => r())
    this.promptRecoveryQueued = false
    clearNetworkWaits(this.trackedSessionIds)
    this.trackedSessionIds.clear()
    this.removedSessionIds.clear()
    this.openSessionIds.clear()
    this.syncedChildSessions.clear()
    this.inspectorSessionIds.clear()
    this.draftSessions.clear()
    this.sessionDirectories.clear()
    this.owners.clear()
    this.anacondaDesktop.dispose()
    this.aborts.clear()
    this.requests.clear()
    this.epochs.clear()
    this.sessionStatusMap.clear()
    this.wakeupSessions.clear()
    this.ignoreController?.dispose()
    this.chatAutocomplete?.dispose()
    disposeGitChangesTarget()
  }
}
