import { aks_copilot_provider_dispatch_misc_message } from "./provider-dispatch-misc-message"
import * as path from "path"
import * as vscode from "vscode"
import { exportTranscript } from "./export-transcript"
import { watchTelemetryState } from "../services/telemetry"
import { getErrorMessage } from "../aks-copilot-provider-utils"
import { handleSidebarWorktreeMessage } from "./sidebar-worktree"
import { watchFontSizeConfig } from "./font-size"
import { interceptMessage } from "./git-changes-request"
import { watchAutocompleteConfig } from "../services/autocomplete/settings"
import { routeEarlyMessage } from "./early-message"
import { handleModelUsageMessage } from "./model-usage"
import { handleWorkStyleMessage, watchWorkStyleConfig } from "./work-style"
import { isActivity } from "../../webview-ui/src/utils/session-activity"
import type { Agent } from "./provider-external-types"
import type { ProjectRef } from "../agent-manager/project/route"
import { watchIndexingConfig } from "./indexing-settings"
import { watchChatConfig } from "./chat-settings"
import { watchThroughputConfig } from "./throughput-settings"
import { watchAutoApprovalReasonConfig } from "./auto-approval-reason-settings"
import { watchPushFixesConfig } from "./push-fixes-settings"
import { type WebviewMessage } from "./provider-types"

export class aks_copilot_provider_handle_webview_message extends aks_copilot_provider_dispatch_misc_message {
  protected async handleWebviewMessage(message: WebviewMessage): Promise<void> {
    if (this.acknowledge(message)) return
    const intercepted = await interceptMessage(message, {
      workspaceDir: (sid) => this.getWorkspaceDirectory(sid ?? this.currentSession?.id),
      post: (m) => this.postMessage(m),
      error: getErrorMessage,
      before: this.onBeforeMessage,
    })
    if (intercepted === null) return
    message = intercepted

    if (
      await routeEarlyMessage(message, {
        question: this.questionCtx,
        client: this.client,
        connection: this.connectionService,
        dir: this.getWorkspaceDirectory(this.currentSession?.id),
        post: (msg) => this.postMessage(msg),
        browserSettings: () => this.sendBrowserSettings(),
        exportTranscript: (sessionID) => this.handleExportSessionTranscript(sessionID),
        resume: (sessionID, messageID, requestID) => this.handleResumeSession(sessionID, messageID, requestID),
        copy: (text) => vscode.env.clipboard.writeText(text),
        openSessions: (ids) => this.trackOpenSessions(ids),
        activity: (state) => {
          if (!isActivity(state)) return
          this.activity = state
          this.updateTitle()
        },
        speechToTextModels: () => this.fetchAndSendSpeechToTextModels(),
        speechToTextSource: () => this.speechToTextSource(),
        modelUsage: (msg) => handleModelUsageMessage(msg, this.extensionContext, (value) => this.postMessage(value)),
        backgroundJobs: (sessionID, requestID) => this.fetchAndSendBackgroundJobs(sessionID, requestID),
        board: (msg) => this.handleBoardMessage(msg),
        cancelBackgroundJob: (jobID, sessionID, requestID) => this.cancelBackgroundJob(jobID, sessionID, requestID),
        promoteBackgroundJob: (jobID, sessionID) => this.promoteBackgroundJob(jobID, sessionID),
        caffeination: () => void vscode.commands.executeCommand("aks-copilot.new.toggleCaffeination"),
      })
    ) {
      return
    }
    if (this.handleEditorOpenMessage(message)) return
    if (await this.handleAgentManagerSettingsMessage(message)) return
    if (await this.handleAutoCleanupMessage(message)) return
    if (
      await handleWorkStyleMessage({
        message,
        connection: this.connectionService,
        directory: this.getWorkspaceDirectory(this.currentSession?.id),
        post: (msg) => this.postMessage(msg),
      })
    )
      return
    if (
      await handleSidebarWorktreeMessage(message, {
        post: (msg) => this.postMessage(msg),
        openAgentManager: () => vscode.commands.executeCommand("aks-copilot.new.agentManagerOpen"),
        openAdvancedWorktree: () => vscode.commands.executeCommand("aks-copilot.new.agentManager.advancedWorktree"),
        openChanges: (sessionId?: string, turnId?: string) => this.openChanges(sessionId, turnId),
        openProfile: () => vscode.commands.executeCommand("aks-copilot.new.profileButtonClicked"),
        currentSessionId: this.currentSession?.id,
        createWorktree: async (baseBranch, branchName) => {
          await this.createWorktreeHandler?.(baseBranch, branchName)
        },
        continueInWorktree: this.continueInWorktreeHandler ?? undefined,
      })
    ) {
      return
    }
    if (await this.handleModelSelectorExpandedMessage(message)) return
    this.handleWebviewFocusMessage(message)
    this.visibleTaskStreams.handle(message)
    this.handleStreamVisibilityMessage(message)
    if (this.handleChildSyncMessage(message)) return
    if (await this.handleMemoryMessage(message)) return
    if (await this.handleProfileDataMessage(message)) return
    if (this.handleMigrationMessage(message)) return
    if (this.handleNotificationSettingsMessage(message)) return
    if (await this.dispatchSessionMessage(message)) return
    if (await this.dispatchProvidersMessage(message)) return
    if (await this.dispatchConfigMessage(message)) return
    await this.dispatchMiscMessage(message)
  }


  protected setupWebviewMessageHandler(webview: vscode.Webview): void {
    this.webviewMessageDisposable?.dispose()
    this.unsubscribeAcknowledged?.()
    this.unsubscribeAcknowledged = this.connectionService.onSessionAcknowledged((sessionID, eventID) => {
      this.postMessage({ type: "sessionAcknowledged", sessionID, eventID })
    })
    this.setFocusTarget("other")
    this.autocompleteConfigDisposable?.dispose()
    this.autocompleteConfigDisposable = watchAutocompleteConfig((msg) => this.postMessage(msg))
    this.indexingConfigDisposable?.dispose()
    this.indexingConfigDisposable = watchIndexingConfig(() => void this.sendIndexingSettings())
    this.chatConfigDisposable?.dispose()
    this.chatConfigDisposable = watchChatConfig((msg) => this.postMessage(msg))
    this.throughputConfigDisposable?.dispose()
    this.throughputConfigDisposable = watchThroughputConfig((msg) => this.postMessage(msg))
    this.autoApprovalReasonConfigDisposable?.dispose()
    this.autoApprovalReasonConfigDisposable = watchAutoApprovalReasonConfig((msg) => this.postMessage(msg))
    this.pushFixesConfigDisposable?.dispose()
    this.pushFixesConfigDisposable = watchPushFixesConfig((msg) => this.postMessage(msg))
    this.telemetryStateDisposable?.dispose()
    this.telemetryStateDisposable = watchTelemetryState((msg) => this.postMessage(msg))
    this.webviewMessageDisposable = webview.onDidReceiveMessage((message) => this.handleWebviewMessage(message))
    this.webviewMessageDisposable = watchFontSizeConfig((msg) => this.postMessage(msg), this.webviewMessageDisposable)
    this.webviewMessageDisposable = watchWorkStyleConfig((msg) => this.postMessage(msg), this.webviewMessageDisposable)
  }


  protected setSidebarVisible(visible: boolean): void {
    this.setStatsVisible(visible)
    this.setStreamVisibility(visible)
    vscode.commands.executeCommand("setContext", "aks-copilot.new.sidebarVisible", visible)
    if (!visible && this.opts.focusContext) {
      void vscode.commands.executeCommand("setContext", this.opts.focusContext, false)
    }
  }

  /** Resolve a WebviewPanel for displaying aks_copilot in an editor tab. */

  public resolveWebviewView(
    webviewView: vscode.WebviewView,
    _context: vscode.WebviewViewResolveContext,
    _token: vscode.CancellationToken,
  ) {
    this.isWebviewReady = false
    this.view = webviewView
    this.panel = undefined
    this.webview = webviewView.webview

    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [this.extensionUri],
    }

    webviewView.webview.html = this._getHtmlForWebview(webviewView.webview, true)
    this.setupWebviewMessageHandler(webviewView.webview)

    this.setSidebarVisible(webviewView.visible)
    this.visibilityDisposable?.dispose()
    this.visibilityDisposable = webviewView.onDidChangeVisibility(() => {
      this.setSidebarVisible(webviewView.visible)
      this.focusSession(webviewView.visible ? this.contextSessionID : undefined)
    })
    this.initializeConnection()
  }


  public resolveWebviewPanel(panel: vscode.WebviewPanel): void {
    // WebviewPanel can be restored/reloaded; ensure we don't treat it as ready prematurely.
    this.isWebviewReady = false
    this.panel = panel
    this.view = undefined
    this.webview = panel.webview

    panel.webview.options = {
      enableScripts: true,
      localResourceRoots: [this.extensionUri],
    }

    panel.webview.html = this._getHtmlForWebview(panel.webview)

    this.setupWebviewMessageHandler(panel.webview)
    this.viewStateDisposable?.dispose()
    this.viewStateDisposable = this.visibleTaskStreams.bindPanel(panel, () => {
      this.setStatsVisible(panel.visible)
      this.setStreamVisibility(panel.active && panel.visible)
      if (this.opts.disableViewedRegistration) return
      const id = this.contextSessionID
      this.streams.focus(panel.visible ? id : undefined)
      this.connectionService.registerVisible(this.instanceId, panel.visible && id ? [id] : [])
    })
    this.setStatsVisible(panel.visible)
    this.setStreamVisibility(panel.active && panel.visible)
    this.initializeConnection()
  }

  /** Register a session created externally and notify the webview. */

  public trackSession(sessionId: string): void {
    this.trackedSessionIds.add(sessionId)
  }


  public loadMessages(sessionID: string): Promise<void> {
    // Sub-agent viewers share the normal paginated transcript and preserve
    // live deltas that arrive while the initial page is loading.
    return this.handleLoadMessages(sessionID, { preserveStream: true })
  }

  /**
   * Register a directory override for a session (e.g., worktree path).
   * When set, all operations for this session use this directory instead of the workspace root.
   */

  public setSessionDirectory(sessionId: string, directory: string): void {
    const current = this.sessionDirectories.get(sessionId) ?? this.getRootDirectory()
    this.aborts.preserve(sessionId, this.sessionStatusMap.get(sessionId), current)
    this.sessionDirectories.set(sessionId, directory)
  }


  public clearSessionDirectory(sessionId: string): void {
    const current = this.sessionDirectories.get(sessionId) ?? this.getRootDirectory()
    this.aborts.preserve(sessionId, this.sessionStatusMap.get(sessionId), current)
    this.sessionDirectories.delete(sessionId)
    this.owners.delete(sessionId)
  }

  /** Exposes the session→directory map so callers outside the webview can resolve worktree paths. */

  public getSessionDirectories(): ReadonlyMap<string, string> {
    return this.sessionDirectories
  }

  /** Register a project root with the shared Agent Manager route service. */

  public registerProjectRoute(ref: ProjectRef, root: string, generation: number): void {
    this.opts.routeService?.registerProject(ref.projectId, root, generation)
  }

  /** Drop a project and all its session/worktree routes from the route service. */

  public unregisterProjectRoute(projectId: string): void {
    this.opts.routeService?.unregisterProject(projectId)
    for (const [sid, owner] of this.owners) {
      if (owner.project === projectId) this.owners.delete(sid)
    }
  }

  /** Register a worktree directory under a project. */
}
