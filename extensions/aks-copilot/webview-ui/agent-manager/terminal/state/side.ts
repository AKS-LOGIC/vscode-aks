import type { SideRequest, TerminalStateCore } from "./types"

export function setSideActive(core: TerminalStateCore, key: string, terminalId: string): void {
  core.setActives((prev) => (prev[key] === terminalId ? prev : { ...prev, [key]: terminalId }))
}

export function pendingSide(core: TerminalStateCore, key: string): boolean {
  return (core.pending()[key]?.length ?? 0) > 0
}

export function beginSide(core: TerminalStateCore, key: string, createId: string): void {
  core.requests.set(createId, { contextKey: key })
  core.setPending((prev) => ({ ...prev, [key]: [...(prev[key] ?? []), createId] }))
}

export function completeSide(core: TerminalStateCore, createId: string): SideRequest | undefined {
  const request = core.requests.get(createId)
  if (!request) return undefined
  core.requests.delete(createId)
  core.setPending((prev) => {
    const list = (prev[request.contextKey] ?? []).filter((id) => id !== createId)
    if (list.length === (prev[request.contextKey]?.length ?? 0)) return prev
    const next = { ...prev }
    if (list.length === 0) delete next[request.contextKey]
    else next[request.contextKey] = list
    return next
  })
  return request
}
