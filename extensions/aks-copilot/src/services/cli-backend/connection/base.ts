import * as vscode from "vscode"
import { ServerManager } from "../server-manager"
import type { EventSessionTurnClose, aks_copilot_client } from "@aks-copilot/sdk/v2/client"
import type { SdkSSEAdapter, SSEPayload } from "../sdk-sse-adapter"
import type { ServerConfig } from "../types"
import { ExplicitAbortState } from "../explicit-abort"
import type { PermissionResponseResult } from "../../../aks-copilot-provider/handlers/permission-handler"

export type Ctor<T = {}> = new (...a: any[]) => T

export type ConnectionState = "connecting" | "connected" | "disconnected" | "error"
export type SSEEventListener = (event: SSEPayload, directory?: string) => void
export type StateListener = (state: ConnectionState, error?: Error) => void
export type SSEEventFilter = (event: SSEPayload, directory?: string) => boolean
export type NotificationDismissListener = (notificationId: string) => void
export type SessionAcknowledgedListener = (sessionID: string, eventID: string) => void
export type LanguageChangeListener = (locale: string) => void
export type ProfileChangeListener = (data: unknown) => void
export type FavoritesChangeListener = (favorites: Array<{ providerID: string; modelID: string }>) => void
export type ModelSelectorExpandedListener = (value: boolean) => void
export type ClearPendingPromptsListener = () => void
export type DirectoryProvider = () => string[]
const DRAIN_CONCURRENCY = 4

export async function parallel(items: string[], fn: (item: string) => Promise<void>): Promise<void> {
  let next = 0
  const errors = new Map<number, unknown>()
  const worker = async () => {
    while (errors.size === 0) {
      const index = next++
      if (index >= items.length) return
      try {
        await fn(items[index]!)
      } catch (error) {
        errors.set(index, error)
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(DRAIN_CONCURRENCY, items.length) }, worker))
  if (errors.size === 0) return
  const failures = [...errors].sort((a, b) => a[0] - b[0])
  for (const [index, error] of failures.slice(1)) {
    console.warn(`[aks-copilot New] ConnectionService: Additional prompt drain failed for ${items[index]}:`, error)
  }
  throw failures[0]![1]
}

export function isNotFound(err: unknown) {
  if (!err || typeof err !== "object") return false
  const obj = err as Record<string, unknown>
  if (obj.name === "NotFoundError") return true
  if (obj._tag === "NotFound") return true
  if (obj.status === 404) return true
  if (obj.data && typeof obj.data === "object") {
    const data = obj.data as Record<string, unknown>
    return data.name === "NotFoundError" || data._tag === "NotFound"
  }
  return false
}

export function sameSet(a: Set<string>, b: Set<string>): boolean {
  if (a.size !== b.size) return false
  for (const id of a) if (!b.has(id)) return false
  return true
}

// Poll /global/health every 10 seconds.
// This provides a second detection channel for server death independent of the SSE heartbeat.
const HEALTH_POLL_INTERVAL_MS = 10_000
const PERMISSION_RESPONSE_TTL_MS = 60_000
const PERMISSION_RESPONSE_LIMIT = 256

/** Reject all pending network-offline waits for a given directory. */
export async function drainNetworkWaits(client: aks_copilot_client, dir: string) {
  const { data: waits, error: err } = await client.network.list({ directory: dir })
  if (err) throw new Error(`Failed to list network waits for ${dir}: ${String(err)}`)
  if (!waits) return
  for (const w of waits) {
    const { error } = await client.network.reject({ requestID: w.id, directory: dir })
    if (error) throw new Error(`Failed to reject network wait ${w.id}: ${String(error)}`)
  }
}

export async function drainSuggestions(client: aks_copilot_client, directory: string): Promise<void> {
  const { data, error: err } = await client.suggestion.list({ directory })
  if (err) throw new Error(`Failed to list suggestions for ${directory}: ${String(err)}`)
  if (data) {
    for (const s of data) {
      const { error } = await client.suggestion.dismiss({ requestID: s.id, directory })
      if (error) throw new Error(`Failed to dismiss suggestion ${s.id}: ${String(error)}`)
    }
  }
}

export { HEALTH_POLL_INTERVAL_MS, PERMISSION_RESPONSE_TTL_MS, PERMISSION_RESPONSE_LIMIT }

/**
 * Shared connection service that owns the single ServerManager, aks_copilot_client (SDK), and SdkSSEAdapter.
 * Multiple aks_copilot_provider instances subscribe to it for SSE events and state changes.
 */
export class aks_copilot_connection_service_base {
  protected readonly serverManager: ServerManager
  protected client: aks_copilot_client | null = null
  protected sseClient: SdkSSEAdapter | null = null
  protected info: { port: number } | null = null
  protected config: ServerConfig | null = null
  protected state: ConnectionState = "disconnected"
  protected error: Error | null = null
  protected connectPromise: Promise<void> | null = null
  protected healthPollTimer: ReturnType<typeof setInterval> | null = null

  protected readonly eventListeners: Set<SSEEventListener> = new Set()
  protected readonly filteredListeners = new Set<{ filter: SSEEventFilter; listener: SSEEventListener }>()
  protected readonly explicitAborts = new ExplicitAbortState()
  protected readonly stateListeners: Set<StateListener> = new Set()
  protected readonly notificationDismissListeners: Set<NotificationDismissListener> = new Set()
  protected readonly sessionAcknowledgedListeners: Set<SessionAcknowledgedListener> = new Set()
  protected readonly completions = new Map<string, { id: string; event?: EventSessionTurnClose }>()
  protected readonly languageChangeListeners: Set<LanguageChangeListener> = new Set()
  protected readonly profileChangeListeners: Set<ProfileChangeListener> = new Set()
  protected readonly favoritesChangeListeners: Set<FavoritesChangeListener> = new Set()
  protected readonly modelSelectorExpandedListeners: Set<ModelSelectorExpandedListener> = new Set()
  protected readonly clearPendingPromptsListeners: Set<ClearPendingPromptsListener> = new Set()
  protected readonly directoryProviders: Set<DirectoryProvider> = new Set()
  protected rootDirectory: string | undefined = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath
  protected currentDirectory: string | undefined
  protected readonly permissionDirectories: Map<string, string> = new Map()
  protected readonly permissionSessions: Map<string, string> = new Map()
  protected readonly permissionResponses = new Map<
    string,
    {
      sessionID: string
      promise?: Promise<PermissionResponseResult>
      result?: PermissionResponseResult
      expires: number
      discard?: boolean
    }
  >()
  protected permissionRevision = 0
  protected readonly questionDirectories: Map<string, string> = new Map()
  protected questionRevision = 0

  /**
   * Shared mapping used to resolve session scope for events that don't reliably include a sessionID.
   * Used primarily for message.part.updated where only messageID may be present.
   */
  protected readonly messageSessionIdsByMessageId: Map<string, string> = new Map()

  protected readonly viewerId = crypto.randomUUID()
  protected active = true
  protected windowStateDisposable: vscode.Disposable | null = null
  protected checkinTimer: ReturnType<typeof setInterval> | null = null
  /** Provider key → attached (retained for remote control) session IDs. */
  protected readonly attached: Map<string, Set<string>> = new Map()
  /** Provider key → visibly rendered session IDs. */
  protected readonly visible: Map<string, Set<string>> = new Map()
  protected debounceTimer: ReturnType<typeof setTimeout> | null = null
  protected viewedSending = false
  protected viewedDirty = false
  protected unsubRemote: (() => void) | null = null

  constructor(
    context: vscode.ExtensionContext,
    env?: () => Promise<Record<string, string>>,
    private readonly prepare?: (directory: string) => Promise<void>,
  ) {
    this.serverManager = new ServerManager(context, (code, signal) => this.handleServerExit(code, signal), env)
    this.active = vscode.window.state.focused
    this.windowStateDisposable = vscode.window.onDidChangeWindowState((ws) => {
      this.active = ws.focused
      this.flushViewed()
    })
  }

  async prepareTools(directory: string): Promise<void> {
    await this.prepare?.(directory)
  }

  /**
   * Get the shared SDK client. Throws if not connected.
   */
  getClient(): aks_copilot_client {
    if (!this.client || this.state !== "connected") {
      throw new Error("Not connected — call connect() first")
    }
    return this.client
  }

  /**
   * Get the shared SDK client, auto-connecting if not yet started.
   * Accepts an optional directory to use as the workspace root; falls back
   * to the first VS Code workspace folder. Throws if neither is available
   * or if the connection fails.
   */
  async getClientAsync(dir?: string): Promise<aks_copilot_client> {
    if (dir) this.trackDirectory(dir)
    if (this.client && this.state === "connected") return this.client
    const root = dir ?? vscode.workspace.workspaceFolders?.[0]?.uri.fsPath
    if (!root) throw new Error("No workspace folder open")
    this.trackDirectory(root)
    await this.connect(root)
    return this.getClient()
  }

  /** Directories that may own directory-scoped requests on the shared backend. */
  getKnownDirectories(): string[] {
    const dirs = new Set<string>()
    if (this.rootDirectory) dirs.add(this.rootDirectory)
    if (this.currentDirectory) dirs.add(this.currentDirectory)
    for (const provider of this.directoryProviders) {
      for (const dir of provider()) {
        if (dir) dirs.add(dir)
      }
    }
    return [...dirs]
  }

  /**
   * Get server info (port). Returns null if not connected.
   */
  getServerInfo(): { port: number } | null {
    return this.info
  }

  /**
   * Get server config (baseUrl + password). Returns null if not connected.
   * Used by TelemetryProxy to POST events to the CLI server.
   */
  getServerConfig(): ServerConfig | null {
    return this.config
  }

  /**
   * Current connection state.
   */
  getConnectionState(): ConnectionState {
    return this.state
  }

  /**
   * Last connection error. Cleared when a new connection attempt begins.
   */
  getConnectionError(): Error | null {
    return this.error
  }

  /**
   * Subscribe to connection state changes. Returns unsubscribe function.
   */
  onStateChange(listener: StateListener): () => void {
    this.stateListeners.add(listener)
    return () => {
      this.stateListeners.delete(listener)
    }
  }

  protected setState(state: ConnectionState, error?: Error): void {
    this.state = state
    this.error = state === "error" ? (error ?? this.error) : null
    for (const listener of this.stateListeners) {
      listener(state, this.error ?? undefined)
    }
  }

  protected trackDirectory(dir: string): void {
    if (!dir) return
    this.rootDirectory ??= dir
    this.currentDirectory = dir
  }
}

/**
 * Method signatures provided by the mixins below. Declaration merging lets the
 * mixins call one another through `this` without emitting runtime stubs.
 */
export interface aks_copilot_connection_service_base {
  connect(workspaceDir: string): Promise<void>
  handleServerExit(code: number | null, signal: NodeJS.Signals | null): void
  flushViewed(): void
  broadcast(event: SSEPayload, directory?: string): void
  handlePermissionEvent(event: SSEPayload, directory?: string): void
  handleQuestionEvent(event: SSEPayload, directory?: string): void
  clearQuestionDirectory(requestID: string): void
}
