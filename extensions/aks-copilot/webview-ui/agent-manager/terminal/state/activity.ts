import { strongest, type Activity } from "../../../../src/shared/session-activity"
import { contextFor, isScript } from "./selectors"
import type { TerminalStateCore } from "./types"

export function activity(core: TerminalStateCore, id: string): Activity {
  return core.activities()[id] ?? "idle"
}

export function setActivity(core: TerminalStateCore, id: string, state: Activity): void {
  if (!contextFor(core, id) || isScript(core, id)) return
  core.setActivities((prev) => {
    if ((prev[id] ?? "idle") === state) return prev
    const next = { ...prev }
    if (state === "idle") delete next[id]
    else next[id] = state
    return next
  })
}

export function activityFor(core: TerminalStateCore, context: string): Activity {
  return strongest((core.terminalsByContext()[context] ?? []).map((term) => activity(core, term.id)))
}
