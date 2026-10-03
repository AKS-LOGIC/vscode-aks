import { DEFAULT_DEBUG_PORT, type VivaldiLocation } from "../browser-automation/detect"

export const PORTLESS_ERROR =
  "Unable to launch with user profile as non debug port instance is running with user profile. " +
  "Close Vivaldi and relaunch it with --remote-debugging-port=9222."

export const MISSING_ERROR = "Vivaldi was not found. Install Vivaldi, or switch Browser Automation to Built-in mode."

export interface LadderDeps {
  /** Already connected to a browser in this process. */
  isAttached: () => boolean
  /** A reachable remote-debugging port, or null. */
  probeDebugPort: () => Promise<number | null>
  /** A running browser holding the daily profile without a debug port. */
  findPortless: () => Promise<string | null>
  /** The installed Vivaldi location, or null. */
  detect: () => VivaldiLocation | null
}

export type LadderPlan =
  | { kind: "attached" }
  | { kind: "attach"; port: number }
  | { kind: "launch"; location: VivaldiLocation; port: number }
  | { kind: "error"; message: string }

/**
 * Decide how to reach a headful browser, mirroring the reference connect
 * ladder: attach to a running debug-port browser FIRST; if a portless Vivaldi
 * holds the daily profile, return the told error BEFORE any spawn and never
 * launch a second profile; otherwise launch Vivaldi headful on the daily
 * profile. No binary is a clear error.
 */
export async function planConnection(deps: LadderDeps): Promise<LadderPlan> {
  if (deps.isAttached()) return { kind: "attached" }
  const port = await deps.probeDebugPort()
  if (port) return { kind: "attach", port }
  const portless = await deps.findPortless()
  if (portless) return { kind: "error", message: PORTLESS_ERROR }
  const location = deps.detect()
  if (!location) return { kind: "error", message: MISSING_ERROR }
  return { kind: "launch", location, port: DEFAULT_DEBUG_PORT }
}
