import { realpath } from "node:fs/promises"
import type { aks_copilot_client, NotebookFailure, NotebookResult } from "@aks-copilot/sdk/v2/client"
import { FileIgnoreController } from "../autocomplete/shims/FileIgnoreController"
import type { ConnectionState } from "../cli-backend/connection-service"
import type { SSEPayload } from "../cli-backend/sdk-sse-adapter"
import { NotebookAdapter } from "./adapter"
import { NotebookError } from "./path"

export const RETAINED_REQUESTS = 1_000
export const CODES = new Set<NotebookFailure["code"]>([
  "cancelled",
  "closed",
  "disconnected",
  "execution_failed",
  "invalid_cell",
  "invalid_path",
  "no_kernel",
  "not_found",
  "stale_revision",
  "timeout",
  "unsupported",
])

export type NotebookAdapterLike = Pick<NotebookAdapter, "read" | "edit" | "execute">

export interface NotebookBridgeContext {
  adapter: NotebookAdapterLike
  refresh?(): Promise<void>
  dispose(): void
}

export interface NotebookBridgeOptions {
  create?: (directory: string) => Promise<NotebookBridgeContext>
  canonical?: (directory: string) => Promise<string>
}

export interface NotebookConnection {
  onEvent(listener: (event: SSEPayload, directory?: string) => void): () => void
  onStateChange(listener: (state: ConnectionState, error?: Error) => void): () => void
  getClient(): aks_copilot_client
  getKnownDirectories(): string[]
}

export interface ActiveRequest {
  controller: AbortController
  cancelled: boolean
}

export interface RequestOrigin {
  directory: string
  root: string
  sessionID: string
}

export type NotebookOutcome = { result: NotebookResult } | { error: NotebookFailure }

export async function createContext(directory: string): Promise<NotebookBridgeContext> {
  const controller = new FileIgnoreController(directory)
  await controller.initialize()
  return {
    adapter: new NotebookAdapter(controller),
    refresh: () => controller.initialize(),
    dispose: () => controller.dispose(),
  }
}

export function failure(error: unknown): NotebookFailure {
  const detail = error instanceof Error ? error.message : String(error)
  const message = (detail || "Notebook operation failed without an error message").slice(0, 10_000)
  if (error instanceof NotebookError && CODES.has(error.code as NotebookFailure["code"])) {
    return {
      code: error.code as NotebookFailure["code"],
      message,
      ...(error.path !== undefined ? { path: error.path } : {}),
      ...(error.index !== undefined ? { index: error.index } : {}),
      ...(error.currentRevision !== undefined ? { currentRevision: error.currentRevision } : {}),
    }
  }
  return { code: "execution_failed", message }
}
