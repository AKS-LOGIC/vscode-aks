import type { Session, aks_copilot_client } from "@aks-copilot/sdk/v2/client"
export type { Session, aks_copilot_client }
import type { aks_copilot_connection_service } from "../../services/cli-backend"
import type { BrowserBroker } from "../../services/browser-automation"
import type { DiffSourceCatalog } from "../../diff/sources/catalog"
import { WorktreeManager, type CreateWorktreeResult } from "../WorktreeManager"
import type { Worktree, WorktreeStateManager } from "../WorktreeStateManager"
import type { SetupScriptService } from "../SetupScriptService"
import type { GitExecutable } from "../../util/git-executable"
import { GitOps } from "../GitOps"
import type { GitStatsPoller, WorktreePresenceResult } from "../GitStatsPoller"
import { createPollers, type ProjectPollers } from "../project/pollers"
import { ProjectScope } from "../project/scope"
import type { ProjectContext } from "../project/context"
import type { ProjectContexts } from "../project/contexts"
import type { ProjectMessageDeps } from "../project/messages"
import type { ProjectRegistry } from "../project/registry"
import type { ProjectWiring } from "../project/wiring"
import type { WorktreeImporter } from "../worktree-importer"
import type { SessionTerminalManager } from "../SessionTerminalManager"
import type { TerminalRouter } from "../terminal-routing"
import type { createScriptTerminalRuntime } from "../script-terminal-runtime"
import type { RunController } from "../run/controller"
import type { createWorktreeActivity } from "../worktree-activity"
import type { createBrowserLifecycle } from "../browser-lifecycle"
import type { BranchNamingController } from "../branch-naming"
import type { WorktreeDiffController } from "../worktree-diff-controller"
import { HealthScheduler } from "../worktree-health"
import { DestinationState } from "../terminal-destination"
import { AgentManagerVisiblePresence } from "../am-visible-presence"
import type { AgentManagerOrchestrationBridge } from "../orchestration-bridge"
import type { CreateWorktreeOnDiskOptions, CreateWorktreeOnDiskResult } from "../worktree-create"
import type { Timing } from "../creation-timing"
import type { ToolRequest } from "../tool-start"
import type { RecoveryMessage } from "../worktree-recovery"
import type { WorktreeHealthReport } from "../worktree-reconcile"
import type { LifecycleHost } from "../provider-lifecycle"
import type { MultiVersionHost } from "../provider-multi-version"
import type { AgentManagerInMessage, AgentManagerOutMessage } from "../types"
import type { Host, PanelContext, OutputHandle } from "../host"
import { formatLog } from "../log-format"

/**
 * Root of the {@link AgentManagerProvider} inheritance chain. Holds the shared
 * state and the small helpers every layer depends on. Methods implemented by a
 * later layer are declared abstract here so any layer can call them.
 */
export abstract class AgentManagerProviderBase {
  public static readonly viewType = "aks-copilot.new.AgentManagerPanel"

  protected panel: PanelContext | undefined
  protected outputChannel!: OutputHandle
  protected registry!: ProjectRegistry
  protected contexts!: ProjectContexts
  protected projects!: ProjectMessageDeps
  protected readonly projectScope = new ProjectScope()
  protected importer!: WorktreeImporter
  protected terminalManager!: SessionTerminalManager
  protected terminalRouter!: TerminalRouter
  protected scripts!: ReturnType<typeof createScriptTerminalRuntime>
  protected run!: RunController
  protected stateReady: Promise<void> | undefined
  protected statsPoller!: GitStatsPoller
  protected projectPollers!: ProjectPollers
  protected prBridge!: ReturnType<typeof createPollers>["pr"]
  protected orchestration!: AgentManagerOrchestrationBridge
  protected gitOps!: GitOps
  protected diffs!: WorktreeDiffController
  protected diffCatalog!: DiffSourceCatalog
  protected naming!: BranchNamingController
  protected toolRequests = new Set<string>()
  protected cachedWorktreeStats: { type: "agentManager.worktreeStats"; stats: import("../GitStatsPoller").WorktreeStats[] } | undefined
  protected cachedLocalStats: { type: "agentManager.localStats"; stats: import("../GitStatsPoller").LocalStats } | undefined
  protected unsubTool: (() => void) | undefined
  protected activity!: ReturnType<typeof createWorktreeActivity>
  protected unsubFont: (() => void) | undefined
  protected unsubProjects: (() => void) | undefined
  /** Scratch set returned when no active context exists; mutations are discarded. */
  protected readonly staleScratch = new Set<string>()
  protected readonly healthScheduler = new HealthScheduler<ProjectContext>(async (ctx) => {
    await this.reconcileAndPush(ctx)
    if (this.contexts.active()?.id === ctx.id) this.pushState(ctx)
  })
  protected unsubDestination: (() => void) | undefined
  protected destination = new DestinationState()
  protected closing: Promise<void> | undefined
  protected onVisibilityChange: ((visible: boolean) => void) | undefined
  protected panelSessions = new Set<string>()
  protected busySessions = new Set<string>()
  protected removedSessions = new Set<string>()
  public settings!: ProjectWiring["settings"]
  /** Session ID most recently loaded via `loadMessages`; updated synchronously. */
  protected activeSessionId: string | undefined
  protected browserLifecycle!: ReturnType<typeof createBrowserLifecycle>
  protected visiblePresence = new AgentManagerVisiblePresence(
    (ids) => this.connectionService.registerVisible("agent-manager", ids),
    () => this.panel?.visible ?? false,
    (ids) => this.connectionService.registerAttached("agent-manager", ids),
  )
  protected host!: Host
  protected connectionService!: aks_copilot_connection_service

  /** Absolute workspace root of the focused {@link ProjectContext}. */
  protected getRoot(): string | undefined {
    return this.context?.root
  }

  /** Focused project: an explicitly scoped one wins over the active project. */
  protected get context(): ProjectContext | undefined {
    return this.projectScope.current() ?? this.contexts.active()
  }

  protected get state(): WorktreeStateManager | undefined {
    return this.context?.peekState()
  }

  protected get staleWorktreeIds(): Set<string> {
    return this.context?.stale ?? this.staleScratch
  }

  protected getWorktreeManager(): WorktreeManager | undefined {
    return this.context?.worktreeManager()
  }

  protected getStateManager(): WorktreeStateManager | undefined {
    return this.context?.stateManager()
  }

  protected getSetupScriptService(): SetupScriptService | undefined {
    return this.context?.setupService()
  }

  protected log(...args: unknown[]): void {
    this.outputChannel.appendLine(`${new Date().toISOString()} ${formatLog(args)}`)
  }

  protected postToWebview(message: AgentManagerOutMessage): void {
    if (message.type !== "agentManager.worktreeSetup" || message.projectId) {
      this.panel?.postMessage(message)
      return
    }
    this.panel?.postMessage({ ...message, projectId: this.context?.id })
  }

  protected messageProject(m: AgentManagerInMessage): ProjectContext | undefined {
    const pid = (m as { projectId?: unknown }).projectId
    if (typeof pid !== "string") return this.contexts.active()
    // Re-check trust and enablement on every project-stamped message: a context
    // instance can be cached before trust is confirmed, and get() checks neither.
    return this.contexts.usable(pid)
  }

  protected runKey(worktreeId: string): string {
    if (worktreeId !== "local") return worktreeId
    if (!this.host.multiProject()) return worktreeId
    const ctx = this.context
    if (!ctx) return worktreeId
    return `${ctx.id}:local`
  }

  protected projectForScript(worktreeId: string): string | undefined {
    if (worktreeId.endsWith(":local") && worktreeId !== "local") return worktreeId.slice(0, -":local".length)
    return this.contexts.byWorktree(worktreeId)?.id ?? this.context?.id
  }

  protected runStateFor(ctx: ProjectContext): ReturnType<RunController["state"]> {
    const state = this.run.state()
    const ids = new Set((ctx.peekState()?.getWorktrees() ?? []).map((wt) => wt.id))
    const localKey = `${ctx.id}:local`
    const runStatuses = state.runStatuses
      .filter(
        (status) =>
          ids.has(status.worktreeId) || status.worktreeId === localKey || (status.worktreeId === "local" && ctx.pinned),
      )
      .map((status) => (status.worktreeId === localKey ? { ...status, worktreeId: "local" } : status))
    return { ...state, runStatuses }
  }

  protected postRunMessage(message: AgentManagerOutMessage): void {
    if (message.type !== "agentManager.runStatus") {
      this.postToWebview(message)
      return
    }
    const qualified = message.worktreeId.endsWith(":local") && message.worktreeId !== "local"
    const owner = qualified
      ? this.contexts.resolve(message.worktreeId.slice(0, -":local".length))
      : this.contexts.byWorktree(message.worktreeId)
    this.postToWebview({
      ...message,
      worktreeId: qualified ? "local" : message.worktreeId,
      ...(owner ? { projectId: owner.id } : {}),
    })
  }

  public workspaceRoot = () => this.getRoot()

  public projectId = () => this.contexts.active()?.id

  // --- Abstract surface implemented by later layers -----------------------------------------

  protected abstract initialize(
    host: Host,
    connectionService: aks_copilot_connection_service,
    binary: GitExecutable | string,
    browser?: BrowserBroker,
  ): void

  public abstract openPanel(preserveFocus?: boolean): void
  public abstract onPanelVisibilityChange(cb: (visible: boolean) => void): void
  public abstract deserializePanel(ctx: PanelContext): void
  public abstract handleMessage(msg: Record<string, unknown>): Promise<Record<string, unknown> | null>
  protected abstract attachPanel(ctx: PanelContext): void
  protected abstract initializeState(): Promise<void>
  protected abstract initExpanded(ctx: ProjectContext): void
  protected abstract onSessionLifecycle(event: unknown): void
  protected abstract onSessionStatus(event: unknown): void

  protected abstract createWorktreeOnDisk(opts?: CreateWorktreeOnDiskOptions): Promise<CreateWorktreeOnDiskResult | null>
  protected abstract createSessionInWorktree(worktreePath: string, branch: string, worktreeId?: string, source?: { sandboxInheritanceToken?: string }, boot?: { at: number; metadata: () => Promise<Record<string, unknown>> }, timing?: Timing): Promise<Session | null>
  protected abstract acquirePtyCleanup(directory: string): Promise<() => void>
  protected abstract discardWorktree(id: string, dir: string, branch: string, sessionId?: string): Promise<void>
  protected abstract notifyWorktreeReady(sessionId: string, result: CreateWorktreeResult, worktreeId?: string): void
  protected abstract waitForStateReady(context: string): Promise<void>
  protected abstract shouldWaitForState(m: AgentManagerInMessage): boolean
  protected abstract onToolEvent(event: unknown, directory?: string): void
  protected abstract startToolRequest(req: ToolRequest): Promise<void>

  protected abstract onCreateWorktree(baseBranch?: string, branchName?: string): Promise<null>
  protected abstract onDeleteWorktree(worktreeId: string): Promise<null>
  protected abstract onRemoveStaleWorktree(m: { worktreeId: string; keepSessions?: boolean }): Promise<null>
  protected abstract reconcileAndPush(ctx: ProjectContext): Promise<WorktreeHealthReport | undefined>
  protected abstract recover(m: RecoveryMessage): Promise<null>
  protected abstract onPromoteSession(sessionId: string): Promise<null>
  protected abstract onAddSessionToWorktree(worktreeId: string, sessionId?: string): Promise<null>
  protected abstract onForkSession(sessionId: string, worktreeId?: string, messageId?: string): Promise<null>
  protected abstract onCloseSession(sessionId: string): Promise<null>
  protected abstract onCreateMultiVersion(
    msg: Extract<AgentManagerInMessage, { type: "agentManager.createMultiVersion" }>,
  ): Promise<null>
  protected abstract sendKeybindings(): void
  protected abstract configureSetupScript(): Promise<void>
  protected abstract runSetupScriptForWorktree(
    worktreePath: string,
    branch?: string,
    worktreeId?: string,
    early?: () => Promise<void>,
  ): Promise<void>
  protected abstract sendRepoInfo(): Promise<void>

  protected abstract registerWorktreeSession(sessionId: string, directory: string): void
  protected abstract writeMetadata(sessionId: string, worktree: Worktree): void
  protected abstract adoptFollowupInWorktree(session: Session, directory: string): void
  protected abstract onWorktreePresence(result: WorktreePresenceResult): void
  protected abstract syncPollerSkips(): void
  protected abstract pushState(ctx?: ProjectContext): void
  protected abstract pushEmptyState(): void
  protected abstract handleSection(m: AgentManagerInMessage): boolean

  protected abstract get lifecycleHost(): LifecycleHost
  protected abstract get multiVersionHost(): MultiVersionHost
  protected abstract activateProject(ctx: ProjectContext): void
  protected abstract onWorkspaceChanged(): void
  protected abstract pushProjects(): void

  protected abstract onMessage(msg: Record<string, unknown>): Promise<Record<string, unknown> | null>
  protected abstract dispatchMessage(
    m: AgentManagerInMessage,
    msg: Record<string, unknown>,
    ctx: ProjectContext,
  ): Promise<Record<string, unknown> | null>
  protected abstract onBranchPrompt(m: AgentManagerInMessage): void
  protected abstract contextMessage(msg: Record<string, unknown>): Promise<Record<string, unknown>>
  protected abstract contextTarget(ctx: string): Promise<Record<string, unknown> | undefined>
  protected abstract onWorktreeMessage(
    m: AgentManagerInMessage,
  ): Promise<Record<string, unknown> | null | undefined>
  protected abstract onSessionMessage(
    m: AgentManagerInMessage,
    msg: Record<string, unknown>,
  ): Record<string, unknown> | null | undefined
  protected abstract onUiMessage(
    m: AgentManagerInMessage,
    msg: Record<string, unknown>,
  ): Record<string, unknown> | null | undefined
  protected abstract onStateMessage(m: AgentManagerInMessage): Record<string, unknown> | null | undefined
  protected abstract onImportMessage(m: AgentManagerInMessage): Record<string, unknown> | null | undefined
  protected abstract onDiffMessage(m: AgentManagerInMessage): Record<string, unknown> | null | undefined
  protected abstract sendDiffBranches(sessionId: string, scope?: string, projectId?: string): Promise<void>
  protected abstract onBridgeMessage(m: AgentManagerInMessage): Record<string, unknown> | null | undefined
  protected abstract onRequestState(): void

  protected abstract openWorktreeDirectory(worktreeId: string): void
  protected abstract openWorktreeFile(id: string, filePath: string, line?: number, column?: number): void
  public abstract focusPanel(): void
  public abstract isActive(): boolean
  public abstract showMemory(): Promise<void>
  public abstract toggleMemory(): Promise<void>
  public abstract getSessionDirectories(): ReadonlyMap<string, string>
  public abstract revealSession(sessionId: string): Promise<boolean>
  public abstract getWorktreeDirectories(): string[]
  public abstract continueFromSidebar(
    sessionId: string,
    progress: (status: string, detail?: string, error?: string) => void,
  ): Promise<void>
  public abstract createFromSidebar(baseBranch?: string, branchName?: string): Promise<void>
  public abstract openAdvancedWorktree(): Promise<void>
  public abstract diagnose(): Promise<void>
  public abstract postMessage(message: unknown): void
  public abstract shutdown(): Promise<void>
  public abstract dispose(): void
  public abstract refreshBrowserAutomation(): void
  protected abstract disposeAsync(): Promise<void>
}
