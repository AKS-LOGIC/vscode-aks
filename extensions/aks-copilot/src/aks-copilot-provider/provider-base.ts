import * as vscode from "vscode"
import type { aks_copilot_client, ProviderUsage, Session, SessionStatus, Config } from "./provider-external-types"
import { MaxCostNudge } from "./provider-external-types"
import { type aks_copilot_connection_service } from "../services/cli-backend"
import { FileIgnoreController } from "../services/autocomplete/shims/FileIgnoreController"
import { ChatTextAreaAutocomplete } from "../services/autocomplete/chat-autocomplete/ChatTextAreaAutocomplete"
import { TelemetryProxy } from "../services/telemetry"
import { MessageConfirmation, resolveWorkspaceDirectory, SessionStreamScheduler } from "../aks-copilot-provider-utils"
import { GitOps } from "../agent-manager/GitOps"
import { GitStatsPoller } from "../agent-manager/GitStatsPoller"
import { MarketplaceService } from "../services/marketplace"
import type { RemoteStatusService } from "../services/RemoteStatusService"
import { resolveProjectDirectory } from "../project-directory"
import { retry } from "../services/cli-backend/retry"
import { ToolInputStream } from "./tool-input-stream"
import { type Followup } from "./followup-session"
import { createSessionPageState } from "./session-page"
import { type NotificationsMessage } from "./notifications"
import { VisibleTaskStreams } from "./visible-task-streams"
import { SessionAbort } from "./abort"
import { retryable, backoff } from "../util/retry"
import { type MigrationContext } from "./handlers/migration"
import { type Activity } from "../../webview-ui/src/utils/session-activity"
import { aks_copilot_provider_memory } from "./memory"
import type { StoredProviderKey } from "../provider-actions"
import { AnacondaDesktopBridge } from "../anaconda-desktop/bridge"
import type { Agent } from "./provider-external-types"
import { createAutoApproveBridge } from "./auto-approve"
import type { aks_copilot_provider_options } from "./options"
import { watchRestore } from "./prompt-focus"
import type { SessionRef } from "../agent-manager/project/route"
import { ConfigBindings } from "./config-bindings"
import { withGlobalSpeechToTextMessage, type ReviewCommentsHandler } from "./provider-types"

export class aks_copilot_provider_base {
  public static readonly viewType = "aks-copilot.SidebarProvider"

  protected readonly instanceId = crypto.randomUUID()


  protected webview: vscode.Webview | null = null

  protected currentSession: Session | null = null
  /** Remembers the last selected session so /new can stay in the same worktree after clearSession. */

  protected contextSessionID: string | undefined

  protected connectionState: "connecting" | "connected" | "disconnected" | "error" = "connecting"

  protected connectionGeneration = 0

  protected loginAttempt = 0

  protected isWebviewReady = false

  protected readonly extensionVersion =
    vscode.extensions.getExtension("aks-copilot.aks-copilot")?.packageJSON?.version ?? "unknown"

  protected cachedProvidersMessage: unknown = null
  /**
   * Provider API keys retained extension-side for authenticated model
   * fetches (#10139). Keys are stripped before provider data reaches the
   * webview, so fetch requests for an existing provider carry a providerID
   * and the key is resolved here. Refreshed on every provider fetch.
   */

  protected storedProviderKeys: Record<string, StoredProviderKey> = {}
  /** Coalesce provider refreshes — at most one follow-up rerun when a request lands mid-flight. */

  protected providersRefresh: Promise<void> | null = null

  protected providersQueued = false

  protected providersRetry = false

  protected providersGeneration = 0

  protected sandboxRevision = 0

  protected cachedAgentsMessage: unknown = null
  /** Cached skillsLoaded payload so requestSkills can be served before client is ready */

  protected cachedSkillsMessage: unknown = null
  /** Cached commandsLoaded payload so requestCommands can be served before client is ready */

  protected cachedCommandsMessage: unknown = null
  /** Cached configLoaded payload so requestConfig can be served before client is ready */

  protected cachedConfigMessage: unknown = null

  protected readonly configBindings = new ConfigBindings()

  protected cachedGlobalConfig: Config | null = null
  /** Cached indexingStatusLoaded payload so requestIndexingStatus can be served before client is ready */

  protected cachedIndexingStatusMessage: unknown = null
  /** Cached kiloEmbeddingModelsLoaded payload so requestKiloEmbeddingModels is resilient offline. */

  protected cachedKiloEmbeddingModelsMessage: unknown = null
  /** Cached imageModelsLoaded payload so requestImageModels is resilient offline. */

  protected cachedImageModelsMessage: unknown = null
  /** Cached mcpStatusLoaded payload so requestMcpStatus can be served before client is ready */

  protected cachedMcpStatusMessage: unknown = null
  /** Ref-count of in-flight handleUpdateConfig calls; prevents fetchAndSendConfig from sending stale data */

  protected pending = 0

  protected configWarningsShown = false
  /** Cached notificationsLoaded payload */

  protected cachedNotificationsMessage: NotificationsMessage | null = null
  /** Cached provider usage payload for profile view remounts and temporary disconnects. */

  protected cachedProviderUsageMessage: { type: "providerUsageLoaded"; data: ProviderUsage } | null = null

  protected providerUsageGeneration = 0

  protected pendingKiloModel: { modelID?: string; agent?: string } | null = null

  protected pendingReviewComments: { comments: unknown[]; autoSend: boolean; sessionID?: string }[] = []

  protected reviewCommentsHandler: ReviewCommentsHandler | undefined

  protected readyResolvers: (() => void)[] = []

  protected promptRecoveryQueued = false

  protected promptRecovery: Promise<void> | null = null

  protected trackedSessionIds: Set<string> = new Set()

  protected readonly removedSessionIds = new Set<string>()

  protected readonly openSessionIds = new Set<string>()

  protected modelUsageSessionIds: Set<string> = new Set()

  protected syncedChildSessions: Set<string> = new Set()

  protected readonly inspectorSessionIds = new Set<string>()

  protected readonly checkpoints = new Map<string, Promise<void>>()

  protected readonly sessionCreations = new Map<string, Promise<{ sid: string; dir: string } | undefined>>()

  protected readonly draftSessions = new Map<string, { sid: string; dir: string; expires: number }>()

  protected readonly sandboxTransitions = new Map<string, Promise<void>>()

  protected readonly revisions = new Map<string, { id: string; seq: number }>()

  protected readonly refreshes = new Map<string, number>()

  protected readonly anacondaDesktop = new AnacondaDesktopBridge()

  protected sessionStatusMap = new Map<string, SessionStatus["type"]>() // Latest status used for destructive config warnings.

  protected wakeupSessions = new Set<string>() // Sessions with a pending wakeup at the last seed.

  protected wakeupSeeding = false // In-flight guard so concurrent transitions share one seed.

  protected wakeupLive = new Map<string, number>() // Live pending counts seen during an in-flight seed.

  protected activity: Activity = "idle"

  protected active = false

  protected caption: string | undefined

  protected readonly epochs = new Map<string, Map<string, number>>()

  protected readonly requests = new Map<string, number>()

  protected epoch = 0

  protected sessionDirectories = new Map<string, string>() // Per-session directory overrides, such as Agent Manager worktrees.

  protected readonly owners = new Map<string, { dir: string; project: string }>()

  protected sessionGitDirectories = new Map<string, string>() // Stable Git root resolved for each session.

  protected sessionGitRecoveries = new Set<string>() // Sessions whose older history was scanned for a Git root.

  protected readonly aborts = new SessionAbort()

  protected projectID: string | undefined // Current workspace project ID used to filter sessions.

  protected loadMessagesAbort: AbortController | null = null // Current load request cancellation.

  protected lastReconciledAt = new Map<string, number>() // Per-session focus-mode reconcile timestamp.

  protected pendingSessionRefresh = false // Refresh requested before the client is ready.

  protected readonly streams = new SessionStreamScheduler((msg) => this.postMessage(msg))

  protected readonly inputs = new ToolInputStream((msg) => this.streams.push(msg))

  protected readonly visibleTaskStreams = new VisibleTaskStreams((id, visible) => this.streams.setVisible(id, visible))

  protected readonly confirmations = new MessageConfirmation()

  protected readonly costs = new MaxCostNudge()

  protected readonly activeAlerts = new Map<string, number>() // sid -> limit currently shown in UI

  protected readonly memory = new aks_copilot_provider_memory({
    client: () => this.client ?? undefined,
    session: () => this.currentSession ?? undefined,
    // Honor disabled project scope (null in a multi-root panel): no workspace fallback,
    // so memory operations never silently target an arbitrary folder.
    dir: (sessionID) => this.getProjectDirectory(sessionID),
    post: (message) => this.postMessage(message),
  })

  protected unsubscribeEvent: (() => void) | null = null

  protected unsubscribeState: (() => void) | null = null

  protected migrationCache: MigrationContext["migrationCache"] = new Map()

  protected unsubscribeNotificationDismiss: (() => void) | null = null

  protected unsubscribeAcknowledged: (() => void) | null = null

  protected unsubscribeLanguageChange: (() => void) | null = null

  protected unsubscribeProfileChange: (() => void) | null = null

  protected unsubscribeFavoritesChange: (() => void) | null = null

  protected unsubscribeModelSelectorExpanded: (() => void) | null = null

  protected unsubscribeClearPendingPrompts: (() => void) | null = null

  protected unsubscribeDirectoryProvider: (() => void) | null = null

  protected unsubscribeSandboxPreference: (() => void) | null = null

  protected initConnectionPromise: Promise<void> | null = null

  protected webviewMessageDisposable: vscode.Disposable | null = null

  protected autocompleteConfigDisposable: vscode.Disposable | null = null

  protected indexingConfigDisposable: vscode.Disposable | null = null

  protected chatConfigDisposable: vscode.Disposable | null = null

  protected throughputConfigDisposable: vscode.Disposable | null = null

  protected autoApprovalReasonConfigDisposable: vscode.Disposable | null = null

  protected pushFixesConfigDisposable: vscode.Disposable | null = null

  protected telemetryStateDisposable: vscode.Disposable | null = null

  protected viewStateDisposable: vscode.Disposable | null = null

  protected visibilityDisposable: vscode.Disposable | null = null

  protected view: vscode.WebviewView | undefined

  protected panel: vscode.WebviewPanel | undefined

  protected latch: ReturnType<typeof watchRestore> | undefined

  protected autoApproveBridge: ReturnType<typeof createAutoApproveBridge> | null = null

  protected readonly marketplace = new MarketplaceService()


  protected ignoreController: FileIgnoreController | null = null

  protected ignoreControllerDir: string | null = null

  protected chatAutocomplete: ChatTextAreaAutocomplete | null = null

  protected projectDirectory: string | null | undefined

  protected settingsGeneration = 0

  protected indexingProjectId: string | undefined

  protected indexingSettingsRequest = 0

  protected indexingStatusRequest = 0

  protected indexingTarget?: { source: string; directory: string; projectId?: string }

  protected slimEditMetadata = true


  protected pendingFollowup: Followup | null = null

  protected followupListeners: Array<(session: Session, directory: string) => void> = []

  protected statsPoller: GitStatsPoller | null = null

  protected statsGitOps: GitOps | null = null

  protected statsVisible = true

  protected cachedStats: unknown = null

  protected cachedGitRepo = false

  protected cachedGitDirectory: string | undefined

  protected gitStatusRevision = 0

  protected sessionRefreshRevision = 0

  protected sessionPages = createSessionPageState()


  protected onBeforeMessage: ((msg: Record<string, unknown>) => Promise<Record<string, unknown> | null>) | null = null


  protected continueInWorktreeHandler:
    | ((sessionId: string, progress: (status: string, detail?: string, error?: string) => void) => Promise<void>)
    | null = null


  protected createWorktreeHandler: ((baseBranch?: string, branchName?: string) => Promise<void>) | null = null


  protected diffVirtualProvider: import("../DiffVirtualProvider").DiffVirtualProvider | undefined

  protected diffViewerProvider: import("../diff/DiffViewerProvider").DiffViewerProvider | undefined

  protected documentViewerProvider: import("../DocumentViewerProvider").DocumentViewerProvider | undefined

  protected remoteService: RemoteStatusService | null = null

  protected unsubscribeRemote: (() => void) | null = null


  protected speechToTextSeq = 0


  protected closedDrafts = new Set<string>()

  protected creatingDrafts = new Set<string>()

  /** Abort controllers for active retry loops, keyed by session ID */

  protected retryAbortControllers = new Map<string, AbortController>()

  /** Execute an SDK call with visible exponential backoff for retryable HTTP errors. */

  getTelemetryProperties(): Record<string, unknown> {
    return {
      appName: "aks-copilot",
      appVersion: this.extensionVersion,
      platform: "vscode",
      editorName: vscode.env.appName,
      vscodeVersion: vscode.version,
      machineId: vscode.env.machineId,
      vscodeIsTelemetryEnabled: vscode.env.isTelemetryEnabled,
    }
  }

  /**
   * Convenience getter that returns the shared SDK aks_copilot_client or null if not yet connected.
   * Preserves the existing null-check pattern used throughout handler methods.
   */

  protected get client(): aks_copilot_client | null {
    try {
      return this.connectionService.getClient()
    } catch {
      return null
    }
  }


  protected revealHost(): void {
    if (this.view?.visible) {
      this.view.show()
      return
    }
    if (this.panel?.visible) this.panel.reveal(this.panel.viewColumn)
  }


  public postMessage(message: unknown): void {
    const payload = withGlobalSpeechToTextMessage(message)
    if (!this.webview) {
      const type =
        typeof payload === "object" &&
        payload !== null &&
        "type" in payload &&
        typeof (payload as { type?: unknown }).type === "string"
          ? (payload as { type: string }).type
          : "<unknown>"
      console.warn("[aks-copilot New] aks_copilot_provider: ⚠️ postMessage dropped (no webview)", { type })
      return
    }

    void this.webview.postMessage(payload).then(undefined, (error) => {
      console.error("[aks-copilot New] aks_copilot_provider: ❌ postMessage failed", error)
    })
  }


  protected getWorkspaceDirectory(sessionId?: string): string {
    const routed = this.routeSessionDirectory(sessionId ?? undefined)
    // Ambiguous ids degrade to the legacy resolution instead of throwing: this
    // runs eagerly per webview message, where a throw would drop the message.
    if (routed === null)
      console.warn(`[aks-copilot New] aks_copilot_provider: session ${sessionId} is ambiguous across projects, using workspace root`)
    if (routed) return routed
    return resolveWorkspaceDirectory({
      sessionID: sessionId,
      sessionDirectories: this.sessionDirectories,
      workspaceDirectory: this.getRootDirectory(),
    })
  }


  protected routeSessionDirectory(sessionId: string | undefined): string | null | undefined {
    const routes = this.opts.routeService
    if (!routes || !sessionId) return undefined
    const exact = routes.trySessionDirectory(sessionId)
    if (exact) return exact
    if (routes.isSessionAmbiguous(sessionId)) {
      const qualifier = this.opts.projectQualifier?.()
      if (qualifier) {
        const ref: SessionRef = { projectId: qualifier.projectId, sessionId }
        const dir = routes.trySessionDirectoryFor(ref)
        if (dir) return dir
      }
      return null
    }
    return undefined
  }


  protected getRootDirectory(): string {
    const override = this.opts.rootDirectory?.()
    if (override) return override
    const workspaceFolders = vscode.workspace.workspaceFolders
    if (workspaceFolders && workspaceFolders.length > 0) {
      return workspaceFolders[0]!.uri.fsPath
    }
    return process.cwd()
  }


  protected getProjectDirectory(sessionId?: string): string | undefined {
    return resolveProjectDirectory(this.projectDirectory, () => this.getWorkspaceDirectory(sessionId))
  }

  /**
   * Public accessor for the directory provider-scoped reads should use.
   *
   * Native surfaces (e.g. the chat status for provider usage) run outside this
   * class but must query the same directory the webview path uses, or the two
   * would report usage for different projects.
   */
  public currentProjectDirectory(): string | undefined {
    return this.getProjectDirectory(this.currentSession?.id)
  }


  constructor(
    protected readonly extensionUri: vscode.Uri,
    protected readonly connectionService: aks_copilot_connection_service,
    protected readonly extensionContext?: vscode.ExtensionContext,
    protected readonly opts: aks_copilot_provider_options = {},
  ) {
    this.projectDirectory = opts.projectDirectory
    this.slimEditMetadata = opts.slimEditMetadata ?? true
    TelemetryProxy.getInstance().setProvider(this)
    this.latch = watchRestore({
      focused: () => vscode.window.state.focused,
      onChange: (listener) => vscode.window.onDidChangeWindowState(listener),
      enabled: () => !this.opts.hideTopBar,
      restore: (live) => {
        if (!live) this.revealHost()
        this.postMessage({ type: "action", action: "restoreInput" })
      },
    })
  }

}
