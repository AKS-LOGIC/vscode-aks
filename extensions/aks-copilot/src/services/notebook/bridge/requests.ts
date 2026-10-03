import type {
  EventKilocodeNotebookCancelled,
  EventKilocodeNotebookRequested,
  aks_copilot_client,
  NotebookFailure,
  NotebookRequest,
  NotebookResult,
} from "@aks-copilot/sdk/v2/client"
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
} from "../bridge-support"
import type { NotebookBridge } from "../bridge"

export const bridgeRequestMethods = {
  async recover(revision: number): Promise<void> {
    const client = this.connection.getClient()
    for (const directory of this.connection.getKnownDirectories()) {
      try {
        const response = await client.kilocode.notebook.list({ directory })
        if (this.disposed || revision !== this.revision) return
        if (response.error) {
          console.error(`[aks-copilot New] NotebookBridge: could not list requests for ${directory}:`, response.error)
          continue
        }
        for (const request of response.data ?? []) {
          this.request({ id: request.id, type: "aks-copilot.notebook.requested", properties: request }, directory)
        }
      } catch (error) {
        console.error(`[aks-copilot New] NotebookBridge: could not list requests for ${directory}:`, error)
      }
    }
  },
  async reply(requestID: string, directory: string, result: NotebookResult): Promise<boolean> {
    try {
      const response = await this.connection.getClient().kilocode.notebook.reply({ requestID, directory, result })
      if (!response.error) return true
      console.error(`[aks-copilot New] NotebookBridge: reply ${requestID} failed:`, response.error)
      return false
    } catch (error) {
      console.error(`[aks-copilot New] NotebookBridge: reply ${requestID} failed:`, error)
      return false
    }
  },
  async reject(requestID: string, directory: string, error: NotebookFailure): Promise<boolean> {
    try {
      const response = await this.connection.getClient().kilocode.notebook.reject({ requestID, directory, error })
      if (!response.error) return true
      console.error(`[aks-copilot New] NotebookBridge: rejection ${requestID} failed:`, response.error)
      return false
    } catch (cause) {
      console.error(`[aks-copilot New] NotebookBridge: rejection ${requestID} failed:`, cause)
      return false
    }
  },
  rememberOutcome(id: string, outcome: NotebookOutcome): void {
    this.outcomes.set(id, outcome)
    if (this.outcomes.size <= RETAINED_REQUESTS) return
    const oldest = this.outcomes.keys().next().value
    if (oldest !== undefined) this.outcomes.delete(oldest)
  },
  rememberOrigin(id: string, origin: RequestOrigin): void {
    this.origins.set(id, origin)
    if (this.origins.size <= RETAINED_REQUESTS) return
    const oldest = this.origins.keys().next().value
    if (oldest !== undefined) this.origins.delete(oldest)
  },
  remember(set: Set<string>, id: string): void {
    set.add(id)
    if (set.size <= RETAINED_REQUESTS) return
    const oldest = set.keys().next().value
    if (oldest !== undefined) set.delete(oldest)
  },
} satisfies ThisType<NotebookBridge>
