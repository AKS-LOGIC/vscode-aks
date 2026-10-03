import { createKiloClient } from "@aks-copilot/sdk/v2/client"
import { SdkSSEAdapter } from "../sdk-sse-adapter"
import { createDuplicateEventFilter } from "../connection-utils"
import type { ServerConfig } from "../types"
import { HEALTH_POLL_INTERVAL_MS, type Ctor, type aks_copilot_connection_service_base } from "./base"

export function withLifecycle<TBase extends Ctor<aks_copilot_connection_service_base>>(Base: TBase) {
  return class extends Base {
    /**
     * Lazily start server + SSE. Multiple callers share the same promise.
     */
    async connect(workspaceDir: string): Promise<void> {
      this.trackDirectory(workspaceDir)
      if (this.connectPromise) {
        return this.connectPromise
      }
      if (this.state === "connected") {
        return
      }

      // Mark as connecting early so concurrent callers won't start another connection attempt.
      this.setState("connecting")

      this.connectPromise = this.doConnect(workspaceDir)
      try {
        await this.connectPromise
      } catch (error) {
        // If doConnect() fails before SSE can emit a state transition, avoid leaving consumers stuck in "connecting".
        this.setState("error", this.error ?? (error instanceof Error ? error : new Error(String(error))))
        throw error
      } finally {
        this.connectPromise = null
      }
    }

    protected resetConnection(): void {
      this.stopHealthPoll()
      this.stopCheckin()
      const sse = this.sseClient
      this.explicitAborts.clear()
      this.sseClient = null
      sse?.disconnect()
      this.client = null
      this.config = null
      this.info = null
      this.permissionDirectories.clear()
      this.permissionSessions.clear()
      this.permissionResponses.clear()
      this.permissionRevision += 1
      this.questionDirectories.clear()
      this.questionRevision += 1
    }

    handleServerExit(code: number | null, signal: NodeJS.Signals | null): void {
      const reason = signal ? `signal ${signal}` : `code ${code ?? "unknown"}`
      console.warn(`[aks-copilot New] ConnectionService: CLI background process exited with ${reason}`)
      this.resetConnection()
      this.setState("error", new Error(`CLI background process exited with ${reason}. Retry to reconnect.`))
    }

    protected async doConnect(workspaceDir: string): Promise<void> {
      // Never expose a stale SDK client while its replacement server is starting.
      this.resetConnection()

      const server = await this.serverManager.getServer()
      this.info = { port: server.port }

      const config: ServerConfig = {
        baseUrl: `http://127.0.0.1:${server.port}`,
        password: server.password,
      }

      this.config = config

      // Create SDK client with Basic Auth header
      const authHeader = `Basic ${Buffer.from(`kilo:${server.password}`).toString("base64")}`
      const client = createKiloClient({
        baseUrl: config.baseUrl,
        headers: {
          Authorization: authHeader,
        },
      })
      const sse = new SdkSSEAdapter(client)
      const duplicateEvent = createDuplicateEventFilter()
      this.client = client
      this.sseClient = sse

      // Wait until SSE yields its first server event before resolving connect().
      // Initial stream failures are handled by the adapter reconnect loop.
      let resolveConnected: (() => void) | null = null
      let rejectConnected: ((error: Error) => void) | null = null
      const connectedPromise = new Promise<void>((resolve, reject) => {
        resolveConnected = resolve
        rejectConnected = reject
      })

      let didConnect = false

      // Wire SSE events → broadcast to all registered listeners
      sse.onEvent((event, directory) => {
        if (this.sseClient !== sse) return
        // EventV2Bridge also emits these durable compatibility envelopes after their normal live events.
        if (duplicateEvent(event)) return
        this.broadcast(event, directory)
      })

      sse.onError((error) => {
        if (this.sseClient !== sse) return
        this.setState("error", error)
      })

      // Wire SSE state → broadcast to all registered state listeners
      sse.onStateChange((sseState) => {
        if (this.sseClient !== sse) {
          if (!didConnect && sseState === "disconnected") {
            rejectConnected?.(new Error(`SSE connection ended in state: ${sseState}`))
            resolveConnected = null
            rejectConnected = null
          }
          return
        }

        this.setState(sseState)

        if (sseState === "connected") {
          didConnect = true
          resolveConnected?.()
          resolveConnected = null
          rejectConnected = null
          this.flushViewed()
          return
        }

        if (!didConnect && sseState === "disconnected") {
          rejectConnected?.(new Error(`SSE connection ended in state: ${sseState}`))
          resolveConnected = null
          rejectConnected = null
        }
      })

      sse.connect()

      await connectedPromise

      this.startCheckin()
      // Start the independent health poll once we are confirmed connected.
      this.startHealthPoll(config.baseUrl, config.password)
    }

    /**
     * Start polling GET /global/health every 10 seconds.
     * Provides a second detection channel for server death independent of the SSE heartbeat.
     * If the health check fails while we believe we are connected, the SSE client is
     * disconnected so its reconnect loop kicks in immediately.
     */
    protected startHealthPoll(baseUrl: string, password: string): void {
      this.stopHealthPoll()

      this.healthPollTimer = setInterval(async () => {
        if (this.state !== "connected") {
          return
        }
        const healthy = await this.checkHealth(baseUrl, password)
        if (!healthy && this.state === "connected") {
          console.warn("[aks-copilot New] ConnectionService: ❤️‍🩹 Health check failed — forcing SSE reconnect")
          this.sseClient?.reconnect()
        }
      }, HEALTH_POLL_INTERVAL_MS)

      // Don't keep the extension host alive just for the health poll
      this.healthPollTimer.unref?.()
    }

    protected stopHealthPoll(): void {
      if (this.healthPollTimer) {
        clearInterval(this.healthPollTimer)
        this.healthPollTimer = null
      }
    }

    protected async checkHealth(baseUrl: string, password: string): Promise<boolean> {
      try {
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), 3000)
        const res = await fetch(`${baseUrl}/global/health`, {
          headers: { Authorization: `Basic ${Buffer.from(`kilo:${password}`).toString("base64")}` },
          signal: controller.signal,
        })
        clearTimeout(timer)
        return res.ok
      } catch {
        return false
      }
    }

    protected startCheckin(): void {
      this.stopCheckin()
      this.checkinTimer = setInterval(() => this.flushViewed(), 60_000)
      this.checkinTimer.unref?.()
    }

    protected stopCheckin(): void {
      if (this.checkinTimer) {
        clearInterval(this.checkinTimer)
        this.checkinTimer = null
      }
    }

    /**
     * Clean up everything: kill server, close SSE, clear listeners.
     */
    dispose(): void {
      this.stopHealthPoll()
      this.sseClient?.dispose()
      this.serverManager.dispose()
      this.eventListeners.clear()
      this.filteredListeners.clear()
      this.explicitAborts.clear()
      this.stateListeners.clear()
      this.notificationDismissListeners.clear()
      this.sessionAcknowledgedListeners.clear()
      this.completions.clear()
      this.profileChangeListeners.clear()
      this.favoritesChangeListeners.clear()
      this.clearPendingPromptsListeners.clear()
      this.directoryProviders.clear()
      this.rootDirectory = undefined
      this.currentDirectory = undefined
      this.messageSessionIdsByMessageId.clear()
      this.permissionDirectories.clear()
      this.permissionSessions.clear()
      this.permissionResponses.clear()
      this.permissionRevision += 1
      this.questionDirectories.clear()
      this.questionRevision += 1
      if (this.client?.session?.viewed) {
        void this.client.session
          .viewed({ viewer: { id: this.viewerId, active: false }, attached: [], visible: [] })
          .catch(() => {})
      }
      this.attached.clear()
      this.visible.clear()
      if (this.debounceTimer) {
        clearTimeout(this.debounceTimer)
        this.debounceTimer = null
      }
      if (this.checkinTimer) {
        clearInterval(this.checkinTimer)
        this.checkinTimer = null
      }
      this.windowStateDisposable?.dispose()
      this.windowStateDisposable = null
      this.viewedDirty = false
      this.unsubRemote?.()
      this.unsubRemote = null
      this.client = null
      this.sseClient = null
      this.config = null
      this.info = null
      this.state = "disconnected"
      this.error = null
    }
  }
}
