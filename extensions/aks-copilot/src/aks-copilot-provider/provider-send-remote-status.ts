import { aks_copilot_provider_base } from "./provider-base"
import { costState } from "./provider-cost-state"
import * as path from "path"
import * as vscode from "vscode"
import type { Session } from "./provider-external-types"
import { MaxCostNudge } from "./provider-external-types"
import { sessionToWebview, filterVisibleAgents, getErrorMessage } from "../aks-copilot-provider-utils"
import type { RemoteStatusService } from "../services/RemoteStatusService"
import { retry } from "../services/cli-backend/retry"
import { slimInfo, slimPart, slimParts } from "./slim-metadata"
import { nativeTitle } from "./native-tab-title"
import type { Agent } from "./provider-external-types"
import { createAutoApproveBridge } from "./auto-approve"
import { stopSessionProcesses } from "./background-process"
import { mapAgent, type ReviewCommentsHandler } from "./provider-types"

export class aks_copilot_provider_send_remote_status extends aks_copilot_provider_base {
  protected sendRemoteStatus(): void {
    const s = this.remoteService?.getState()
    if (s) this.postMessage({ type: "remoteStatus", enabled: s.enabled, connected: s.connected })
  }

  setRemoteService(service: RemoteStatusService): void {
    this.remoteService = service
    this.unsubscribeRemote = service.onChange(() => this.sendRemoteStatus())
  }


  setAutoApproveController(ctrl: Parameters<typeof createAutoApproveBridge>[0]): void {
    this.autoApproveBridge?.dispose()
    this.autoApproveBridge = createAutoApproveBridge(ctrl, (msg) => this.postMessage(msg), this.onBeforeMessage)
    this.onBeforeMessage = (msg) => this.autoApproveBridge!.handle(msg)
  }


  protected updateTitle(): void {
    if (!this.opts.tabTitle) return
    const title = nativeTitle(this.currentSession, this.activity, this.opts.tabLabel)
    if (this.caption === title) return
    this.caption = title
    this.opts.tabTitle(title)
  }


  protected setCurrentSession(session: Session | null): void {
    const ids = new Set([this.currentSession?.id, session?.id])
    for (const id of ids) {
      if (id) this.refreshes.set(id, (this.refreshes.get(id) ?? 0) + 1)
    }
    this.currentSession = session
    this.updateTitle()
  }


  protected checkpoint(sid: string, run: () => Promise<void>): void {
    const prior = this.checkpoints.get(sid) ?? Promise.resolve()
    const pending = prior.catch(() => undefined).then(run)
    const cleanup = () => {
      if (this.checkpoints.get(sid) === pending) this.checkpoints.delete(sid)
    }
    this.checkpoints.set(sid, pending)
    void pending.then(cleanup, (error) => {
      console.error("[aks-copilot New] checkpoint mutation failed:", error)
      cleanup()
    })
  }


  protected getSessionDirectory(sessionId: string, session?: Session): string {
    const routed = this.routeSessionDirectory(sessionId)
    if (routed === null)
      console.warn(
        `[aks-copilot New] aks_copilot_provider: session ${sessionId} is ambiguous across projects, using tracked directory`,
      )
    if (routed) return routed
    return this.sessionDirectories.get(sessionId) ?? session?.directory ?? this.getRootDirectory()
  }

  /**
   * Resolve a session directory through the Agent Manager route service.
   *
   * Returns the exact directory when the route service knows the id and it is
   * unambiguous (or a project qualifier disambiguates it). Returns `undefined`
   * when no route service is configured or the id is unknown — callers then
   * fall through to the legacy sessionDirectories/workspace-root path, which
   * preserves non-Agent-Manager behavior. Returns `null` when the id is
   * ambiguous and cannot be qualified: callers must NOT fall back to an
   * arbitrary root in that case, because doing so would silently target the
   * wrong project.
   */

  protected stopCurrentSessionProcesses(next?: string): void {
    const sid = this.contextSessionID ?? this.currentSession?.id
    if (!sid || sid === next) return
    const session = this.currentSession?.id === sid ? this.currentSession : undefined
    void stopSessionProcesses(this.client, sid, this.getSessionDirectory(sid, session))
  }


  protected registerPresence(): void {
    if (this.opts.disableViewedRegistration) return
    const focused = this.streams.focused
    this.connectionService.registerVisible(this.instanceId, focused ? [focused] : [])
    const attached = new Set(this.openSessionIds)
    if (focused) attached.add(focused)
    this.connectionService.registerAttached(this.instanceId, [...attached])
  }


  protected focusSession(id?: string): void {
    this.streams.focus(id)
    this.registerPresence()
  }

  /**
   * Report presence for this provider: the focused session is visible, and
   * open local tab sessions (plus the focused one) stay attached even while
   * the view is hidden.
   */

  public setStreamVisibility(active: boolean): void {
    this.visibleTaskStreams.setActive(active)
    this.active = active
    if (!this.isWebviewReady) return
    this.postMessage({ type: "webviewActiveChanged", active })
  }


  public setProjectDirectory(directory: string | null): void {
    if (this.projectDirectory === directory) return
    this.projectDirectory = directory
    this.providerUsageGeneration++
    this.cachedProviderUsageMessage = null
    this.configBindings.clear()
    this.cachedConfigMessage = null
    this.postMessage({ type: "workspaceDirectoryChanged", directory: directory ?? "" })
    this.postMessage({ type: "configBindingExpired", reason: "project-changed" })
  }


  public setDiffVirtualProvider(provider: import("../DiffVirtualProvider").DiffVirtualProvider): void {
    this.diffVirtualProvider = provider
  }


  public setDiffViewerProvider(provider: import("../diff/DiffViewerProvider").DiffViewerProvider): void {
    this.diffViewerProvider = provider
  }


  public setReviewCommentsHandler(handler: ReviewCommentsHandler): void {
    this.reviewCommentsHandler = handler
  }


  public setDocumentViewerProvider(provider: import("../DocumentViewerProvider").DocumentViewerProvider): void {
    this.documentViewerProvider = provider
  }


  protected postConnectionState(error = this.connectionService.getConnectionError()): void {
    this.postMessage({
      type: "connectionState",
      state: this.connectionState,
      ...(this.connectionState === "error" && {
        error: getErrorMessage(error) || "Connection to CLI backend lost. Retry to reconnect.",
      }),
    })
  }


  protected openMarketplacePanel(directory: unknown): void {
    if (typeof directory === "string" && directory) {
      vscode.commands.executeCommand("aks-copilot.new.marketplaceButtonClicked", directory)
      return
    }
    vscode.commands.executeCommand("aks-copilot.new.marketplaceButtonClicked", this.projectDirectory)
  }

  // Strip metadata unused by the webview to keep session switches fast.
  // Logic in aks-copilot-provider/slim-metadata.ts.

  protected slimInfo<T>(info: T): T {
    if (!this.slimEditMetadata) return info
    return slimInfo(info)
  }


  protected slimPart<T>(part: T): T {
    if (!this.slimEditMetadata) return part
    return slimPart(part)
  }


  protected slimParts<T>(parts: T[]) {
    if (!this.slimEditMetadata) return parts
    return slimParts(parts)
  }


  protected sessionToWebview(session: Session) {
    return sessionToWebview(session)
  }


  public registerSession(session: Session, activate = false): void {
    this.removedSessionIds.delete(session.id)
    this.stopCurrentSessionProcesses(session.id)
    this.setCurrentSession(session)
    this.contextSessionID = session.id
    this.trackedSessionIds.add(session.id)
    this.postMessage({
      type: "sessionCreated",
      projectId: this.opts.projectQualifier?.()?.projectId,
      session: this.sessionToWebview(session),
      ...(activate ? { activate: true } : {}),
    })
  }

  /** Add a session ID to the tracked set without changing currentSession. */

  protected get forkCtx() {
    return {
      connection: this.connectionService,
      post: (msg: { type: "error"; message: string }) => this.postMessage(msg),
      register: (session: Session) => this.registerSession(session),
      forked: (session: Session, sourceID: string) =>
        this.postMessage({ type: "sessionForked", sessionID: session.id, forkedFromID: sourceID }),
      status: (sessionID: string) => this.sessionStatusMap.get(sessionID),
      directory: (sessionID: string) => this.getWorkspaceDirectory(sessionID),
    }
  }


  protected async fetchAndSendAgents(): Promise<void> {
    if (!this.client) {
      if (this.cachedAgentsMessage) {
        this.postMessage(this.cachedAgentsMessage)
      }
      return
    }

    try {
      const workspaceDir = this.getWorkspaceDirectory()
      const { data: agents } = await retry(() =>
        this.client!.app.agents({ directory: workspaceDir }, { throwOnError: true }),
      )

      const { visible, defaultAgent } = filterVisibleAgents(agents)

      const message = {
        type: "agentsLoaded",
        agents: visible.map(mapAgent),
        allAgents: agents.map(mapAgent),
        defaultAgent,
      }
      this.cachedAgentsMessage = message
      this.postMessage(message)
    } catch (error) {
      console.error("[aks-copilot New] aks_copilot_provider: Failed to fetch agents:", error)
    }
  }


  protected settingsDirectory(): string {
    return this.projectDirectory ?? this.getRootDirectory()
  }


  protected setMaxCost(value: unknown): number {
    costState.maxCost = MaxCostNudge.normalizeLimit(typeof value === "number" ? value : Number(value)) ?? 0
    this.costs.setLimit(costState.maxCost)
    return costState.maxCost
  }


  protected maxCostSetting(): number {
    return this.setMaxCost(vscode.workspace.getConfiguration("aks-copilot.new").get<number>("maxCost", 0))
  }


  protected commitMessageLanguageSetting(): string {
    return vscode.workspace.getConfiguration("aks-copilot.new").get<string>("languageCommitMessage", "sync")
  }

}
