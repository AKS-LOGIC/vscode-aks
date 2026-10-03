import { realpath } from "node:fs/promises"
import type {
  EventKilocodeNotebookCancelled,
  EventKilocodeNotebookRequested,
  aks_copilot_client,
  NotebookFailure,
  NotebookRequest,
  NotebookResult,
} from "@aks-copilot/sdk/v2/client"
import type { aks_copilot_connection_service } from "../cli-backend/connection-service"
import type { SSEPayload } from "../cli-backend/sdk-sse-adapter"
import {
  RETAINED_REQUESTS,
  createContext,
  failure,
  type ActiveRequest,
  type NotebookAdapterLike,
  type NotebookBridgeContext,
  type NotebookBridgeOptions,
  type NotebookConnection,
  type NotebookOutcome,
  type RequestOrigin,
} from "./bridge-support"
import { bridgeRequestMethods } from "./bridge/requests"

export type { NotebookBridgeContext, NotebookBridgeOptions } from "./bridge-support"

export class NotebookBridge {
  readonly contexts = new Map<string, Promise<NotebookBridgeContext>>()
  readonly active = new Map<string, ActiveRequest>()
  readonly admitting = new Set<string>()
  readonly origins = new Map<string, RequestOrigin>()
  readonly outcomes = new Map<string, NotebookOutcome>()
  readonly settled = new Set<string>()
  readonly unsubscribeEvent: () => void
  readonly unsubscribeState: () => void
  readonly create: (directory: string) => Promise<NotebookBridgeContext>
  readonly canonical: (directory: string) => Promise<string>
  disposed = false
  revision = 0
  backend: aks_copilot_client | undefined

  constructor(
    readonly connection: NotebookConnection,
    options: NotebookBridgeOptions = {},
  ) {
    this.create = options.create ?? createContext
    this.canonical = options.canonical ?? realpath
    this.unsubscribeEvent = connection.onEvent((event, directory) => this.event(event, directory))
    this.unsubscribeState = connection.onStateChange((state) => {
      if (state !== "connected") return
      const backend = connection.getClient()
      if (this.backend && this.backend !== backend) this.reset()
      this.backend = backend
      const revision = ++this.revision
      void this.recover(revision).catch((error: unknown) => {
        console.error("[aks-copilot New] NotebookBridge: pending request recovery failed:", error)
      })
    })
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.revision += 1
    this.unsubscribeEvent()
    this.unsubscribeState()
    for (const request of this.active.values()) {
      request.cancelled = true
      request.controller.abort()
    }
    this.active.clear()
    this.admitting.clear()
    for (const context of this.contexts.values()) {
      void context
        .then((value) => value.dispose())
        .catch((error: unknown) => console.error("[aks-copilot New] NotebookBridge: context disposal failed:", error))
    }
    this.contexts.clear()
    this.origins.clear()
    this.outcomes.clear()
    this.settled.clear()
  }

  reset(): void {
    for (const request of this.active.values()) {
      request.cancelled = true
      request.controller.abort()
    }
    this.active.clear()
    this.admitting.clear()
    this.origins.clear()
    this.outcomes.clear()
    this.settled.clear()
  }

  event(event: SSEPayload, directory?: string): void {
    if (event.type === "aks-copilot.notebook.requested") {
      this.request(event as EventKilocodeNotebookRequested, directory)
      return
    }
    if (event.type === "aks-copilot.notebook.cancelled") {
      this.cancel(event as EventKilocodeNotebookCancelled, directory)
    }
  }

  request(event: EventKilocodeNotebookRequested, directory?: string): void {
    const request = event.properties
    const origin = this.origins.get(request.id)
    if (origin) {
      if (origin.sessionID !== request.sessionID || (directory && origin.directory !== directory)) return
      this.start(request, origin)
      return
    }
    if (!directory || this.disposed || this.admitting.has(request.id) || this.settled.has(request.id)) return
    this.admitting.add(request.id)
    void this.admit(request, directory).finally(() => this.admitting.delete(request.id))
  }

  async admit(request: NotebookRequest, directory: string): Promise<void> {
    const root = await this.allowed(directory)
    if (this.disposed || this.settled.has(request.id)) return
    if (!root) {
      const accepted = await this.reject(request.id, directory, {
        code: "invalid_path",
        message: "Notebook request directory is not an active VS Code workspace",
      })
      if (accepted) this.remember(this.settled, request.id)
      return
    }
    const origin = { directory, root, sessionID: request.sessionID }
    this.rememberOrigin(request.id, origin)
    this.start(request, origin)
  }

  start(request: NotebookRequest, origin: RequestOrigin): void {
    if (this.disposed || this.active.has(request.id) || this.settled.has(request.id)) return
    const active = { controller: new AbortController(), cancelled: false }
    this.active.set(request.id, active)
    void this.run(request, origin, active).catch((error: unknown) => {
      console.error(`[aks-copilot New] NotebookBridge: request ${request.id} failed:`, error)
    })
  }

  cancel(event: EventKilocodeNotebookCancelled, directory?: string): void {
    const id = event.properties.requestID
    const origin = this.origins.get(id)
    if (origin && (origin.sessionID !== event.properties.sessionID || (directory && origin.directory !== directory)))
      return
    this.remember(this.settled, id)
    const active = this.active.get(id)
    if (!active) return
    active.cancelled = true
    active.controller.abort()
  }

  async run(request: NotebookRequest, origin: RequestOrigin, active: ActiveRequest): Promise<void> {
    try {
      const outcome = this.outcomes.get(request.id) ?? (await this.execute(request, origin.root, active))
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

  async execute(
    request: NotebookRequest,
    directory: string,
    active: ActiveRequest,
  ): Promise<NotebookOutcome | undefined> {
    try {
      const context = await this.context(directory)
      if (this.disposed || active.cancelled) return undefined
      await context.refresh?.()
      if (this.disposed || active.cancelled) return undefined
      const result = await this.dispatch(context.adapter, request, directory, active.controller.signal)
      return { result }
    } catch (error) {
      if (this.disposed || active.cancelled) return undefined
      return { error: failure(error) }
    }
  }

  dispatch(
    adapter: NotebookAdapterLike,
    request: NotebookRequest,
    directory: string,
    signal: AbortSignal,
  ): Promise<NotebookResult> {
    if (request.operation === "read") {
      return adapter.read({ path: request.path, directory, includeOutputs: request.includeOutputs })
    }
    if (request.operation === "edit") {
      return adapter.edit({
        path: request.path,
        directory,
        ...(request.expectedRevision !== undefined ? { expectedRevision: request.expectedRevision } : {}),
        index: request.index,
        edit: request.edit,
      })
    }
    return adapter.execute({
      path: request.path,
      directory,
      expectedRevision: request.expectedRevision,
      index: request.index,
      signal,
    })
  }

  async allowed(directory: string): Promise<string | undefined> {
    const root = await this.canonical(directory).catch(() => undefined)
    if (!root) return undefined
    const known = await Promise.all(
      this.connection.getKnownDirectories().map((dir) => this.canonical(dir).catch(() => undefined)),
    )
    return known.includes(root) ? root : undefined
  }

  context(directory: string): Promise<NotebookBridgeContext> {
    const existing = this.contexts.get(directory)
    if (existing) return existing
    const context = this.create(directory).catch((error: unknown) => {
      this.contexts.delete(directory)
      throw error
    })
    this.contexts.set(directory, context)
    return context
  }
}

export function createNotebookBridge(connection: aks_copilot_connection_service): NotebookBridge {
  return new NotebookBridge(connection)
}

type __G0 = typeof bridgeRequestMethods
export interface NotebookBridge extends __G0 {}
Object.assign(NotebookBridge.prototype, bridgeRequestMethods)
