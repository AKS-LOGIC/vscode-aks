import type { TerminalFont } from "../terminal-font"
import type { aks_copilot_client } from "@aks-copilot/sdk/v2/client"



export type ScriptTerminalKind = "run" | "setup"
export type ScriptTerminalState = "running" | "stopping" | "exited" | "failed"

export const TITLE: Record<ScriptTerminalKind, "Run" | "Setup"> = { run: "Run", setup: "Setup" }

export interface ScriptTerminalConfig {
  projectId?: string
  worktreeId: string
  command: string
  args: string[]
  cwd: string
  env: Record<string, string>
}

export interface ScriptTerminalExit {
  exitCode?: number
  stopped?: boolean
  error?: string
}

export interface ScriptTerminalView {
  terminalId: string
  projectId?: string
  /** null for the LOCAL workspace; RunController retains its internal "local" key. */
  worktreeId: string | null
  kind: ScriptTerminalKind
  title: "Run" | "Setup"
  wsUrl: string
  state: ScriptTerminalState
  exitCode?: number
  font: TerminalFont
}

export interface ScriptTerminalDeps {
  getClient(): aks_copilot_client
  getClientAsync(directory: string): Promise<aks_copilot_client>
  buildWsUrl(ptyID: string, cwd: string): string
  getTerminalFont(): TerminalFont
  emit(terminals: ScriptTerminalView[]): void
  closed(terminalId: string): void
  log(msg: string): void
}

export interface Entry {
  key: string
  kind: ScriptTerminalKind
  terminalId: string
  ptyID: string
  projectId?: string
  worktreeId: string
  cwd: string
  wsUrl: string
  state: ScriptTerminalState
  exitCode?: number
  done: (exit: ScriptTerminalExit) => void
  finished: boolean
  closing?: Promise<void>
}

export interface TerminalMessage {
  type: string
  terminalId?: unknown
  cols?: unknown
  rows?: unknown
}