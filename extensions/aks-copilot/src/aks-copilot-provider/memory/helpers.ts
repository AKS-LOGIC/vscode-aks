import { isMemoryOperation, type MemoryOperation } from "@aks-copilot/memory/commands"
import { MemorySchema } from "@aks-copilot/memory/schema"
import type { aks_copilot_client, Session } from "@aks-copilot/sdk/v2/client"

/** Shared types, constants, and pure helpers for the memory provider. */

export type MemorySourceFile = MemorySchema.Source
export type MemoryApi = aks_copilot_client["memory"]
export const CACHE_LIMIT = 8
export const STORED_LIMIT = 16
export const NO_PROJECT = "No active project for memory. Open a file in the target folder to manage its memory."

export type aks_copilot_provider_memory_message = {
  operation: MemoryOperation
  sessionID?: string
  mode?: "status" | "on" | "off"
  confirm?: boolean
  text?: string
  query?: string
  key?: string
  file?: MemorySourceFile
  section?: string
}

export type aks_copilot_provider_memory_input = {
  client(): aks_copilot_client | undefined
  session(): Session | undefined
  /** Project directory for memory operations, or undefined when project scope is disabled. */
  dir(sessionID?: string): string | undefined
  post(message: unknown): void
}

export function file(value: unknown): MemorySourceFile | undefined {
  return MemorySchema.source(value)
}

export function operation(value: unknown): MemoryOperation | undefined {
  return isMemoryOperation(value) ? value : undefined
}

export function mode(value: unknown) {
  if (value === "status" || value === "on" || value === "off") return value
  return undefined
}

export function memory(client: aks_copilot_client | undefined): MemoryApi | undefined {
  return (client as { memory?: MemoryApi } | undefined)?.memory
}

export function count(text: string) {
  return text.split("\n").filter((line) => line.trim().startsWith("- ")).length
}

export function stored(text: string) {
  return text
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => {
      const marker = line.indexOf(":: ")
      return marker === -1 ? line : line.slice(marker + 3)
    })
}

export function request(input: Record<string, unknown>): { value: aks_copilot_provider_memory_message } | { error: string } {
  const op = operation(input.operation)
  if (!op) return { error: "Unknown memory operation" }
  const source = file(input.file)
  if (input.file !== undefined && !source) return { error: "Invalid memory source file" }
  return {
    value: {
      operation: op,
      sessionID: typeof input.sessionID === "string" ? input.sessionID : undefined,
      mode: mode(input.mode),
      confirm: input.confirm === true,
      text: typeof input.text === "string" ? input.text : undefined,
      query: typeof input.query === "string" ? input.query : undefined,
      key: typeof input.key === "string" ? input.key : undefined,
      file: source,
      section: typeof input.section === "string" ? input.section : undefined,
    },
  }
}
