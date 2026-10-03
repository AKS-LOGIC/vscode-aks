import type { ScriptTerminalKind, ScriptTerminalExit, ScriptTerminalView, ScriptTerminalDeps, Entry } from "./types"
import type { aks_copilot_client } from "@aks-copilot/sdk/v2/client"
import { TITLE } from "./types"
import { message } from "../run/manager"
import { key, terminalId, missing as isMissing } from "./shared"


export abstract class ScriptTerminalRuntime {

  protected readonly entries = new Map<string, Entry>()
  protected readonly terminals = new Map<string, Entry>()
  protected readonly ptys = new Map<string, Entry>()
  protected constructor(protected readonly deps: ScriptTerminalDeps) {}



  protected async reconcile(entry: Entry, client: aks_copilot_client): Promise<void> {
    if (!this.current(entry)) return
    try {
      const result = await client.v2.pty.get({ ptyID: entry.ptyID, location: { directory: entry.cwd } })
      const pty = result.data?.data
      if (result.error || !pty) {
        this.missing(
          entry,
          `${TITLE[entry.kind]} terminal is no longer available: ${message(result.error ?? "unknown error")}`,
        )
        return
      }
      if (pty.status === "exited") this.finishExited(entry, pty.exitCode ?? 0)
    } catch (error) {
      this.deps.log(`Failed to read ${TITLE[entry.kind]} terminal: ${message(error)}`)
    }
  }

  protected async stop(entry: Entry): Promise<void> {
    if (!this.current(entry)) return
    if (entry.state === "stopping") {
      await entry.closing
      return
    }
    if (entry.state === "exited" || entry.state === "failed") {
      await this.remove(entry, false)
      return
    }
    entry.state = "stopping"
    this.emit()
    await this.remove(entry, true)
  }

  protected remove(entry: Entry, stopped: boolean): Promise<void> {
    if (entry.closing) return entry.closing
    const task = this.removeEntry(entry, stopped)
    entry.closing = task
    void task.finally(() => {
      if (this.current(entry) && entry.closing === task) entry.closing = undefined
    })
    return task
  }

  protected async removeEntry(entry: Entry, stopped: boolean): Promise<void> {
    try {
      const client = await this.deps.getClientAsync(entry.cwd)
      const result = await client.v2.pty.remove({ ptyID: entry.ptyID, location: { directory: entry.cwd } })
      if (result.error) {
        if (isMissing(result.error)) {
          this.drop(entry)
          this.emit()
          if (stopped) this.done(entry, { stopped: true })
          return
        }
        this.failed(entry, `Failed to remove ${TITLE[entry.kind]} terminal: ${message(result.error)}`)
        return
      }
      this.drop(entry)
      this.emit()
      if (stopped) this.done(entry, { stopped: true })
    } catch (error) {
      this.failed(entry, `Failed to remove ${TITLE[entry.kind]} terminal: ${message(error)}`)
    }
  }

  protected async url(client: aks_copilot_client, kind: ScriptTerminalKind, ptyID: string, cwd: string): Promise<string> {
    try {
      return this.deps.buildWsUrl(ptyID, cwd)
    } catch (error) {
      this.deps.log(`Failed to build ${TITLE[kind]} terminal URL: ${message(error)}`)
      try {
        const result = await client.v2.pty.remove({ ptyID, location: { directory: cwd } })
        if (result.error)
          this.deps.log(`Failed to remove ${TITLE[kind]} terminal after URL failure: ${message(result.error)}`)
      } catch (cleanup) {
        this.deps.log(`Failed to remove ${TITLE[kind]} terminal after URL failure: ${message(cleanup)}`)
      }
      throw error
    }
  }

  protected finishExited(entry: Entry, exitCode: number): void {
    if (!this.current(entry) || entry.state === "exited") return
    entry.state = "exited"
    entry.exitCode = exitCode
    this.emit()
    this.done(entry, { exitCode })
  }

  protected failed(entry: Entry, error: string): void {
    if (!this.current(entry)) return
    this.deps.log(error)
    entry.state = "failed"
    this.emit()
    this.done(entry, { error })
  }

  /**
   * Kill the process tree but retain the terminal as failed with its
   * partial output. Timeouts use this so the user can see how far the
   * script got; user-initiated stops use stop() and drop the tab instead.
   */
  protected kill(entry: Entry, reason: string): void {
    if (!this.current(entry) || (entry.state !== "running" && entry.state !== "stopping")) return
    entry.state = "failed"
    this.emit()
    void this.deps
      .getClientAsync(entry.cwd)
      .then(async (client) => {
        const result = await client.v2.pty.remove({ ptyID: entry.ptyID, location: { directory: entry.cwd } })
        if (result.error) this.deps.log(`Failed to kill ${TITLE[entry.kind]} terminal: ${message(result.error)}`)
      })
      .catch((error) => {
        this.deps.log(`Failed to kill ${TITLE[entry.kind]} terminal: ${message(error)}`)
      })
    this.deps.log(reason)
    this.done(entry, { error: reason })
  }

  protected missing(entry: Entry, error: string): void {
    if (!this.current(entry)) return
    this.deps.log(error)
    this.drop(entry)
    this.emit()
    this.done(entry, { error })
  }

  protected done(entry: Entry, exit: ScriptTerminalExit): void {
    if (entry.finished) return
    entry.finished = true
    entry.done(exit)
  }

  protected drop(entry: Entry): void {
    if (!this.current(entry)) return
    this.entries.delete(entry.key)
    this.terminals.delete(entry.terminalId)
    this.ptys.delete(entry.ptyID)
  }

  protected current(entry: Entry): boolean {
    return this.entries.get(entry.key) === entry
  }

  protected emit(): void {
    const terminals: ScriptTerminalView[] = []
    for (const entry of this.entries.values()) {
      const local = entry.worktreeId === "local" || entry.worktreeId.endsWith(":local")
      const terminal: ScriptTerminalView = {
        terminalId: entry.terminalId,
        ...(entry.projectId ? { projectId: entry.projectId } : {}),
        worktreeId: local ? null : entry.worktreeId,
        kind: entry.kind,
        title: TITLE[entry.kind],
        wsUrl: entry.wsUrl,
        state: entry.state,
        font: this.deps.getTerminalFont(),
      }
      if (entry.exitCode !== undefined) terminal.exitCode = entry.exitCode
      terminals.push(terminal)
    }
    this.deps.emit(terminals)
  }}
