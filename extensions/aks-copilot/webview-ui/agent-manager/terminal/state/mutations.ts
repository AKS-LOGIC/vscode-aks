import { LOCAL } from "../../navigate"
import { setActivity } from "./activity"
import { contextFor, sidesForContext } from "./selectors"
import { setTitle } from "./titles"
import type { TerminalStateCore, TerminalTabState, TerminalTabStateWithContext } from "./types"

export function add(core: TerminalStateCore, worktreeId: string | null, term: TerminalTabState): void {
  const key = worktreeId === null ? LOCAL : worktreeId
  core.setTerminalsByContext((prev) => {
    const list = prev[key] ?? []
    if (list.some((t) => t.id === term.id)) return prev
    const enriched: TerminalTabStateWithContext = { ...term, contextKey: key }
    return { ...prev, [key]: [...list, enriched] }
  })
}

export function attach(
  core: TerminalStateCore,
  terminalId: string,
  input: Pick<TerminalTabState, "title" | "wsUrl" | "font">,
): boolean {
  const key = contextFor(core, terminalId)
  const term = core.terminalsByContext()[key ?? ""]?.find((item) => item.id === terminalId)
  if (!term) return false
  // Keep the record reference stable so Solid's <For> never remounts the
  // xterm that already owns focus and buffered input.
  term.title = input.title
  term.wsUrl = input.wsUrl
  term.font = input.font
  setTitle(core, terminalId, input.title)
  return true
}

export function remove(core: TerminalStateCore, terminalId: string): TerminalTabStateWithContext | undefined {
  const key = contextFor(core, terminalId)
  if (!key) return undefined
  const removed = core.terminalsByContext()[key]?.find((t) => t.id === terminalId)
  setActivity(core, terminalId, "idle")
  core.setTerminalsByContext((prev) => {
    const list = (prev[key] ?? []).filter((t) => t.id !== terminalId)
    const next = { ...prev }
    if (list.length === 0) delete next[key]
    else next[key] = list
    return next
  })
  if (core.focusedId() === terminalId) core.setFocusedId(undefined)
  // A removed active side terminal hands activation to the last
  // remaining one of its context, so the panel never shows a dead slot.
  if (removed?.placement === "side" && core.actives()[key] === terminalId) {
    const rest = sidesForContext(core, key)
    core.setActives((prev) => {
      const next = { ...prev }
      if (rest.length === 0) delete next[key]
      else next[key] = rest[rest.length - 1]!.id
      return next
    })
  }
  if (core.titles()[terminalId] !== undefined) {
    core.setTitles((prev) => {
      const next = { ...prev }
      delete next[terminalId]
      return next
    })
  }
  if (removed?.kind && core.scripts()[terminalId] !== undefined) {
    core.setScripts((prev) => {
      const next = { ...prev }
      delete next[terminalId]
      return next
    })
  }
  return removed
}
