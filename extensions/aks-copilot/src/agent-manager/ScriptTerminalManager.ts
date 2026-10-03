import type { aks_copilot_client } from "@aks-copilot/sdk/v2/client"
import path from "node:path"
import type { TerminalFont } from "./terminal-font"
import { message, type RunHandle } from "./run/manager"
import { block } from "./pty-cleanup"
import type { ScriptTerminalKind, ScriptTerminalState, ScriptTerminalConfig, ScriptTerminalExit, ScriptTerminalView, ScriptTerminalDeps, Entry, TerminalMessage } from "./script-terminal-manager/types"
import { missing, key, directoryKey, terminalId } from "./script-terminal-manager/shared"
import { ScriptTerminalRuntime } from "./script-terminal-manager/runtime"
export { missing, key, directoryKey, terminalId } from "./script-terminal-manager/shared"
export type { ScriptTerminalKind, ScriptTerminalState, ScriptTerminalConfig, ScriptTerminalExit, ScriptTerminalView, ScriptTerminalDeps, Entry, TerminalMessage } from "./script-terminal-manager/types"
import { TITLE } from "./script-terminal-manager/types"
export { TITLE } from "./script-terminal-manager/types"

/**
 * Owns extension-host script PTYs independently from webview terminal routing.
 * Exited records stay available for output replay until the user closes them.
 */
export class ScriptTerminalManager extends ScriptTerminalRuntime {
  private readonly creates = new Map<string, Set<Promise<unknown>>>()
  private readonly blocked = new Map<string, number>()

  constructor(deps: ScriptTerminalDeps) { super(deps);}

  async start(
    kind: ScriptTerminalKind,
    config: ScriptTerminalConfig,
    done: (exit: ScriptTerminalExit) => void,
  ): Promise<RunHandle> {
    const directory = directoryKey(config.cwd)
    if (this.blocked.has(directory)) throw new Error(`PTY directory is being removed: ${config.cwd}`)
    const task = this.startImpl(kind, config, done)
    const creates = this.creates.get(directory) ?? new Set<Promise<unknown>>()
    if (!this.creates.has(directory)) this.creates.set(directory, creates)
    creates.add(task)
    try {
      return await task
    } finally {
      creates.delete(task)
      if (creates.size === 0) this.creates.delete(directory)
    }
  }

  async blockDirectory(directory: string) {
    const target = directoryKey(directory)
    return block(target, this.blocked, this.creates.get(target))
  }

  async closeDirectory(directory: string): Promise<void> {
    const target = directoryKey(directory)
    const entries = [...this.entries.values()].filter((entry) => directoryKey(entry.cwd) === target)
    const results = await Promise.all(entries.map((entry) => this.close(entry.terminalId, true)))
    if (results.some((result) => !result)) throw new Error(`Failed to close script terminals in ${directory}`)
  }

  private async startImpl(
    kind: ScriptTerminalKind,
    config: ScriptTerminalConfig,
    done: (exit: ScriptTerminalExit) => void,
  ): Promise<RunHandle> {
    const id = key(kind, config.worktreeId, config.projectId)
    const prior = this.entries.get(id)
    if (prior) {
      if (prior.state === "running" || prior.state === "stopping")
        throw new Error(`${TITLE[kind]} terminal is already active`)
      await this.remove(prior, false)
      if (this.entries.has(id)) throw new Error(`Failed to remove previous ${TITLE[kind]} terminal`)
    }

    const client = await this.deps.getClientAsync(config.cwd).catch((error) => {
      const detail = message(error)
      this.deps.log(`${TITLE[kind]} terminal create failed: ${detail}`)
      throw new Error(detail)
    })
    const created = await client.v2.pty
      .create({
        location: { directory: config.cwd },
        command: config.command,
        args: config.args,
        cwd: config.cwd,
        env: config.env,
        title: TITLE[kind],
      })
      .catch((error) => {
        const detail = message(error)
        this.deps.log(`${TITLE[kind]} terminal create failed: ${detail}`)
        throw new Error(detail)
      })
    const pty = created.data?.data
    if (created.error || !pty) {
      const detail = message(created.error ?? "unknown error")
      this.deps.log(`${TITLE[kind]} terminal create failed: ${detail}`)
      throw new Error(`Failed to create ${TITLE[kind]} terminal: ${detail}`)
    }

    const wsUrl = await this.url(client, kind, pty.id, config.cwd)
    const entry: Entry = {
      key: id,
      kind,
      terminalId: terminalId(),
      ptyID: pty.id,
      projectId: config.projectId,
      worktreeId: config.worktreeId,
      cwd: config.cwd,
      wsUrl,
      state: "running",
      done,
      finished: false,
    }
    this.entries.set(entry.key, entry)
    this.terminals.set(entry.terminalId, entry)
    this.ptys.set(entry.ptyID, entry)
    this.emit()

    await this.reconcile(entry, client)

    return {
      stop: () => this.stop(entry),
      kill: (reason) => this.kill(entry, reason),
    }
  }

  /** Return true only for close/resize messages owned by a script terminal. */
  intercept(msg: TerminalMessage): boolean {
    const id = msg.terminalId
    if (typeof id !== "string" || !this.terminals.has(id)) return false
    if (msg.type === "agentManager.terminal.close") {
      void this.close(id).then((closed) => {
        if (closed) this.deps.closed(id)
      })
      return true
    }
    if (msg.type === "agentManager.terminal.stop") {
      // Deliberate user stop: always allowed, even for a running Setup
      // script whose accidental close is blocked.
      void this.close(id, true).then((closed) => {
        if (closed) this.deps.closed(id)
      })
      return true
    }
    if (msg.type !== "agentManager.terminal.resize") return false
    if (typeof msg.cols !== "number" || typeof msg.rows !== "number") return true
    void this.resize(id, msg.cols, msg.rows)
    return true
  }

  exited(ptyID: string, exitCode: number): void {
    const entry = this.ptys.get(ptyID)
    if (!entry) return
    this.finishExited(entry, exitCode)
  }

  deleted(ptyID: string): void {
    const entry = this.ptys.get(ptyID)
    if (!entry) return
    const state = entry.state
    if (state === "failed") {
      // Retained failure (e.g. after a timeout kill): the backend PTY is
      // gone now, but the tab and its output stay until the user closes it.
      this.ptys.delete(ptyID)
      return
    }
    this.drop(entry)
    this.emit()
    if (state === "stopping") {
      this.done(entry, { stopped: true })
      return
    }
    if (state === "running") this.done(entry, { error: `${TITLE[entry.kind]} terminal was removed before it exited` })
  }

  snapshot(): void {
    this.emit()
  }

  owns(ptyID: string): boolean {
    return this.ptys.has(ptyID)
  }

  /** True while a script of this kind is running or stopping for the worktree. */
  active(kind: ScriptTerminalKind, worktreeId: string, projectId?: string): boolean {
    const entry = this.entries.get(key(kind, worktreeId, projectId))
    return entry?.state === "running" || entry?.state === "stopping"
  }

  async sync(): Promise<void> {
    await Promise.all(
      [...this.entries.values()].map(async (entry) => {
        const client = await this.deps.getClientAsync(entry.cwd).catch((error) => {
          this.deps.log(`Failed to reconnect ${TITLE[entry.kind]} terminal: ${message(error)}`)
          return undefined
        })
        if (client) await this.reconcile(entry, client)
      }),
    )
  }

  async clear(kind: ScriptTerminalKind, worktreeId: string, projectId?: string): Promise<boolean> {
    const entry = this.entries.get(key(kind, worktreeId, projectId))
    if (!entry) return true
    return this.close(entry.terminalId, true)
  }

  /**
   * User-initiated tab close. A running Setup script must keep its output
   * and finish (or time out) on its own, so only forced paths (worktree
   * deletion, shutdown, timeout) may tear it down early.
   */
  async close(terminalId: string, force = false): Promise<boolean> {
    const entry = this.terminals.get(terminalId)
    if (!entry) return true
    if (!force && entry.kind === "setup" && (entry.state === "running" || entry.state === "stopping")) {
      this.deps.log(`Ignored close for ${TITLE[entry.kind]} terminal while it is running`)
      return false
    }
    if (entry.state === "running") {
      await this.stop(entry)
      return !this.terminals.has(terminalId)
    }
    if (entry.state === "stopping") {
      await entry.closing
      return !this.terminals.has(terminalId)
    }
    await this.remove(entry, false)
    return !this.terminals.has(terminalId)
  }

  async resize(terminalId: string, cols: number, rows: number): Promise<void> {
    const entry = this.terminals.get(terminalId)
    if (!entry) return
    try {
      const client = this.deps.getClient()
      const result = await client.v2.pty.update({
        ptyID: entry.ptyID,
        location: { directory: entry.cwd },
        size: { cols, rows },
      })
      if (!result.error) return
      this.deps.log(`${TITLE[entry.kind]} terminal resize failed (${terminalId}): ${message(result.error)}`)
    } catch (error) {
      this.deps.log(`${TITLE[entry.kind]} terminal resize failed (${terminalId}): ${message(error)}`)
    }
  }

  async dispose(): Promise<void> {
    await Promise.all([...this.terminals.keys()].map((terminalId) => this.close(terminalId, true)))
  }
}
