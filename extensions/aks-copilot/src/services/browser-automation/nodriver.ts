import { existsSync, statSync } from "node:fs"
import * as path from "node:path"
import * as vscode from "vscode"

/**
 * Shared helpers for the nodriver browser backend.
 *
 * The extension ships a vendored nodriver runtime (`vendor/python/nodriver`) and
 * two stdio MCP entry points under `vendor/python/nodriver_backend/`. This
 * module resolves the Python interpreter, the entry-point paths, and the
 * environment both MCP servers read.
 *
 * No Python environment is installed by the extension. The vendored runtime is
 * pure Python (plus one wrapt C extension with a pure-Python fallback), and is
 * launched with the user's system interpreter.
 */

const CONFIG = "aks-copilot.new"
const PYTHON_SETTING = "nodriver.interpreter"
const CHROME_SETTING = "nodriver.chromePath"
const PYTHON_ENV = "aks_nodriver_python"

/** Absolute path to one of the bundled Python entry points. */
export function nodriverScript(extensionPath: string, name: "mcp_search.py" | "mcp_automation.py"): string {
  return path.join(extensionPath, "vendor", "python", "nodriver_backend", name)
}

/** True when the vendored runtime is actually present in this build. */
export function nodriverRuntimePresent(extensionPath: string): boolean {
  return existsSync(nodriverScript(extensionPath, "mcp_automation.py"))
}

function executable(file: string): boolean {
  try {
    return statSync(file).isFile()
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

/**
 * The Python interpreter used for the nodriver backend.
 *
 * Order: the `nodriver.interpreter` setting, the `aks_nodriver_python`
 * environment variable, then `python3`/`python` on PATH.
 */
export function nodriverInterpreter(): string | undefined {
  const configured = vscode.workspace.getConfiguration(CONFIG).get<string>(PYTHON_SETTING, "").trim()
  if (configured) return configured
  const fromEnv = (process.env[PYTHON_ENV] ?? "").trim()
  if (fromEnv) return fromEnv
  for (const name of ["python3", "python"]) {
    const found = which(name)
    if (found) return found
  }
  return undefined
}

/** Optional explicit Chrome path; empty means let nodriver autodetect. */
export function nodriverChromePath(): string | undefined {
  const configured = vscode.workspace.getConfiguration(CONFIG).get<string>(CHROME_SETTING, "").trim()
  return configured || undefined
}

/** Persistent profile root under the extension's global storage. */
export function nodriverProfileDir(globalStoragePath: string, kind: "automation" | "search"): string {
  return path.join(globalStoragePath, "nodriver", kind, "profile")
}

export interface NodriverEnvironmentInput {
  headless: boolean
  chromePath?: string
  profileDir?: string
  sandbox?: boolean
  lang?: string
  searchEngine?: string
  searchCustomUrl?: string
}

export function nodriverEnvironment(input: NodriverEnvironmentInput): Record<string, string> {
  const env: Record<string, string> = {
    PYTHONUNBUFFERED: "1",
    aks_nodriver_headless: input.headless ? "1" : "0",
    aks_nodriver_sandbox: input.sandbox === false ? "0" : "1",
    aks_nodriver_lang: input.lang ?? "en-US",
  }
  if (input.chromePath) env.aks_nodriver_chrome_path = input.chromePath
  if (input.profileDir) env.aks_nodriver_profile_dir = input.profileDir
  if (input.searchEngine) env.KILO_SEARCH_ENGINE = input.searchEngine
  if (input.searchCustomUrl) env.KILO_SEARCH_CUSTOM_URL = input.searchCustomUrl
  return env
}

/**
 * Error surfaced when the nodriver backend is selected but cannot run. It names
 * the exact fix instead of letting the MCP status report a bare timeout.
 */
export function missingPythonError(): Error {
  return new Error(
    "The nodriver browser backend needs a Python 3.10+ interpreter. " +
      "Install Python, or set `aks-copilot.new.nodriver.interpreter` to the interpreter path, " +
      "or switch the browser backend to CUA or Patchright. No fallback backend is used.",
  )
}

export function missingRuntimeError(): Error {
  return new Error(
    "The bundled nodriver runtime is missing from this build " +
      "(vendor/python/nodriver_backend was not packaged). " +
      "Switch the browser backend to CUA or Patchright. No fallback backend is used.",
  )
}
