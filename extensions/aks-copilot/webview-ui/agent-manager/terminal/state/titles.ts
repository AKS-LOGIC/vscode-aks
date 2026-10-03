import { isScript } from "./selectors"
import type { TerminalStateCore } from "./types"

export function setTitle(core: TerminalStateCore, terminalId: string, next: string): void {
  if (isScript(core, terminalId)) return
  const trimmed = next.trim()
  if (!trimmed) return
  core.setTitles((prev) => (prev[terminalId] === trimmed ? prev : { ...prev, [terminalId]: trimmed }))
}
