import * as path from "node:path"
import * as vscode from "vscode"
import type { aks_copilot_client } from "@aks-copilot/sdk/v2/client"
import type { aks_copilot_connection_service } from "../cli-backend"
import { canonicalizePath, samePath } from "../../agent-manager/project/paths"
import { ensureRunning } from "../browser-automation/launch"
import { searchBackend } from "../browser-automation/backends"
import {
  missingPythonError,
  missingRuntimeError,
  nodriverChromePath,
  nodriverEnvironment,
  nodriverInterpreter,
  nodriverProfileDir,
  nodriverRuntimePresent,
  nodriverScript,
} from "../browser-automation/nodriver"
import { enablePatch, readPrior, restorePatch, type OverlayPrior } from "./overlay"

const PRIOR_KEY = "kilo.browserSearch.overlayPrior"

/**
 * Registers the browser-backed `websearch` MCP server and neutralizes the
 * inbuilt search while it is enabled.
 *
 * The MCP server is the bundled `dist/browser-search-mcp.js`, spawned with the
 * extension host's own Node runtime (ELECTRON_RUN_AS_NODE) so no separate Node
 * install is required. The server name `aks-copilot-search` produces the tool id
 * `aks-copilot-search_websearch` (opencode sanitizes `server_tool`).
 *
 * The inbuilt `websearch` tool is denied through the config overlay
 * (`permission.websearch = "deny"`, `tools.websearch = false`) and restored on
 * disable, so the user's config is not permanently changed.
 */
export class BrowserSearchService implements vscode.Disposable {
  private static readonly MCP_SERVER_NAME = "aks-copilot-search"
  private readonly disposables: vscode.Disposable[] = []
  private readonly registered = new Set<string>()
  private queue: Promise<void> = Promise.resolve()
  private disposed = false

  constructor(
    private readonly connectionService: aks_copilot_connection_service,
    private readonly context: vscode.ExtensionContext,
  ) {
    this.disposables.push(
      vscode.workspace.onDidChangeConfiguration((event) => {
        if (
          !event.affectsConfiguration("aks-copilot.new.searchViaBrowser") &&
          !event.affectsConfiguration("aks-copilot.new.searchBackend") &&
          !event.affectsConfiguration("aks-copilot.new.searchEngine") &&
          !event.affectsConfiguration("aks-copilot.new.searchEngineCustomUrl") &&
          !event.affectsConfiguration("aks-copilot.new.browserAutomation.mode") &&
          !event.affectsConfiguration("aks-copilot.new.browserAutomation.backend") &&
          !event.affectsConfiguration("aks-copilot.new.browserAutomation.headless")
        ) {
          return
        }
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
      // CUA search is served by CuaDriverService's `aks-copilot-cua`, not `aks-copilot-search`.
      if (this.disposed || !this.enabled() || searchBackend() === "cua" || !vscode.workspace.isTrusted) return
      const dir = this.directories().find((dir) => samePath(canonicalizePath(dir), canonicalizePath(directory)))
      if (!dir) return
      const client = this.getClient()
      if (!client) return
      const { data: status } = await client.mcp.status({ directory: dir }, { throwOnError: true })
      const server = status[BrowserSearchService.MCP_SERVER_NAME]
      if (server?.status === "connected") return
      if (server?.status === "failed") {
        const detail = (server as { error?: string }).error
        throw new Error(`Browser search MCP failed to start${detail ? `: ${detail}` : ""}`)
      }
      this.registered.delete(dir)
      if (!this.enabled()) return
      await this.register([dir])
    })
    return task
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
      await this.removeOverlay()
      return
    }
    if (!vscode.workspace.isTrusted) return
    // With CUA, search is handled by the CUA browser tools (`aks-copilot-cua`). Drop
    // the structured `aks-copilot-search` server; the overlay still disables the
    // inbuilt websearch so the agent reaches for CUA instead.
    if (searchBackend() === "cua") {
      await this.unregister()
      await this.applyOverlay()
      return
    }
    // The CDP backend drives the user's Vivaldi and needs it running with the
    // debug port; the nodriver backend launches its own system Chrome.
    if (searchBackend() === "browser") await this.ensureBrowser()
    const dirs = this.directories()
    const removed = [...this.registered].filter((dir) => !dirs.includes(dir))
    if (removed.length) await this.unregister(removed)
    await this.register(reconcile ? dirs.filter((dir) => !this.registered.has(dir)) : dirs)
    await this.applyOverlay()
  }

  private enabled(): boolean {
    // Browser search is driven by its own setting. It launches or attaches to
    // the user's Vivaldi itself, so it must not depend on the separate browser
    // automation mode toggle (which the user may never have persisted).
    return vscode.workspace.getConfiguration("aks-copilot.new").get<boolean>("searchViaBrowser", false) === true
  }

  private command(): string[] {
    if (searchBackend() === "nodriver") {
      if (!nodriverRuntimePresent(this.context.extensionPath)) throw missingRuntimeError()
      const python = nodriverInterpreter()
      if (!python) throw missingPythonError()
      return [python, nodriverScript(this.context.extensionPath, "mcp_search.py")]
    }
    const script = path.join(this.context.extensionPath, "dist", "browser-search-mcp.js")
    return [process.execPath, script]
  }

  private environment(): Record<string, string> {
    const config = vscode.workspace.getConfiguration("aks-copilot.new")
    if (searchBackend() === "nodriver") {
      const automation = vscode.workspace.getConfiguration("aks-copilot.new.browserAutomation")
      return nodriverEnvironment({
        headless: automation.get<boolean>("headless", false),
        chromePath: nodriverChromePath(),
        profileDir: nodriverProfileDir(this.context.globalStorageUri.fsPath, "search"),
        searchEngine: config.get<string>("searchEngine", "google"),
        searchCustomUrl: config.get<string>("searchEngineCustomUrl", ""),
      })
    }
    return {
      ELECTRON_RUN_AS_NODE: "1",
      KILO_SEARCH_ENGINE: config.get<string>("searchEngine", "google"),
      KILO_SEARCH_CUSTOM_URL: config.get<string>("searchEngineCustomUrl", ""),
    }
  }

  private directories(): string[] {
    const folders = vscode.workspace.workspaceFolders ?? []
    const dirs = folders.length > 0 ? folders.map((folder) => folder.uri.fsPath) : [process.cwd()]
    return [...new Set(dirs)]
  }

  /**
   * Browser search needs the user's Vivaldi with the debug port. When it is
   * missing or running without the port, close and relaunch it so the user does
   * not have to. A failure is logged, never fatal; the MCP reports the
   * actionable error when it cannot attach.
   */
  private async ensureBrowser(): Promise<void> {
    try {
      await ensureRunning()
    } catch (error) {
      console.error("[aks-copilot New] BrowserSearchService: External browser is not available:", error)
    }
  }

  private async register(dirs: string[]): Promise<void> {
    const client = this.getClient()
    if (!client || dirs.length === 0) return
    let command: string[]
    let environment: Record<string, string>
    try {
      command = this.command()
      environment = this.environment()
    } catch (error) {
      console.error("[aks-copilot New] BrowserSearchService: Search backend is not available:", error)
      return
    }
    for (const directory of dirs) {
      try {
        const { data: status } = await client.mcp.add(
          {
            name: BrowserSearchService.MCP_SERVER_NAME,
            config: { type: "local", command, environment, enabled: true, timeout: 60000 },
            directory,
          },
          { throwOnError: true },
        )
        if (status[BrowserSearchService.MCP_SERVER_NAME]?.status === "connected") {
          this.registered.add(directory)
          continue
        }
        this.registered.delete(directory)
      } catch (error) {
        this.registered.delete(directory)
        console.error("[aks-copilot New] BrowserSearchService: Failed to register MCP server:", error)
      }
    }
  }

  private async unregister(dirs = [...this.registered]): Promise<void> {
    const client = this.getClient()
    if (!client) return
    for (const directory of dirs) {
      try {
        await client.mcp.disconnect({ name: BrowserSearchService.MCP_SERVER_NAME, directory }, { throwOnError: true })
        this.registered.delete(directory)
      } catch (error) {
        console.error("[aks-copilot New] BrowserSearchService: Failed to disconnect MCP server:", error)
      }
    }
  }

  private async applyOverlay(): Promise<void> {
    const client = this.getClient()
    if (!client) return
    const prior = this.context.globalState.get<OverlayPrior>(PRIOR_KEY)
    if (prior) return
    const directory = this.directories()[0]
    if (!directory) return
    try {
      const { data } = await client.config.overlay({ directory, scope: "global" }, { throwOnError: true })
      const target = data?.targets?.global
      if (!target?.writable) return
      await client.config.overlayUpdate(
        {
          scope: "global",
          set: enablePatch().set,
          directory,
          expected: { path: target.path, revision: target.revision },
        },
        { throwOnError: true },
      )
      await this.context.globalState.update(PRIOR_KEY, readPrior(target.raw ?? {}))
    } catch (error) {
      console.error("[aks-copilot New] BrowserSearchService: Failed to apply the web search overlay:", error)
    }
  }

  private async removeOverlay(): Promise<void> {
    const prior = this.context.globalState.get<OverlayPrior>(PRIOR_KEY)
    if (!prior) return
    const client = this.getClient()
    const directory = this.directories()[0]
    if (!client || !directory) return
    try {
      const { data } = await client.config.overlay({ directory, scope: "global" }, { throwOnError: true })
      const target = data?.targets?.global
      if (!target?.writable) return
      const patch = restorePatch(prior)
      await client.config.overlayUpdate(
        {
          scope: "global",
          set: patch.set,
          unset: patch.unset,
          directory,
          expected: { path: target.path, revision: target.revision },
        },
        { throwOnError: true },
      )
      await this.context.globalState.update(PRIOR_KEY, undefined)
    } catch (error) {
      console.error("[aks-copilot New] BrowserSearchService: Failed to restore the web search overlay:", error)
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
