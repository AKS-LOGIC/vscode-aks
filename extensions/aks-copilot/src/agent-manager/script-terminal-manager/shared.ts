import type { ScriptTerminalKind } from "./types"
import path from "node:path"



export function missing(error: unknown): boolean {
  if (!error || typeof error !== "object") return false
  const value = error as Record<string, unknown>
  if (value.status === 404 || value._tag === "PtyNotFoundError") return true
  if (!value.data || typeof value.data !== "object") return false
  const data = value.data as Record<string, unknown>
  return data.status === 404 || data._tag === "PtyNotFoundError"
}

export function key(kind: ScriptTerminalKind, worktreeId: string, projectId?: string): string {
  return `${projectId ?? "single"}:${kind}:${worktreeId}`
}

export function directoryKey(directory: string) {
  const value = path.resolve(directory)
  return process.platform === "win32" ? value.toLowerCase() : value
}

export function terminalId(): string {
  return `script:${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}