import { overview, prompt, type FailureCode, type Overview, type OverviewFilter } from "../orchestration-domain"
import type { ManagedSession, WorktreeStateManager } from "../WorktreeStateManager"
import type { LocalStats, WorktreeStats } from "../GitStatsPoller"
import type { PRStatus } from "../types"
import type { SSEPayload } from "../../services/cli-backend/sdk-sse-adapter"
import type { ConnectionState } from "../../services/cli-backend/connection-service"
import type { aks_copilot_client } from "@aks-copilot/sdk/v2/client"



export const RETAINED = 1_000
export const MAX_PROMPT = 100_000
export const MAX_CONTEXT = 4_000

export interface RequestBase {
  id: string
  sessionID: string
}

export type Request =
  | (RequestBase & { operation: "overview"; filter?: OverviewFilter })
  | (RequestBase & {
      operation: "prompt"
      targetSessionID: string
      sourceSessionID?: string
      prompt: string
      replyTo?: string
    })
  | (RequestBase & { operation: "stop"; targetSessionID: string })
  | (RequestBase & { operation: "move"; targetSessionID: string; sectionID: string | null })
  | (RequestBase & { operation: "answer"; targetSessionID: string; questionID?: string; answers: string[][] })

export type Result =
  | { operation: "overview"; overview: Overview }
  | { operation: "prompt"; sessionID: string; delivered: true }
  | { operation: "stop"; sessionID: string; stopped: true }
  | { operation: "move"; sessionID: string; sectionID: string | null; moved: true }
  | { operation: "answer"; sessionID: string; questionID: string; resolved: true }

export interface Failure {
  code: FailureCode | "cancelled" | "disconnected" | "timeout"
  message: string
}

export interface Options {
  root(directory?: string): string | undefined
  ready(directory?: string): Promise<WorktreeStateManager | undefined>
  state(directory?: string): WorktreeStateManager | undefined
  stats(directory?: string): Promise<{ worktrees: WorktreeStats[]; local?: LocalStats }>
  prs(directory?: string): Map<string, PRStatus>
  push(directory?: string): void
  resolve?(sessionID: string, directory?: string): ManagedSession | undefined
  managed(sessionID: string, directory?: string): boolean
  close(sessionID: string, directory?: string): Promise<void>
  directories?(): string[]
  log(...args: unknown[]): void
}

export interface Connection {
  onEvent(listener: (event: SSEPayload, directory?: string) => void): () => void
  onStateChange(listener: (state: ConnectionState, error?: Error) => void): () => void
  registerDirectoryProvider(provider: () => string[]): () => void
  getKnownDirectories(): string[]
  getClient(): aks_copilot_client
  getClientAsync(directory?: string): Promise<aks_copilot_client>
}

export interface Active {
  controller: AbortController
  cancelled: boolean
}

export interface Origin {
  directory: string
  sessionID: string
}

export interface ReplyRoute {
  directory: string
  sessionID: string
  targetSessionID: string
  prompt: string
}

export interface PeerMeta {
  kind: "request"
  requestID: string
  sourceSessionID: string
  sourceDirectory: string
  targetSessionID: string
  prompt: string
}

export type Outcome = { result: Result } | { error: Failure }