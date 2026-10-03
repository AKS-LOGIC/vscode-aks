import { exec, spawn } from "../../util/process"
import {
  DEFAULT_DEBUG_PORT,
  detectVivaldi,
  findDailyBrowserPid,
  findDebugPort,
  realDeps,
  type DetectDeps,
  type VivaldiLocation,
} from "./detect"

export const MISSING_ERROR =
  "Vivaldi was not found. Install Vivaldi, or switch Browser Automation to Built-in mode."

export type Launch = (location: VivaldiLocation, port: number) => void

/** Launch Vivaldi headful on the daily profile with the debug port. */
export function launch(location: VivaldiLocation, port: number): void {
  const args = [...(location.args ?? []), `--remote-debugging-port=${port}`, "--remote-debugging-address=127.0.0.1"]
  const child = spawn(location.executable, args, { detached: true, stdio: "ignore" })
  child.unref()
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

/** Wait for a process to exit. Returns true when it is gone. */
export async function waitForExit(pid: number, attempts = 40, intervalMs = 250): Promise<boolean> {
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (!alive(pid)) return true
    await sleep(intervalMs)
  }
  return !alive(pid)
}

/**
 * Close the running browser so it can be relaunched with the debug port.
 * Vivaldi restores its session on relaunch. POSIX sends SIGTERM and escalates
 * to SIGKILL after the graceful window; Windows kills the process tree.
 */
export async function close(pid: number): Promise<void> {
  if (process.platform === "win32") {
    await exec("taskkill", ["/PID", String(pid), "/T", "/F"]).catch(() => undefined)
    return
  }
  try {
    process.kill(pid, "SIGTERM")
  } catch {
    return
  }
  if (await waitForExit(pid)) return
  try {
    process.kill(pid, "SIGKILL")
  } catch {
    return
  }
  await waitForExit(pid)
}

export async function waitForCdp(
  probe: (port: number) => Promise<boolean>,
  port: number,
  attempts = 30,
  intervalMs = 500,
): Promise<void> {
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (await probe(port)) return
    await sleep(intervalMs)
  }
  throw new Error(`Vivaldi did not expose a remote debugging endpoint on port ${port}`)
}

/**
 * Make sure the user's Vivaldi is running with the debug port for External
 * mode.
 *
 * - A browser already exposing the debug port is left alone.
 * - Otherwise the daily-profile Vivaldi is closed and relaunched with the debug
 *   port, so both the bridge and browser-backed search work without the user
 *   remembering to start it with `--remote-debugging-port`. Set
 *   `restart: false` to keep a portless browser instead.
 * - No Vivaldi at all is simply launched with the debug port.
 */
export async function ensureRunning(
  deps: DetectDeps = realDeps(),
  options: {
    port?: number
    launch?: Launch
    kill?: (pid: number) => Promise<void>
    restart?: boolean
    attempts?: number
    intervalMs?: number
  } = {},
): Promise<VivaldiLocation | undefined> {
  const lines = await deps.processList()
  const found = findDebugPort(lines)
  if (found && (await deps.probe(found))) return undefined
  const location = detectVivaldi(deps)
  if (!location) throw new Error(MISSING_ERROR)
  const holder = findDailyBrowserPid(lines)
  if (holder) {
    if (!(options.restart ?? true)) return undefined
    await (options.kill ?? close)(holder)
  }
  const port = options.port ?? DEFAULT_DEBUG_PORT
  ;(options.launch ?? launch)(location, port)
  await waitForCdp(deps.probe, port, options.attempts, options.intervalMs)
  return location
}
