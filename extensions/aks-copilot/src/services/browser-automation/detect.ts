import { existsSync } from "node:fs"
import * as os from "node:os"
import * as path from "node:path"
import { exec } from "../../util/process"

/**
 * Locate a Vivaldi installation for the External browser mode.
 *
 * Every platform probe goes through the injected {@link DetectDeps}, so the
 * detection logic is unit-testable without touching the real filesystem or
 * spawning a process. The default deps are the only place that reads the OS.
 *
 * A location may carry `args` (Flatpak launches through `flatpak run …`) and a
 * `profileDir` (the browser's default user-data root). The search service
 * launches the executable directly and connects over CDP, so it can omit
 * `--user-data-dir` exactly like the reference implementation.
 */

export interface VivaldiLocation {
  executable: string
  args?: string[]
  profileDir?: string
  source: string
}

export interface DetectDeps {
  platform: NodeJS.Platform
  env: Record<string, string | undefined>
  home: string
  exists: (file: string) => boolean
  which: (name: string) => string | undefined
  processList: () => Promise<string[]>
  probe: (port: number) => Promise<boolean>
}

const LINUX_CANDIDATES = [
  "/usr/bin/vivaldi",
  "/usr/bin/vivaldi-stable",
  "/usr/bin/vivaldi-snapshot",
  "/opt/vivaldi/vivaldi",
  "/opt/vivaldi/vivaldi-bin",
]

const MAC_CANDIDATES = [
  "/Applications/Vivaldi.app/Contents/MacOS/Vivaldi",
  "/Applications/Vivaldi Snapshot.app/Contents/MacOS/Vivaldi",
]

const FLATPAK_APP = "com.vivaldi.Vivaldi"

function flatpakRoot(home: string) {
  return path.join(home, ".var", "app", FLATPAK_APP)
}

export function linuxProfileDir(deps: Pick<DetectDeps, "home" | "env" | "exists">): string | undefined {
  const config = deps.env.XDG_CONFIG_HOME || path.join(deps.home, ".config")
  const native = path.join(config, "vivaldi")
  if (deps.exists(native)) return native
  const flatpak = path.join(flatpakRoot(deps.home), "config", "vivaldi")
  if (deps.exists(flatpak)) return flatpak
  return undefined
}

export function macProfileDir(deps: Pick<DetectDeps, "home">): string {
  return path.join(deps.home, "Library", "Application Support", "Vivaldi")
}

export function windowsProfileDir(deps: Pick<DetectDeps, "env">): string | undefined {
  const local = deps.env.LOCALAPPDATA
  return local ? path.join(local, "Vivaldi", "User Data") : undefined
}

function first(candidates: string[], deps: DetectDeps): string | undefined {
  return candidates.find((file) => deps.exists(file))
}

function flatpakExecutable(deps: DetectDeps): string | undefined {
  if (deps.platform !== "linux") return undefined
  const installed =
    deps.exists(path.join(flatpakRoot(deps.home), "current", "active")) ||
    deps.exists("/var/lib/flatpak/app/" + FLATPAK_APP) ||
    deps.exists(path.join(deps.home, ".local", "share", "flatpak", "app", FLATPAK_APP))
  if (!installed) return undefined
  return deps.which("flatpak") ?? (deps.exists("/usr/bin/flatpak") ? "/usr/bin/flatpak" : undefined)
}

export function detectVivaldi(deps: DetectDeps): VivaldiLocation | null {
  if (deps.platform === "linux") {
    const native = first(LINUX_CANDIDATES, deps) ?? deps.which("vivaldi") ?? deps.which("vivaldi-stable")
    if (native) return { executable: native, profileDir: linuxProfileDir(deps), source: "linux" }
    const flatpak = flatpakExecutable(deps)
    if (flatpak) {
      return {
        executable: flatpak,
        args: ["run", FLATPAK_APP],
        profileDir: path.join(flatpakRoot(deps.home), "config", "vivaldi"),
        source: "flatpak",
      }
    }
    return null
  }
  if (deps.platform === "darwin") {
    const executable = first(MAC_CANDIDATES, deps) ?? deps.which("vivaldi")
    return executable ? { executable, profileDir: macProfileDir(deps), source: "macos" } : null
  }
  if (deps.platform === "win32") {
    const programFiles = deps.env["PROGRAMFILES"]
    const programFilesX86 = deps.env["PROGRAMFILES(X86)"]
    const candidates = [
      deps.env.LOCALAPPDATA ? path.join(deps.env.LOCALAPPDATA, "Vivaldi", "Application", "vivaldi.exe") : undefined,
      programFiles ? path.join(programFiles, "Vivaldi", "Application", "vivaldi.exe") : undefined,
      programFilesX86 ? path.join(programFilesX86, "Vivaldi", "Application", "vivaldi.exe") : undefined,
    ].filter((file): file is string => Boolean(file))
    const executable = first(candidates, deps) ?? deps.which("vivaldi.exe") ?? deps.which("vivaldi")
    return executable ? { executable, profileDir: windowsProfileDir(deps), source: "windows" } : null
  }
  return null
}

const DEBUG_FLAG = /--remote-debugging-port=(\d{1,5})/

/** True when a process command line looks like a Chromium-family browser. */
export function isBrowserLine(line: string): boolean {
  return /vivaldi|chromium|chrome|brave|msedge/i.test(line) && !/crashpad_handler/i.test(line)
}

/**
 * A running Vivaldi that owns the daily profile but was NOT started with a
 * remote debugging port. Launching a second instance against the same profile
 * is exactly the failure this guards: the reference detects it BEFORE any spawn
 * and reports the actionable error instead of silently opening a second profile.
 */
export function findPortlessDailyBrowser(lines: string[]): string | null {
  for (const line of lines) {
    if (!isBrowserLine(line)) continue
    if (DEBUG_FLAG.test(line)) continue
    if (/--user-data-dir=/.test(line)) continue
    if (/vivaldi/i.test(line)) return line
  }
  return null
}

/** The remote debugging port advertised by a running browser process, if any. */
export function findDebugPort(lines: string[]): number | null {
  for (const line of lines) {
    if (!isBrowserLine(line)) continue
    const match = DEBUG_FLAG.exec(line)
    if (!match) continue
    const port = Number(match[1])
    if (Number.isInteger(port) && port > 0 && port <= 65535) return port
  }
  return null
}

const PID_PREFIX = /^\s*(\d+)\s+/

/**
 * The main Vivaldi process that owns the daily profile, if any. Helper
 * processes (`--type=…`) and isolated profiles (`--user-data-dir=…`) are
 * skipped so the backend restarts exactly the browser holding the profile.
 * POSIX only: `ps -eo pid=,args=` carries the PID; the Windows process listing
 * does not, so callers fall back to the actionable error there.
 */
export function findDailyBrowserPid(lines: string[]): number | null {
  for (const line of lines) {
    if (!isBrowserLine(line)) continue
    if (/--user-data-dir=/.test(line)) continue
    if (/--type=/.test(line)) continue
    if (!/vivaldi/i.test(line)) continue
    const match = PID_PREFIX.exec(line)
    if (!match) continue
    const pid = Number(match[1])
    if (Number.isInteger(pid) && pid > 0) return pid
  }
  return null
}

export const DEFAULT_DEBUG_PORT = 9222

async function probe(port: number): Promise<boolean> {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(1500) })
    return response.ok
  } catch {
    return false
  }
}

function which(name: string): string | undefined {
  const dirs = (process.env.PATH ?? "").split(path.delimiter)
  const extensions = process.platform === "win32" ? [".exe", ".cmd", ".bat", ""] : [""]
  for (const dir of dirs) {
    for (const extension of extensions) {
      const candidate = path.join(dir, name + extension)
      if (existsSync(candidate)) return candidate
    }
  }
  return undefined
}

async function processList(): Promise<string[]> {
  if (process.platform === "win32") {
    const { stdout } = await exec("wmic", ["process", "get", "commandline"]).catch(() => ({ stdout: "" }))
    return stdout.split(/\r?\n/)
  }
  const { stdout } = await exec("ps", ["-eo", "pid=,args="]).catch(() => ({ stdout: "" }))
  return stdout.split("\n")
}

export function realDeps(): DetectDeps {
  return {
    platform: process.platform,
    env: process.env,
    home: os.homedir(),
    exists: existsSync,
    which,
    processList,
    probe,
  }
}
