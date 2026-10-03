import * as path from "path"
import * as vscode from "vscode"
import type { aks_copilot_client } from "@aks-copilot/sdk/v2/client"
import type { aks_copilot_connection_service } from "../cli-backend"
import { browserCommand } from "./settings"
import { detectVivaldi, realDeps } from "./detect"
import { ensureRunning } from "./launch"
import { getBridgeToken } from "./token"
import { canonicalizePath, samePath } from "../../agent-manager/project/paths"
import { automationServerName, browserBackend } from "./backends"
import {
  missingPythonError,
  missingRuntimeError,
  nodriverChromePath,
  nodriverEnvironment,
  nodriverInterpreter,
  nodriverProfileDir,
  nodriverRuntimePresent,
  nodriverScript,
} from "./nodriver"

/**
 * Manages the browser-automation MCP server for ordinary aks_copilot sessions.
 *
 * Three backends are available, selected by
 * `aks-copilot.new.browserAutomation.backend`, with no fallback between them:
 *
 * - `cua`: the CUA driver (`cua-driver mcp --direct`), registered by
 *   `CuaDriverService` as `aks-copilot-cua`. Background delivery keeps the user's
 *   pointer and focus untouched. This service defers to CuaDriverService.
 * - `patchright`: the `@playwright/mcp` package bundled to
 *   `dist/browser-mcp.js` with its `playwright-core` imports aliased to
 *   `patchright-core`. In External mode it connects to a running Chromium
 *   browser (Vivaldi) through the Playwright Extension bridge, using a token
 *   kept in VS Code secret storage.
 * - `nodriver`: the vendored nodriver runtime launched with the system Python
 *   (`vendor/python/nodriver_backend/mcp_automation.py`), driving the user's
 *   system Chrome/Chromium with a persistent tab.
 *
 * This is independent from the Agent Manager browser broker. It must not read
 * Agent Manager settings, and Agent Manager must not read its settings.
 */
export class BrowserAutomationService implements vscode.Disposable {
  private readonly disposables: vscode.Disposable[] = []
  private readonly registered = new Map<string, string>()
  private queue: Promise<void> = Promise.resolve()
  private disposed = false

  constructor(
    private readonly connectionService: aks_copilot_connection_service,
    private readonly context: vscode.ExtensionContext,
    private readonly wait = 15_000,
  ) {
    this.disposables.push(
      vscode.workspace.onDidChangeConfiguration((event) => {
        if (!event.affectsConfiguration("aks-copilot.new.browserAutomation")) return
        void this.syncWithSettings()
      }),
      vscode.workspace.onDidChangeWorkspaceFolders(() => this.enqueue(() => this.apply(true))),
      {
        dispose: connectionService.onEvent((event) => {
          if (event.type !== "server.instance.disposed") return
          return this.enqueue(async () => {
            if (this.disposed) return
            const root = canonicalizePath(event.properties.directory)
            const dirs = [...new Set([...this.registered.keys(), ...this.directories()])].filter((dir) =>
              samePath(canonicalizePath(dir), root),
            )
            if (!dirs.length) return
            // Config saves and Reload discard MCP state without reconnecting SSE.
            for (const dir of dirs) this.registered.delete(dir)
            await this.apply(true)
          })
        }),
      },
    )
  }

  /**
   * Read the browser settings and enable or disable the MCP server.
   * Called on construction and when browser settings change.
   */
  syncWithSettings(): Promise<void> {
    return this.enqueue(() => this.apply())
  }

  /**
   * Re-register the MCP server after the CLI backend reconnects.
   */
  reregisterIfEnabled(): Promise<void> {
    return this.enqueue(() => this.apply())
  }

  ready(directory: string): Promise<void> {
    const task = this.enqueue(async () => {
      // CUA is registered by CuaDriverService, not here.
      if (this.disposed || !this.enabled() || browserBackend() === "cua" || !vscode.workspace.isTrusted) return
      const dir = this.directories().find((dir) => samePath(canonicalizePath(dir), canonicalizePath(directory)))
      if (!dir) return
      const client = this.getClient()
      if (!client) throw new Error("Browser automation is waiting for the CLI connection.")
      // A prompt can arrive before the disposal event or before MCP startup finishes.
      const { data: status } = await client.mcp.status({ directory: dir }, { throwOnError: true })
      const server = status[this.serverName()]
      if (server?.status === "connected") return
      // A failed server stays failed until settings change, reconnect, or
      // disposal. Do not spawn another npx attempt on every prompt.
      if (server?.status === "failed") throw BrowserAutomationService.failure((server as { error?: string }).error)
      this.registered.delete(dir)
      if (!this.enabled()) return
      await this.register([dir])
      if (this.enabled() && !this.registered.has(dir)) throw BrowserAutomationService.failure()
    })
    return BrowserAutomationService.bounded(task, this.wait)
  }

  /**
   * Cap how long a prompt waits for the browser MCP. A cold `npx` start can hold
   * the shared queue for up to the MCP timeout, and a prompt should not stall
   * that long; its tools arrive on a later turn instead.
   */
  private static async bounded(task: Promise<void>, wait: number): Promise<void> {
    const limit = Promise.withResolvers<"timeout">()
    const timer = setTimeout(() => limit.resolve("timeout"), wait)
    const outcome = task.then(
      () => undefined,
      (error) => {
        console.warn("[aks-copilot New] BrowserAutomationService: readiness failed:", error)
        return { error }
      },
    )
    void outcome.then(() => clearTimeout(timer))
    const result = await Promise.race([outcome, limit.promise])
    if (result === "timeout") {
      console.warn(
        "[aks-copilot New] BrowserAutomationService: readiness timed out, submitting without waiting for the browser MCP",
      )
      return
    }
    if (result) throw result.error
  }

  private static failure(detail?: string): Error {
    return new Error(
      `Browser automation could not connect${detail ? ` (${detail})` : ""}. Check the Extension Host output, or disable Browser Automation in Web Tools to continue without it.`,
    )
  }

  /**
   * Run one settings transition at a time. Each transition reads the current
   * settings when it runs, so a queued change cannot restore stale state.
   */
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
    // When CUA is selected it owns the browser MCP; step aside and release any
    // server this service previously registered.
    if (!this.enabled() || browserBackend() === "cua") {
      await this.unregister()
      return
    }
    if (!vscode.workspace.isTrusted) {
      console.warn("[aks-copilot New] BrowserAutomationService: Workspace is not trusted, skipping the browser MCP")
      return
    }
    const dirs = this.directories()
    const removed = [...this.registered.keys()].filter((dir) => !dirs.includes(dir))
    if (removed.length) await this.unregister(removed)
    // Switching backends leaves the previous server name registered with the CLI;
    // disconnect it with its own name before registering the new one.
    const stale = [...this.registered.entries()]
      .filter(([dir, name]) => dirs.includes(dir) && name !== this.serverName())
      .map(([dir]) => dir)
    if (stale.length) await this.unregister(stale)
    await this.register(reconcile ? dirs.filter((dir) => !this.registered.has(dir)) : dirs)
  }

  private enabled(): boolean {
    return vscode.workspace.getConfiguration("aks-copilot.new.browserAutomation").get<boolean>("enabled", false) === true
  }

  /** MCP server name, which is also the prefix of its tool ids. */
  private serverName(): string {
    return automationServerName()
  }

  private command(): string[] {
    if (browserBackend() === "nodriver") {
      if (!nodriverRuntimePresent(this.context.extensionPath)) throw missingRuntimeError()
      const interpreter = nodriverInterpreter()
      if (!interpreter) throw missingPythonError()
      return [interpreter, nodriverScript(this.context.extensionPath, "mcp_automation.py")]
    }
    const config = vscode.workspace.getConfiguration("aks-copilot.new.browserAutomation")
    return browserCommand({
      headless: config.get<boolean>("headless", false),
      useSystemChrome: config.get<boolean>("useSystemChrome", true),
      bridge: this.bridge(),
      script: path.join(this.context.extensionPath, "dist", "browser-mcp.js"),
      executable: this.bridge() ? this.vivaldi() : undefined,
    })
  }

  /**
   * Vivaldi executable for the bridge connect page. `--extension` spawns the
   * browser with `--executable-path`; a Flatpak install needs extra launch args
   * that flag cannot express, so it is reported rather than silently dropped.
   */
  private vivaldi(): string | undefined {
    const location = detectVivaldi(realDeps())
    if (!location) {
      console.warn(
        "[aks-copilot New] BrowserAutomationService: Vivaldi was not found; the bridge will use the default browser channel.",
      )
      return undefined
    }
    if (location.args?.length) {
      console.warn(
        "[aks-copilot New] BrowserAutomationService: Flatpak Vivaldi needs extra launch args that --extension cannot pass; use a native install or Built-in mode.",
      )
      return undefined
    }
    return location.executable
  }

  /** External mode connects to a running Chromium browser via the bridge. */
  private bridge(): boolean {
    if (browserBackend() === "nodriver") return false
    const config = vscode.workspace.getConfiguration("aks-copilot.new.browserAutomation")
    return config.get<"builtin" | "external">("mode", "builtin") === "external"
  }

  /**
   * Environment for the MCP process. The bridge token comes from secret storage
   * (falling back to the extension host environment) and is never placed on the
   * command line, which is visible in process listings.
   */
  private async environment(): Promise<Record<string, string>> {
    if (browserBackend() === "nodriver") {
      const config = vscode.workspace.getConfiguration("aks-copilot.new.browserAutomation")
      return nodriverEnvironment({
        headless: config.get<boolean>("headless", false),
        chromePath: nodriverChromePath(),
        profileDir: nodriverProfileDir(this.context.globalStorageUri.fsPath, "automation"),
      })
    }
    const env: Record<string, string> = { ELECTRON_RUN_AS_NODE: "1" }
    if (!this.bridge()) return env
    const token = (await getBridgeToken(this.context.secrets)) ?? process.env.PLAYWRIGHT_MCP_EXTENSION_TOKEN
    if (token) env.PLAYWRIGHT_MCP_EXTENSION_TOKEN = token
    return env
  }

  /**
   * External mode works with the user's own Vivaldi. When it is not running,
   * start it on the daily profile with the debug port so both the bridge and
   * browser-backed search can use it. A failure is logged, never fatal.
   */
  private async ensureExternalBrowser(): Promise<void> {
    try {
      await ensureRunning()
    } catch (error) {
      console.error("[aks-copilot New] BrowserAutomationService: External browser is not available:", error)
    }
  }

  private directories(): string[] {
    const folders = vscode.workspace.workspaceFolders ?? []
    const dirs = folders.length > 0 ? folders.map((folder) => folder.uri.fsPath) : [process.cwd()]
    return [...new Set(dirs)]
  }

  private async register(dirs: string[]): Promise<void> {
    const client = this.getClient()
    if (!client || dirs.length === 0) return
    if (this.bridge()) await this.ensureExternalBrowser()
    let command: string[]
    let environment: Record<string, string>
    try {
      command = this.command()
      environment = await this.environment()
    } catch (error) {
      console.error("[aks-copilot New] BrowserAutomationService: Browser backend is not available:", error)
      return
    }
    const name = this.serverName()
    let failure: unknown
    for (const directory of dirs) {
      try {
        const { data: status } = await client.mcp.add(
          {
            name,
            config: {
              type: "local",
              command,
              environment,
              enabled: true,
              timeout: 60000,
            },
            directory,
          },
          { throwOnError: true },
        )
        const server = status[name]
        if (server?.status === "connected") {
          this.registered.set(directory, name)
          continue
        }
        this.registered.delete(directory)
        if (server?.status === "failed") {
          const detail = (server as { error?: string }).error
          failure = new Error(`Browser MCP failed to start${detail ? `: ${detail}` : ""}`)
        }
      } catch (error) {
        this.registered.delete(directory)
        failure = error
      }
    }
    if (this.registered.size > 0) return
    if (failure) console.error("[aks-copilot New] BrowserAutomationService: Failed to register MCP server:", failure)
  }

  private async unregister(dirs = [...this.registered.keys()]): Promise<void> {
    const client = this.getClient()
    if (client) {
      for (const directory of dirs) {
        try {
          await client.mcp.disconnect(
            { name: this.registered.get(directory) ?? this.serverName(), directory },
            { throwOnError: true },
          )
          this.registered.delete(directory)
        } catch (error) {
          console.error("[aks-copilot New] BrowserAutomationService: Failed to disconnect MCP server:", error)
        }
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
