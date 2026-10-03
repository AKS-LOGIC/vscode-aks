import type { aks_copilot_client, Session } from "./base"
import { getErrorMessage } from "../../aks-copilot-provider-utils"
import { createWorktreeOnDisk, type CreateWorktreeOnDiskOptions, type CreateWorktreeOnDiskResult } from "../worktree-create"
import { discardWorktree as discard } from "../discard-worktree"
import { acquirePtyCleanup } from "../pty-cleanup"
import { removeWorktreeSnapshot } from "../provider-lifecycle"
import { initContextState } from "../project/init"
import { STATE_GATED } from "../project/state-gate"
import { handleToolEvent } from "../tool-project"
import { startFromTool, type ToolRequest } from "../tool-start"
import { sandboxSessionMetadata } from "../../shared/sandbox-session"
import { prepareDirectory, startSession } from "../mcp-warmup"
import { PLATFORM } from "../constants"
import type { Timing } from "../creation-timing"
import type { CreateWorktreeResult } from "../WorktreeManager"
import type { AgentManagerInMessage, AgentManagerOutMessage } from "../types"
import { ProviderInitLayer } from "./init"

/** Shared worktree/session creation helpers used across the provider. */
export abstract class WorktreeActionsLayer extends ProviderInitLayer {
  /** Create a git worktree on disk and register it in state. Returns null on failure. */
  protected async createWorktreeOnDisk(
    opts?: CreateWorktreeOnDiskOptions,
  ): Promise<CreateWorktreeOnDiskResult | null> {
    return createWorktreeOnDisk(
      {
        getWorktreeManager: () => this.getWorktreeManager(),
        getStateManager: () => this.getStateManager(),
        postToWebview: (message) => this.postToWebview(message),
        capture: (event, properties) => this.host.capture(event, properties),
        pushState: () => this.pushState(),
        log: (...args) => this.log(...args),
      },
      opts,
    )
  }

  /** Create a CLI session in a worktree directory. Returns null on failure. */
  protected async createSessionInWorktree(
    worktreePath: string,
    branch: string,
    worktreeId?: string,
    source?: { sandboxInheritanceToken?: string },
    boot?: { at: number; metadata: () => Promise<Record<string, unknown>> },
    timing?: Timing,
  ): Promise<Session | null> {
    let client: aks_copilot_client
    try {
      client = this.connectionService.getClient()
    } catch (err) {
      this.log("createSessionInWorktree: client not available:", err)
      this.postToWebview({
        type: "agentManager.worktreeSetup",
        status: "error",
        message: "Not connected to CLI backend",
        worktreeId,
      })
      this.host.capture("Agent Manager Session Error", {
        source: PLATFORM,
        error: "Not connected to CLI backend",
        context: "createSession",
      })
      return null
    }

    this.postToWebview({
      type: "agentManager.worktreeSetup",
      status: "starting",
      message: "Starting session...",
      branch,
      worktreeId,
    })

    try {
      // Detached: preparation must not gate session creation or failure reporting.
      void prepareDirectory(client, worktreePath).catch((err) => this.log("Worktree preparation failed:", err))
      const metadata = await (boot?.metadata() ?? sandboxSessionMetadata())
      if (boot) timing?.mark("boot", boot.at)
      const { data: session } = await startSession(
        client,
        worktreePath,
        () =>
          client.session.create(
            {
              directory: worktreePath,
              platform: PLATFORM,
              metadata,
              ...(source?.sandboxInheritanceToken ? { sandboxInheritanceToken: source.sandboxInheritanceToken } : {}),
            },
            { throwOnError: true },
          ),
        (...args) => this.log(...args),
      )
      timing?.mark("session")
      return session
    } catch (error) {
      const err = getErrorMessage(error)
      this.postToWebview({
        type: "agentManager.worktreeSetup",
        status: "error",
        message: `Failed to create session: ${err}`,
        worktreeId,
      })
      this.host.capture("Agent Manager Session Error", {
        source: PLATFORM,
        error: err,
        context: "createSession",
      })
      return null
    }
  }

  protected async acquirePtyCleanup(directory: string): Promise<() => void> {
    return acquirePtyCleanup(directory, this.getRoot(), {
      terminals: this.terminalRouter,
      integrated: this.terminalManager,
      scripts: this.scripts.manager,
      getClient: (dir) => this.connectionService.getClientAsync(dir),
    })
  }

  protected async discardWorktree(id: string, dir: string, branch: string, sessionId?: string): Promise<void> {
    const ctx = this.context
    if (!ctx) return
    return discard(ctx, this.lifecycleHost, id, dir, branch, sessionId)
  }

  /** Send worktreeSetup.ready + pushState after worktree creation. */
  protected notifyWorktreeReady(sessionId: string, result: CreateWorktreeResult, worktreeId?: string): void {
    this.pushState()
    this.postToWebview({
      type: "agentManager.worktreeSetup",
      projectId: this.host.multiProject() ? this.context?.id : undefined,
      status: "ready",
      message: "Worktree ready",
      sessionId,
      branch: result.branch,
      worktreeId,
    })
  }

  protected async waitForStateReady(context: string): Promise<void> {
    const ctx = this.projectScope.current()
    // A message scoped to a background project must wait for that project's
    // own initialization; this.stateReady only tracks the active project.
    if (ctx && ctx.id !== this.contexts.active()?.id) {
      const result = await initContextState(ctx, (...args) => this.log(...args))
      if (!result.ok) this.log(`${context}: project ${ctx.id} state did not load`)
      return
    }
    if (!this.stateReady) return
    await this.stateReady.catch((err) => this.log(`${context}: stateReady rejected, continuing:`, err))
  }

  protected shouldWaitForState(m: AgentManagerInMessage): boolean {
    if (m.type === "agentManager.terminal.create") return m.worktreeId !== null
    return STATE_GATED.has(m.type)
  }

  protected onToolEvent(event: unknown, directory?: string): void {
    handleToolEvent(
      event,
      directory,
      {
        byDirectory: (value) => this.contexts.byDirectory(value),
        usable: (id) => this.contexts.usable(id),
      },
      this.projectScope,
      (req) => this.startToolRequest(req),
    )
  }

  protected async startToolRequest(req: ToolRequest): Promise<void> {
    await startFromTool(
      {
        getClient: () => this.connectionService.getClient(),
        getRoot: () => this.getRoot(),
        getState: () => this.getStateManager(),
        getPanel: () => this.panel,
        openPanel: (preserveFocus) => this.openPanel(preserveFocus),
        waitReady: (context) => this.waitForStateReady(context),
        createWorktree: (opts) => this.createWorktreeOnDisk(opts),
        claimRequest: (id) => {
          if (this.toolRequests.has(id)) return false
          const oldest = this.toolRequests.size >= 100 ? this.toolRequests.values().next().value : undefined
          if (oldest) this.toolRequests.delete(oldest)
          this.toolRequests.add(id)
          return true
        },
        cleanupWorktree: async (wid, dir) => {
          const releasePtyCleanup = await this.acquirePtyCleanup(dir)
          try {
            await this.getWorktreeManager()?.removeWorktree(dir)
            const root = this.getRoot()
            if (root) await removeWorktreeSnapshot(this.lifecycleHost, root, dir)
            this.getStateManager()?.removeWorktree(wid)
            this.pushState()
          } finally {
            releasePtyCleanup()
          }
        },
        hasScript: () => this.getSetupScriptService()?.hasScript() ?? false,
        setup: (dir, branch, id, early) => this.runSetupScriptForWorktree(dir, branch, id, early),
        createSessionInWorktree: (dir, branch, id, source, boot, timing) =>
          this.createSessionInWorktree(dir, branch, id, source, boot, timing),
        sessionMetadata: (client, dir) => sandboxSessionMetadata(),
        registerWorktreeSession: (sid, dir) => this.registerWorktreeSession(sid, dir),
        notifyReady: (sid, result, wid) => this.notifyWorktreeReady(sid, result, wid),
        push: () => this.pushState(),
        post: (msg) => this.postToWebview(msg as unknown as AgentManagerOutMessage),
        capture: (event, props) => this.host.capture(event, props),
        log: (...args) => this.log(...args),
        error: (msg) => this.host.showError(msg),
      },
      req,
    )
  }
}
