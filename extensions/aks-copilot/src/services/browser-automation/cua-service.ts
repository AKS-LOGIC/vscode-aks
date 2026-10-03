import * as vscode from "vscode"
import type { aks_copilot_client } from "@aks-copilot/sdk/v2/client"
import type { aks_copilot_connection_service } from "../cli-backend"
import { canonicalizePath, samePath } from "../../agent-manager/project/paths"
import { cuaCommand, cuaDriverMissingError, cuaDriverPath, cuaEnvironment } from "./cua"
import { BACKEND_CONFIG_KEYS, CUA_SERVER, cuaNeeded } from "./backends"

/**
 * Registers the CUA driver MCP server (`cua-driver mcp --direct`) as `aks-copilot-cua`.
 *
 * One server backs both browser automation and browser-backed search when CUA is
 * selected for either, so it is owned by neither of the two feature services.
 * CUA's browser tools are the search mechanism: the driver navigates a SERP and
 * returns the page snapshot, and its background delivery keeps the user's
 * pointer and focus untouched.
 *
 * The chosen backend has no fallback: a missing binary or a failed registration
 * raises an actionable error.
 */
export class CuaDriverService implements vscode.Disposable {
  private readonly disposables: vscode.Disposable[] = []
  private readonly registered = new Set<string>()
  private queue: Promise<void> = Promise.resolve()
  private disposed = false
  private lastError: Error | undefined

  constructor(
    private readonly connectionService: aks_copilot_connection_service,
    private readonly context: vscode.ExtensionContext,
    private readonly wait = 15_000,
  ) {
    this.disposables.push(
      vscode.workspace.onDidChangeConfiguration((event) => {
        if (!BACKEND_CONFIG_KEYS.some((key) => event.affectsConfiguration(key))) return
        void this.syncWithSettings()
      }),
      vscode.workspace.onDidChangeWorkspaceFolders(() => this.enqueue(() => this.apply(true))),
      {
        dispose: connectionService.onEvent((event) => {
          if (event.type !== "server.instance.disposed") return
          return this.enqueue(async () => {
            if (this.disposed) return
            const root = canonicalizePath(event.properties.directory)
            const dirs = [...new Set([...this.registered, ...this.directories()])].filter((dir) =>
              samePath(canonicalizePath(dir), root),
            )
            if (!dirs.length) return
            for (const dir of dirs) this.registered.delete(dir)
            await this.apply(true)
          })
        }),
      },
    )
  }

  syncWithSettings(): Promise<void> {
    return this.enqueue(() => this.apply())
  }

  reregisterIfEnabled(): Promise<void> {
    return this.enqueue(() => this.apply())
  }

  ready(directory: string): Promise<void> {
    const task = this.enqueue(async () => {
      if (this.disposed || !this.enabled() || !vscode.workspace.isTrusted) return
      const dir = this.directories().find((dir) => samePath(canonicalizePath(dir), canonicalizePath(directory)))
      if (!dir) return
      const client = this.getClient()
      if (!client) throw new Error("CUA browser backend is waiting for the CLI connection.")
      const { data: status } = await client.mcp.status({ directory: dir }, { throwOnError: true })
      const server = status[CUA_SERVER]
      if (server?.status === "connected") return
      if (server?.status === "failed") {
        const detail = (server as { error?: string }).error
        throw CuaDriverService.failure(detail)
      }
      this.registered.delete(dir)
      if (!this.enabled()) return
      await this.register([dir])
      if (this.enabled() && !this.registered.has(dir)) {
        throw this.lastError ?? CuaDriverService.failure()
      }
    })
    return CuaDriverService.bounded(task, this.wait)
  }

  private static failure(detail?: string): Error {
    return new Error(
      `The CUA browser backend could not connect${detail ? ` (${detail})` : ""}. ` +
        "Check the Extension Host output, or select a different browser backend in Web Tools. No fallback is used.",
    )
  }

  private static async bounded(task: Promise<void>, wait: number): Promise<void> {
    const limit = Promise.withResolvers<"timeout">()
    const timer = setTimeout(() => limit.resolve("timeout"), wait)
    const outcome = task.then(
      () => undefined,
      (error) => {
        console.warn("[aks-copilot New] CuaDriverService: readiness failed:", error)
        return { error }
      },
    )
    void outcome.then(() => clearTimeout(timer))
    const result = await Promise.race([outcome, limit.promise])
    if (result === "timeout") {
      throw new Error(
        `The CUA browser backend did not start within ${Math.round(wait / 1000)}s. ` +
          "Check the Extension Host output and the cua-driver executable. No fallback backend is used.",
      )
    }
    if (result) throw result.error
  }

  private enqueue(task: () => Promise<void>): Promise<void> {
    const next = this.queue.then(task, task)
    this.queue = next.then(
      () => undefined,
      () => undefined,
    )
    return next
  }

  private async apply(reconcile = false): Promise<void> {
    if (this.disposed) return
    if (!this.enabled()) {
      await this.unregister()
      return
    }
    if (!vscode.workspace.isTrusted) {
      console.warn("[aks-copilot New] CuaDriverService: Workspace is not trusted, skipping the CUA MCP")
      return
    }
    const dirs = this.directories()
    const removed = [...this.registered].filter((dir) => !dirs.includes(dir))
    if (removed.length) await this.unregister(removed)
    await this.register(reconcile ? dirs.filter((dir) => !this.registered.has(dir)) : dirs)
  }

  private enabled(): boolean {
    return cuaNeeded()
  }

  private directories(): string[] {
    const folders = vscode.workspace.workspaceFolders ?? []
    const dirs = folders.length > 0 ? folders.map((folder) => folder.uri.fsPath) : [process.cwd()]
    return [...new Set(dirs)]
  }

  private async register(dirs: string[]): Promise<void> {
    const client = this.getClient()
    if (!client || dirs.length === 0) return
    const driver = cuaDriverPath(this.context.extensionPath)
    if (!driver) {
      // Keep the sharp error for ready() instead of failing an unhandled
      // settings-sync promise; readiness is where the user feels it.
      this.lastError = cuaDriverMissingError(this.context.extensionPath)
      console.error("[aks-copilot New] CuaDriverService:", this.lastError.message)
      return
    }
    const command = cuaCommand(driver)
    const environment = cuaEnvironment(this.context)
    let failure: Error | undefined
    for (const directory of dirs) {
      try {
        const { data: status } = await client.mcp.add(
          {
            name: CUA_SERVER,
            config: { type: "local", command, environment, enabled: true, timeout: 60000 },
            directory,
          },
          { throwOnError: true },
        )
        if (status[CUA_SERVER]?.status === "connected") {
          this.registered.add(directory)
          continue
        }
        this.registered.delete(directory)
        const server = status[CUA_SERVER]
        if (server?.status === "failed") {
          const detail = (server as { error?: string }).error
          failure = new Error(`CUA driver MCP failed to start${detail ? `: ${detail}` : ""}`)
        }
      } catch (error) {
        this.registered.delete(directory)
        failure = error instanceof Error ? error : new Error(String(error))
      }
    }
    if (this.registered.size > 0) {
      this.lastError = undefined
      return
    }
    this.lastError = failure
    if (failure) console.error("[aks-copilot New] CuaDriverService: Failed to register MCP server:", failure)
  }

  private async unregister(dirs = [...this.registered]): Promise<void> {
    const client = this.getClient()
    if (!client) return
    for (const directory of dirs) {
      try {
        await client.mcp.disconnect({ name: CUA_SERVER, directory }, { throwOnError: true })
        this.registered.delete(directory)
      } catch (error) {
        console.error("[aks-copilot New] CuaDriverService: Failed to disconnect MCP server:", error)
      }
    }
  }

  private getClient(): aks_copilot_client | null {
    try {
      return this.connectionService.getClient()
    } catch {
      return null
    }
  }

  dispose(): void {
    this.disposed = true
    for (const disposable of this.disposables) disposable.dispose()
    this.disposables.length = 0
  }
}
