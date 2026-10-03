import { existsSync, statSync } from "node:fs"
import * as path from "node:path"
import * as vscode from "vscode"

/**
 * Helpers for the CUA driver backend.
 *
 * CUA (`trycua/cua`) is the preferred backend: `cua-driver` is a Rust MCP server
 * whose browser tools deliver input *in the background* — they do not move the
 * user's pointer or steal focus when the platform supports it. The extension
 * builds it from `reference-extensions/cua` and ships the binary in `bin/`.
 *
 * There is no fallback: if the selected backend is `cua` and the driver is
 * missing or refuses, the user gets a hard, actionable error.
 */

export const CUA_CONFIG = "aks-copilot.new.cua"
const DRIVER_PATH_SETTING = "driverPath"
const PERMISSION_MODE_SETTING = "permissionMode"
const TELEMETRY_SETTING = "telemetry"

/** MCP server name registered with the CLI backend; also the tool-id prefix. */
export const CUA_MCP_ARGS = ["mcp", "--direct"] as const

function executable(file: string): boolean {
  try {
    const stat = statSync(file)
    return stat.isFile()
  } catch {
    return false
  }
}

function which(name: string): string | undefined {
  const dirs = (process.env.PATH ?? "").split(path.delimiter).filter(Boolean)
  const extensions = process.platform === "win32" ? [".exe", ".cmd", ".bat", ""] : [""]
  for (const dir of dirs) {
    for (const extension of extensions) {
      const candidate = path.join(dir, name + extension)
      if (executable(candidate)) return candidate
    }
  }
  return undefined
}

function bundledDriver(extensionPath: string): string {
  return path.join(extensionPath, "bin", process.platform === "win32" ? "cua-driver.exe" : "cua-driver")
}

/**
 * Resolve the cua-driver executable: explicit setting, then env, then the
 * binary built into `bin/`, then PATH.
 */
export function cuaDriverPath(extensionPath: string): string | undefined {
  const configured = vscode.workspace.getConfiguration(CUA_CONFIG).get<string>(DRIVER_PATH_SETTING, "").trim()
  if (configured) return configured
  for (const value of [process.env.CUA_DRIVER_PATH, process.env.aks_cua_driver]) {
    if (value && value.trim()) return value.trim()
  }
  const bundled = bundledDriver(extensionPath)
  if (existsSync(bundled)) return bundled
  return which(process.platform === "win32" ? "cua-driver.exe" : "cua-driver")
}

export function cuaDriverMissingError(extensionPath: string): Error {
  return new Error(
    "The CUA browser backend is selected, but the cua-driver executable was not found. " +
      `Build it from the vendored source with \`node script/cua-driver/build.mjs\` (expected at ${bundledDriver(extensionPath)}), ` +
      "install it from https://cua.ai/docs/cua-driver, or set `aks-copilot.new.cua.driverPath`. " +
      "No fallback backend is used.",
  )
}

export function cuaCommand(driver: string): string[] {
  return [driver, ...CUA_MCP_ARGS]
}

/**
 * Environment for `cua-driver mcp`.
 *
 * - state and browser profiles are kept inside the extension's global storage;
 * - telemetry is off unless the user opts in;
 * - on Linux Wayland the native backend needs an explicit opt-in, which we set
 *   for the user so the driver is usable on Hyprland/Omarchy, while still
 *   honouring a value the user set themselves.
 */
export function cuaEnvironment(context: vscode.ExtensionContext): Record<string, string> {
  const config = vscode.workspace.getConfiguration(CUA_CONFIG)
  const home = path.join(context.globalStorageUri.fsPath, "cua")
  const env: Record<string, string> = {
    CUA_DRIVER_HOME: home,
    CUA_DRIVER_BROWSER_PROFILE_ROOT: path.join(home, "browser-profiles"),
    CUA_DRIVER_PERMISSION_MODE: config.get<string>(PERMISSION_MODE_SETTING, "standard"),
    CUA_DRIVER_RS_TELEMETRY_ENABLED: config.get<boolean>(TELEMETRY_SETTING, false) ? "1" : "0",
    PYTHONUNBUFFERED: "1",
  }
  if (process.platform === "linux" && process.env.CUA_DRIVER_RS_ENABLE_WAYLAND === undefined) {
    const wayland = process.env.XDG_SESSION_TYPE === "wayland" || Boolean(process.env.WAYLAND_DISPLAY)
    if (wayland) env.CUA_DRIVER_RS_ENABLE_WAYLAND = "1"
  }
  return env
}
