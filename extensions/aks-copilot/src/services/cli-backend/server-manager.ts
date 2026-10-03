import { type ChildProcess } from "child_process"
import { spawn } from "../../util/process"
import * as crypto from "crypto"
import * as fs from "fs"
import * as path from "path"
import * as vscode from "vscode"
import { resolveTreeSitterEnv } from "./cli-resources"
import { t } from "./i18n"
import { buildProxyEnv, toErrorMessage } from "./server-manager-env"
import { scanServerPort } from "./server-utils"

export { buildProxyEnv, toErrorMessage } from "./server-manager-env"

export interface ServerInstance {
  port: number
  password: string
  process: ChildProcess
}

const STARTUP_TIMEOUT_SECONDS = 30
const STARTUP_OUTPUT_LIMIT = 1024

type WorkspaceFolderLike = { uri: { fsPath: string } }
type ServerExitListener = (code: number | null, signal: NodeJS.Signals | null) => void

export function resolveServerCwd(folders: readonly WorkspaceFolderLike[] | undefined, storage: string): string {
  return folders?.[0]?.uri.fsPath ?? storage
}

export function resolveIndexingEnv(folders: readonly WorkspaceFolderLike[] | undefined): Record<string, string> {
  if (folders && folders.length > 0) return {}
  return { KILO_DISABLE_CODEBASE_INDEXING: "vscode-no-workspace" }
}

export function resolveManagedServerEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return {
    ...env,
    KILO_DISABLE_CHANNEL_DB: "true",
    // VS Code does not consume the backend's file.watcher.updated events.
    KILO_EXPERIMENTAL_DISABLE_FILEWATCHER: "true",
  }
}

export function resolveClaudeMigrationEnv(env: NodeJS.ProcessEnv, enabled: boolean): string {
  return env.KILO_EXPERIMENTAL_CLAUDE_MIGRATION ?? String(enabled)
}

export class ServerManager {
  private instance: ServerInstance | null = null
  private startupPromise: Promise<ServerInstance> | null = null

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly onExit?: ServerExitListener,
    private readonly env?: () => Promise<Record<string, string>>,
  ) {}

  /**
   * Get or start the server instance
   */
  async getServer(): Promise<ServerInstance> {
    console.log("[aks-copilot New] ServerManager: 🔍 getServer called")
    if (this.instance) {
      console.log("[aks-copilot New] ServerManager: ♻️ Returning existing instance:", { port: this.instance.port })
      return this.instance
    }

    if (this.startupPromise) {
      console.log("[aks-copilot New] ServerManager: ⏳ Startup already in progress, waiting...")
      return this.startupPromise
    }

    console.log("[aks-copilot New] ServerManager: 🚀 Starting new server instance...")
    this.startupPromise = this.startServer()
    try {
      this.instance = await this.startupPromise
      console.log("[aks-copilot New] ServerManager: ✅ Server started successfully:", { port: this.instance.port })
      return this.instance
    } finally {
      this.startupPromise = null
    }
  }

  private async startServer(): Promise<ServerInstance> {
    const password = crypto.randomBytes(32).toString("hex")
    const cliPath = this.getCliPath()
    console.log("[aks-copilot New] ServerManager: 📍 CLI path:", cliPath)
    console.log("[aks-copilot New] ServerManager: 🔐 Generated password (length):", password.length)

    // Verify the CLI binary exists
    if (!fs.existsSync(cliPath)) {
      throw new Error(
        `CLI binary not found at expected path: ${cliPath}. Please ensure the CLI is built and bundled with the extension.`,
      )
    }

    const stat = fs.statSync(cliPath)
    console.log("[aks-copilot New] ServerManager: 📄 CLI isFile:", stat.isFile())
    console.log("[aks-copilot New] ServerManager: 📄 CLI mode (octal):", (stat.mode & 0o777).toString(8))

    const extraEnv = await this.env?.()
    return new Promise((resolve, reject) => {
      console.log("[aks-copilot New] ServerManager: 🎬 Spawning CLI process:", cliPath, ["serve", "--port", "0"])
      const cfg = vscode.workspace.getConfiguration("aks-copilot.new")
      const claudeCompat = cfg.get<boolean>("claudeCodeCompat", false)
      const claudeMigration = resolveClaudeMigrationEnv(
        { ...process.env, ...(extraEnv ?? {}) },
        cfg.get<boolean>("experimental.claudeMigration", false),
      )
      // Pin cwd so the CLI doesn't inherit the extension host's cwd ("/" under F5 debug)
      // or "$HOME" in empty VS Code windows.
      const folders = vscode.workspace.workspaceFolders
      const spawnCwd = resolveServerCwd(folders, this.context.globalStorageUri.fsPath)
      fs.mkdirSync(spawnCwd, { recursive: true })
      const indexingEnv = resolveIndexingEnv(folders)
      const localCli =
        this.context.extensionMode === vscode.ExtensionMode.Development ||
        fs.existsSync(path.join(this.context.extensionPath, "bin", ".cli-version"))
      // TLS / corporate-proxy support:
      //   - Default NODE_USE_SYSTEM_CA=1 so the bundled Bun CLI trusts the OS
      //     trust store (Windows cert store, macOS keychain, Linux /etc/ssl).
      //     Mirrors VS Code's `http.systemCertificates` default (true).
      //   - Allow users behind MITM proxies to point at a custom CA bundle via
      //     `aks-copilot.new.extraCaCerts` (NODE_EXTRA_CA_CERTS).
      //   - Honor VS Code's `http.proxyStrictSSL=false` as an explicit opt-out
      //     from verification, matching what VS Code already does for its own
      //     requests. Users explicitly set that; we don't flip it ourselves.
      // All three are overridable by the user's environment.
      const extraCaCerts = cfg.get<string>("extraCaCerts", "").trim()
      const proxyStrictSSL = vscode.workspace.getConfiguration("http").get<boolean>("proxyStrictSSL", true)
      const serverProcess = spawn(cliPath, ["serve", "--port", "0"], {
        cwd: spawnCwd,
        env: {
          NODE_USE_SYSTEM_CA: "1",
          ...(extraCaCerts && { NODE_EXTRA_CA_CERTS: extraCaCerts }),
          ...(!proxyStrictSSL && { NODE_TLS_REJECT_UNAUTHORIZED: "0" }),
          ...resolveManagedServerEnv(process.env),
          // VS Code's http.proxy / http.noProxy settings are not reflected in
          // process.env, so spawned children bypass the user's configured proxy
          // and fail behind corporate firewalls. Forward them as the standard
          // HTTP_PROXY / HTTPS_PROXY / NO_PROXY env vars that Bun's fetch and
          // most HTTP clients already respect.
          ...buildProxyEnv(),
          // Force mimalloc (the allocator Bun ships with) to return freed pages
          // to the OS immediately instead of retaining them in its arenas.
          // Without this, Bun.spawn's piped stdio accumulates ~2 MB of native
          // RSS per call on Windows, causing the Agent Manager (which polls git
          // once per second per worktree) to reach multi-GB RSS in minutes.
          // See oven-sh/bun#18265 and Jarred's workaround note in #21560.
          MIMALLOC_PURGE_DELAY: "0",
          KILO_SERVER_PASSWORD: password,
          // The CLI watches this PID and exits if the extension host is hard-killed without a
          // chance to run dispose(), so it is never orphaned. See parent-watchdog.ts.
          KILO_PARENT_PID: String(process.pid),
          KILO_CLIENT: "vscode",
          KILO_ENABLE_QUESTION_TOOL: "true",
          aks_copilot_feature: "vscode-extension",
          ...indexingEnv,
          KILO_TELEMETRY_LEVEL: vscode.env.isTelemetryEnabled ? "all" : "off",
          KILO_APP_NAME: "aks-copilot",
          KILO_EDITOR_NAME: vscode.env.appName,
          KILO_PLATFORM: "vscode",
          KILO_MACHINE_ID: vscode.env.machineId,
          KILO_APP_VERSION: this.context.extension.packageJSON.version,
          KILO_VSCODE_VERSION: vscode.version,
          aks_copilot_version: this.context.extension.packageJSON.version,
          aks_copilot_editor_name: `${vscode.env.appName} ${vscode.version}`,
          ...(!claudeCompat && { KILO_DISABLE_CLAUDE_CODE: "true" }),
          ...resolveTreeSitterEnv(this.context.extensionPath),
          ...extraEnv,
          KILO_EXPERIMENTAL_CLAUDE_MIGRATION: claudeMigration,
        },
        stdio: ["ignore", "pipe", "pipe"],
        detached: true,
      })
      console.log("[aks-copilot New] ServerManager: 📦 Process spawned with PID:", serverProcess.pid)

      let resolved = false
      let output = ""
      const stderrLines: string[] = []

      serverProcess.stdout?.on("data", (data: Buffer) => {
        const chunk = data.toString()
        console.log("[aks-copilot New] ServerManager: 📥 CLI Server stdout:", chunk)

        const state = scanServerPort(output, chunk, STARTUP_OUTPUT_LIMIT)
        output = state.output
        const port = state.port
        if (port !== null && !resolved) {
          resolved = true
          console.log("[aks-copilot New] ServerManager: 🎯 Port detected:", port)
          resolve({ port, password, process: serverProcess })
        }
      })

      serverProcess.stderr?.on("data", (data: Buffer) => {
        const errorOutput = data.toString()
        console.error("[aks-copilot New] ServerManager: ⚠️ CLI Server stderr:", errorOutput)
        stderrLines.push(errorOutput)
      })

      serverProcess.on("error", (err: NodeJS.ErrnoException) => {
        console.error("[aks-copilot New] ServerManager: ❌ Process error:", err)
        if (!resolved) {
          const spawnErr = err as NodeJS.ErrnoException & { spawnargs?: string[] }
          const code = err.code || err.name || "UNKNOWN"
          const header = t("server.spawnFailed", { code })
          const lines = [
            `Error: ${err.message}`,
            ...(err.code ? [`Code: ${err.code}`] : []),
            ...(err.errno !== undefined ? [`Errno: ${err.errno}`] : []),
            ...(err.syscall ? [`Syscall: ${err.syscall}`] : []),
            ...(err.path ? [`Path: ${err.path}`] : []),
            ...(Array.isArray(spawnErr.spawnargs) ? [`Spawn args: ${JSON.stringify(spawnErr.spawnargs)}`] : []),
          ]
          const { userMessage, userDetails } = toErrorMessage(header, [...lines, ...stderrLines], cliPath)
          reject(new ServerStartupError(userMessage, userDetails))
        }
      })

      serverProcess.on("exit", (code, signal) => {
        console.warn("[aks-copilot New] ServerManager: 🛑 Process exited:", { code, signal })
        if (this.instance?.process === serverProcess) {
          this.instance = null
          this.onExit?.(code, signal)
        }
        if (!resolved) {
          const msg = signal
            ? t("server.processSignaled", { signal })
            : t("server.processExited", { code: code ?? "unknown" })
          const { userMessage, userDetails } = toErrorMessage(msg, stderrLines, cliPath)
          reject(new ServerStartupError(userMessage, userDetails))
        }
      })

      setTimeout(() => {
        if (!resolved) {
          console.error(`[aks-copilot New] ServerManager: ⏰ Server startup timeout (${STARTUP_TIMEOUT_SECONDS}s)`)
          ServerManager.killProcess(serverProcess)
          const { userMessage, userDetails } = toErrorMessage(
            t("server.startupTimeout", { seconds: STARTUP_TIMEOUT_SECONDS }),
            stderrLines,
            cliPath,
          )
          reject(new ServerStartupError(userMessage, userDetails))
        }
      }, STARTUP_TIMEOUT_SECONDS * 1000)
    })
  }

  private getCliPath(): string {
    // Always use the bundled binary from the extension directory
    const binName = process.platform === "win32" ? "kilo.exe" : "kilo"
    const cliPath = path.join(this.context.extensionPath, "bin", binName)
    console.log("[aks-copilot New] ServerManager: 📦 Using CLI path:", cliPath)
    return cliPath
  }

  /**
   * Kill a process and its entire process group.
   * On Unix, we send the signal to -pid (negative) to reach the whole group.
   * On Windows, process.kill() on the child handle is sufficient.
   */
  private static killProcess(proc: ChildProcess, signal: NodeJS.Signals = "SIGTERM"): void {
    if (proc.pid === undefined) {
      return
    }
    try {
      if (process.platform !== "win32") {
        // Negative PID targets the entire process group
        process.kill(-proc.pid, signal)
      } else {
        proc.kill(signal)
      }
    } catch {
      // Process already gone — ignore
    }
  }

  dispose(): void {
    if (!this.instance) {
      return
    }
    const proc = this.instance.process
    this.instance = null

    console.log("[aks-copilot New] ServerManager: 🔴 Disposing — sending SIGTERM to process group, PID:", proc.pid)
    ServerManager.killProcess(proc, "SIGTERM")

    // SIGKILL fallback after 5s. Ensures the process tree dies even if SIGTERM is ignored
    // or Instance.disposeAll() hangs past the serve.ts shutdown timeout.
    const timer = setTimeout(() => {
      if (proc.exitCode === null) {
        console.warn("[aks-copilot New] ServerManager: ⚠️ Process did not exit after SIGTERM, sending SIGKILL")
        ServerManager.killProcess(proc, "SIGKILL")
      }
    }, 5000)
    // unref so this timer doesn't prevent the extension host from exiting
    timer.unref()
    proc.on("exit", () => clearTimeout(timer))
  }
}

export class ServerStartupError extends Error {
  readonly userMessage: string
  readonly userDetails: string
  constructor(userMessage: string, userDetails: string) {
    super(userDetails)
    this.name = "ServerStartupError"
    this.userMessage = userMessage
    this.userDetails = userDetails
  }
}

