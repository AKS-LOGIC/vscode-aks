import type { aks_copilot_client } from "@aks-copilot/sdk/v2/client"
import type { ConnectionState } from "../services/cli-backend/connection-service"
import type { SSEPayload } from "../services/cli-backend/sdk-sse-adapter"
import { sameDirectory } from "../aks-copilot-provider-utils"
import type { LocalStats, WorktreeStats } from "./GitStatsPoller"
import type { PRStatus } from "./types"
import type { ManagedSession, WorktreeStateManager } from "./WorktreeStateManager"
import {
  OrchestrationError,
  answer,
  move,
  overview,
  prompt,
  sameManagedDirectory,
  type FailureCode,
  type Overview,
  type OverviewFilter,
} from "./orchestration-domain"

import { attribute } from "./prompt-attribution"
import type { RequestBase, Request, Result, Failure, Options, Connection, Active, Origin, ReplyRoute, PeerMeta, Outcome } from "./orchestration-bridge/types"
import { truncate, fit, peerPrompt, peerReply, metadata, route, failure } from "./orchestration-bridge/protocol"
import { BridgeRuntime } from "./orchestration-bridge/runtime"
export { truncate, fit, peerPrompt, peerReply, metadata, route, failure } from "./orchestration-bridge/protocol"
export type { RequestBase, Request, Result, Failure, Options, Connection, Active, Origin, ReplyRoute, PeerMeta, Outcome } from "./orchestration-bridge/types"
import { RETAINED, MAX_PROMPT, MAX_CONTEXT } from "./orchestration-bridge/types"
export { RETAINED, MAX_PROMPT, MAX_CONTEXT } from "./orchestration-bridge/types"

export class AgentManagerOrchestrationBridge extends BridgeRuntime {
  private readonly active = new Map<string, Active>()
  private readonly admitting = new Set<string>()
  private readonly settled = new Set<string>()
  private readonly titles = new Map<string, string>()
  private readonly unsubscribeEvent: () => void
  private readonly unsubscribeState: () => void
  private readonly unsubscribeDirectories: () => void
  private revision = 0
  private backend: aks_copilot_client | undefined

  constructor(connection: Connection, options: Options) { super(connection, options);
    this.unsubscribeEvent = connection.onEvent((event, directory) => this.event(event, directory))
    this.unsubscribeState = connection.onStateChange((state) => {
      if (state !== "connected") return
      const backend = connection.getClient()
      if (this.backend && this.backend !== backend) this.reset()
      this.backend = backend
      const revision = ++this.revision
      void this.recover(revision).catch((error: unknown) => {
        this.options.log("Agent Manager request recovery failed:", error)
      })
    })
    this.unsubscribeDirectories = connection.registerDirectoryProvider(() => {
      if (this.options.directories) return this.options.directories()
      const root = this.options.root()
      const dirs =
        this.options
          .state()
          ?.getWorktrees()
          .map((worktree) => worktree.path) ?? []
      return root ? [root, ...dirs] : dirs
    })
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.revision += 1
    this.unsubscribeEvent()
    this.unsubscribeState()
    this.unsubscribeDirectories()
    for (const active of this.active.values()) {
      active.cancelled = true
      active.controller.abort()
    }
    this.active.clear()
    this.admitting.clear()
    this.origins.clear()
    this.replyRoutes.clear()
    this.outcomes.clear()
    this.settled.clear()
    this.titles.clear()
  }

  private reset(): void {
    for (const active of this.active.values()) {
      active.cancelled = true
      active.controller.abort()
    }
    this.active.clear()
    this.admitting.clear()
    this.origins.clear()
    // Keep reply routes across backend reconnects while the extension remains alive.
    this.outcomes.clear()
    this.settled.clear()
  }

  private event(event: SSEPayload, directory?: string): void {
    if (event.type === "session.updated" || event.type === "session.created") {
      this.titles.set(event.properties.sessionID, event.properties.info.title.trim() || event.properties.sessionID)
      return
    }
    if (event.type === "session.deleted") {
      this.titles.delete(event.properties.sessionID)
      return
    }
    if (event.type === "aks-copilot.agent_manager.requested") {
      this.request((event as unknown as { properties: Request }).properties, directory)
      return
    }
    if (event.type === "aks-copilot.agent_manager.cancelled") {
      const properties = (event as unknown as { properties: { requestID: string; sessionID: string } }).properties
      this.cancel(properties, directory)
    }
  }

  private request(request: Request, directory?: string): void {
    const origin = this.origins.get(request.id)
    if (origin) {
      if (origin.sessionID !== request.sessionID || (directory && !sameDirectory(origin.directory, directory))) return
      this.start(request, origin)
      return
    }
    if (!directory || this.disposed || this.admitting.has(request.id) || this.settled.has(request.id)) return
    this.admitting.add(request.id)
    void this.admit(request, directory).finally(() => this.admitting.delete(request.id))
  }

  private async admit(request: Request, directory: string): Promise<void> {
    const state = await this.options.ready(directory)
    const root = this.options.root(directory)
    if (this.disposed || this.settled.has(request.id)) return
    if (!state || !root) {
      const accepted = await this.reject(request.id, directory, {
        code: "workspace_unavailable",
        message: "Agent Manager requires an open workspace",
      })
      if (accepted) this.remember(this.settled, request.id)
      return
    }
    const managed = await Promise.all(
      [root, ...state.getWorktrees().map((worktree) => worktree.path)].map((path) =>
        sameManagedDirectory(directory, path),
      ),
    )
    if (!managed.some(Boolean)) {
      const accepted = await this.reject(request.id, directory, {
        code: "cross_workspace",
        message: "Agent Manager request directory does not belong to this workspace",
      })
      if (accepted) this.remember(this.settled, request.id)
      return
    }
    const origin = { directory, sessionID: request.sessionID }
    this.rememberOrigin(request.id, origin)
    this.start(request, origin)
  }

  private start(request: Request, origin: Origin): void {
    if (this.disposed || this.active.has(request.id) || this.settled.has(request.id)) return
    const active = { controller: new AbortController(), cancelled: false }
    this.active.set(request.id, active)
    void this.run(request, origin, active).catch((error: unknown) => {
      this.options.log(`Agent Manager request ${request.id} failed:`, error)
    })
  }

  private cancel(event: { requestID: string; sessionID: string }, directory?: string): void {
    const origin = this.origins.get(event.requestID)
    if (origin && (origin.sessionID !== event.sessionID || (directory && !sameDirectory(origin.directory, directory))))
      return
    this.remember(this.settled, event.requestID)
    const active = this.active.get(event.requestID)
    if (!active) return
    active.cancelled = true
    active.controller.abort()
  }

  private async run(request: Request, origin: Origin, active: Active): Promise<void> {
    try {
      const outcome = this.outcomes.get(request.id) ?? (await this.execute(request, origin, active))
      if (!outcome || this.disposed || active.cancelled) return
      this.rememberOutcome(request.id, outcome)
      const accepted =
        "result" in outcome
          ? await this.reply(request.id, origin.directory, outcome.result)
          : await this.reject(request.id, origin.directory, outcome.error)
      if (accepted) {
        this.outcomes.delete(request.id)
        this.remember(this.settled, request.id)
      }
    } finally {
      if (this.active.get(request.id) === active) this.active.delete(request.id)
    }
  }

  private async execute(request: Request, origin: Origin, active: Active): Promise<Outcome | undefined> {
    try {
      const state = await this.options.ready(origin.directory)
      const root = this.options.root(origin.directory)
      if (!state || !root)
        throw new OrchestrationError("workspace_unavailable", "Agent Manager requires an open workspace")
      if (this.disposed || active.cancelled) return
      const client = this.connection.getClient()
      if (request.operation === "overview") {
        // Git stats are refreshed by the poller independently. A forced refresh
        // here can spawn one diff/ahead-behind pair per worktree and exceed the
        // host request timeout before the overview can return its IDs.
        const stats = await this.options.stats(origin.directory)
        if (this.disposed || active.cancelled) return
        const result = await overview({
          client,
          root,
          state,
          titles: this.titles,
          filter: request.filter,
          stats,
          prs: this.options.prs(origin.directory),
        })
        return { result: { operation: "overview", overview: result } }
      }
      if (request.operation === "prompt") {
        return await this.deliverPrompt({ client, root, state, request, origin, active })
      }
      if (request.operation === "answer") {
        return await this.resolveQuestion(client, root, state, request, origin, active)
      }
      if (request.operation === "move") {
        move({
          state,
          sessionID: request.targetSessionID,
          sectionID: request.sectionID,
          managed: this.options.resolve?.(request.targetSessionID, origin.directory),
        })
        this.options.push(origin.directory)
        if (this.disposed || active.cancelled) return
        return {
          result: {
            operation: "move",
            sessionID: request.targetSessionID,
            sectionID: request.sectionID,
            moved: true,
          },
        }
      }
      return await this.deactivate(request.targetSessionID, origin.directory, active)
    } catch (error) {
      if (this.disposed || active.cancelled) return
      return { error: failure(error) }
    }
  }

  private async recover(revision: number): Promise<void> {
    await this.options.ready()
    if (this.disposed || revision !== this.revision) return
    // The backend can go down while state initializes. A plain getClient() would
    // then fail recovery with no retry, because no new "connected" event comes.
    // Connect on demand instead. This can restart a backend that exited.
    const client = await this.connection.getClientAsync(this.connection.getKnownDirectories().at(0))
    if (this.disposed || revision !== this.revision) return
    if (this.backend !== client) this.reset()
    this.backend = client
    await Promise.all(
      this.connection.getKnownDirectories().map(async (directory) => {
        const response = await client.kilocode.agentManager.list({ directory }).catch((error: unknown) => {
          this.options.log(`Could not list Agent Manager requests for ${directory}:`, error)
          return undefined
        })
        if (!response || this.disposed || revision !== this.revision) return
        if (response.error) {
          this.options.log(`Could not list Agent Manager requests for ${directory}:`, response.error)
          return
        }
        for (const request of response.data ?? []) this.request(request as Request, directory)
      }),
    )
  }
}
