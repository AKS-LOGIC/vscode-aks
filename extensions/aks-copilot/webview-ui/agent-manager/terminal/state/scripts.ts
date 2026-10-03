import { LOCAL } from "../../navigate"
import type { ScriptTerminalView } from "../../../src/types/messages/extension-messages"
import { sidesForContext } from "./selectors"
import type { ScriptTerminalStatus, TerminalStateCore, TerminalTabStateWithContext } from "./types"

export function syncScripts(core: TerminalStateCore, views: ScriptTerminalView[]): TerminalTabStateWithContext[] {
  const ids = new Set(views.map((view) => view.terminalId))
  const added: TerminalTabStateWithContext[] = []
  const removed: TerminalTabStateWithContext[] = []

  core.setTerminalsByContext((prev) => {
    let changed = false
    const next: Record<string, TerminalTabStateWithContext[]> = {}
    for (const [key, list] of Object.entries(prev)) {
      const kept = list.filter((term) => {
        if (term.kind === undefined || ids.has(term.id)) return true
        removed.push(term)
        changed = true
        return false
      })
      if (kept.length > 0) next[key] = kept
    }
    for (const view of views) {
      const target = view.worktreeId ?? LOCAL
      const key = view.projectId ? `${view.projectId}:${target}` : target
      const list = next[key] ?? []
      if (list.some((term) => term.id === view.terminalId)) continue
      const term: TerminalTabStateWithContext = {
        id: view.terminalId,
        title: view.title,
        wsUrl: view.wsUrl,
        font: view.font,
        placement: "side",
        kind: view.kind,
        contextKey: key,
      }
      next[key] = [...list, term]
      added.push(term)
      changed = true
    }
    return changed ? next : prev
  })

  const states: Record<string, ScriptTerminalStatus> = {}
  for (const view of views) {
    const status: ScriptTerminalStatus = { state: view.state, kind: view.kind }
    if (view.exitCode !== undefined) status.exitCode = view.exitCode
    states[view.terminalId] = status
  }
  core.setScripts((prev) => {
    const keys = Object.keys(states)
    if (keys.length !== Object.keys(prev).length) return states
    for (const id of keys) {
      const before = prev[id]
      const after = states[id]
      if (before?.state !== after?.state || before?.exitCode !== after?.exitCode || before?.kind !== after?.kind)
        return states
    }
    return prev
  })

  if (added.length > 0) {
    core.setActives((prev) => {
      let changed = false
      const next = { ...prev }
      for (const term of added) {
        if (next[term.contextKey]) continue
        next[term.contextKey] = term.id
        changed = true
      }
      return changed ? next : prev
    })
  }

  if (removed.length > 0) {
    const removedIds = new Set(removed.map((term) => term.id))
    if (core.focusedId() && removedIds.has(core.focusedId()!)) core.setFocusedId(undefined)
    if (core.activeId() && removedIds.has(core.activeId()!)) core.setActiveId(undefined)
    core.setTitles((prev) => {
      const next = { ...prev }
      for (const id of removedIds) delete next[id]
      return next
    })
    core.setActives((prev) => {
      let changed = false
      const next = { ...prev }
      for (const key of new Set(removed.map((term) => term.contextKey))) {
        if (!prev[key] || !removedIds.has(prev[key]!)) continue
        const rest = sidesForContext(core, key)
        if (rest.length === 0) delete next[key]
        else next[key] = rest[rest.length - 1]!.id
        changed = true
      }
      return changed ? next : prev
    })
  }
  return added
}
