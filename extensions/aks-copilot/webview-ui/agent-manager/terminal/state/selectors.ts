import { LOCAL } from "../../navigate"
import { isTerminalTabId } from "../../../src/utils/terminal-tab-id"
import type {
  ScriptTerminalStatus,
  TerminalStateCore,
  TerminalTabStateWithContext,
} from "./types"

export function contextFor(core: TerminalStateCore, terminalId: string): string | undefined {
  for (const [key, terms] of Object.entries(core.terminalsByContext())) {
    if (terms.some((t) => t.id === terminalId)) return key
  }
  return undefined
}

export function isScript(core: TerminalStateCore, terminalId: string): boolean {
  const key = contextFor(core, terminalId)
  return core.terminalsByContext()[key ?? ""]?.some((term) => term.id === terminalId && term.kind !== undefined) ?? false
}

export function scriptStatus(core: TerminalStateCore, terminalId: string): ScriptTerminalStatus | undefined {
  if (!isScript(core, terminalId)) return undefined
  return core.scripts()[terminalId]
}

export function currentKey(core: TerminalStateCore): string | undefined {
  const sel = core.selection()
  if (sel === null) return undefined
  return sel === LOCAL ? LOCAL : sel
}

export function sideKey(core: TerminalStateCore): string {
  const sel = core.selection()
  if (sel === null || sel === LOCAL) return LOCAL
  return sel
}

export function current(core: TerminalStateCore): TerminalTabStateWithContext[] {
  const key = currentKey(core)
  if (!key) return []
  return (core.terminalsByContext()[key] ?? []).filter((t) => t.placement === "tab")
}

export function all(core: TerminalStateCore): TerminalTabStateWithContext[] {
  const map = core.terminalsByContext()
  // Concat existing per-context arrays without spreading their
  // elements, so the same record references flow through to <For>.
  const out: TerminalTabStateWithContext[] = []
  for (const list of Object.values(map)) {
    for (const t of list) if (t.placement === "tab") out.push(t)
  }
  return out
}

export function sides(core: TerminalStateCore): TerminalTabStateWithContext[] {
  const map = core.terminalsByContext()
  // Same reference-stability rule as `all` — the side render layer is
  // a <For> over live xterm instances too.
  const out: TerminalTabStateWithContext[] = []
  for (const list of Object.values(map)) {
    for (const t of list) if (t.placement === "side") out.push(t)
  }
  return out
}

export function sidesForContext(core: TerminalStateCore, key: string): TerminalTabStateWithContext[] {
  return (core.terminalsByContext()[key] ?? []).filter((t) => t.placement === "side")
}

export function sideActiveFor(core: TerminalStateCore, key: string): string | undefined {
  return core.actives()[key]
}

export function sideFocusedId(core: TerminalStateCore): string | undefined {
  const id = core.focusedId()
  if (!id) return undefined
  return sidesForContext(core, sideKey(core)).some((t) => t.id === id) ? id : undefined
}

export function forSelection(core: TerminalStateCore, sel: string | null): TerminalTabStateWithContext[] {
  if (sel === null) return []
  const key = sel === LOCAL ? LOCAL : sel
  return (core.terminalsByContext()[key] ?? []).filter((t) => t.placement === "tab")
}

export function lookup(core: TerminalStateCore): Map<string, TerminalTabStateWithContext> {
  return new Map(current(core).map((t) => [t.id, t]))
}

export function title(core: TerminalStateCore, terminalId: string): string | undefined {
  const key = contextFor(core, terminalId)
  if (!key) return undefined
  const term = core.terminalsByContext()[key]?.find((t) => t.id === terminalId)
  if (!term) return undefined
  // Script terminals always retain their semantic title, even when their
  // command emits OSC title sequences.
  if (term.kind) return term.title
  return core.titles()[terminalId] ?? term.title
}

export function hasRemembered(core: TerminalStateCore, sel: string | null, remembered: string | undefined): boolean {
  if (!remembered || !isTerminalTabId(remembered)) return false
  return forSelection(core, sel).some((t) => t.id === remembered)
}
