import { reconcile } from "solid-js/store"
import type { Message, Part, ToolPart } from "../../types/messages"
import { childID } from "../../../../src/aks-copilot-provider/task-session"

export type ParentSession = { parentID?: string | null }

export type RecentSession = ParentSession & { updatedAt: string }

export function isRootSession(session: ParentSession): boolean {
  return session.parentID === undefined || session.parentID === null
}

export function recentSessions<T extends RecentSession>(sessions: T[]): T[] {
  return [...sessions]
    .filter(isRootSession)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 3)
}

/** Minimal tool part shape for label extraction. */
export type ToolState = {
  input?: Record<string, unknown>
  metadata?: { sessionId?: string }
}

export type TaskPart = {
  id?: string
  type: string
  tool?: string
  metadata?: { sessionId?: string }
  state?: ToolState
}

export function inUse(
  family: ReadonlySet<string>,
  statuses: Record<string, { type: string }>,
  prompts: readonly { sessionID: string }[],
): boolean {
  return (
    [...family].some((id) => !!statuses[id] && statuses[id].type !== "idle") ||
    prompts.some((item) => family.has(item.sessionID))
  )
}

export function ancestry(
  sessions: Record<string, ParentSession>,
  tools: Record<string, readonly TaskPart[]>,
  outcomes: Record<string, ParentSession | undefined>,
) {
  const parents = new Map<string, string>()
  for (const [id, parts] of Object.entries(tools)) {
    for (const part of parts) {
      const child = childID(part)
      if (child) parents.set(child, id)
    }
  }
  for (const [id, close] of Object.entries(outcomes)) {
    if (close?.parentID) parents.set(id, close.parentID)
  }
  for (const [id, session] of Object.entries(sessions)) {
    if (session.parentID === null) parents.delete(id)
    if (session.parentID) parents.set(id, session.parentID)
  }
  const children = new Map<string, string[]>()
  for (const [child, parent] of parents) {
    const ids = children.get(parent) ?? []
    ids.push(child)
    children.set(parent, ids)
  }
  return { parents, children }
}

export function latestTaskPart(partID: string | undefined, child: string | undefined, parts: readonly TaskPart[]) {
  if (!partID || !child) return false
  return parts.findLast((part) => childID(part) === child)?.id === partID
}

export function stringField(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined
}

function withMessage(part: ToolPart, msg: { id: string; sessionID?: string }): ToolPart {
  return {
    ...part,
    messageID: part.messageID ?? msg.id,
    sessionID: part.sessionID ?? msg.sessionID,
  }
}

export type ToolIndexMessage = Pick<Message, "id" | "sessionID" | "role" | "parts">

/**
 * Build the per-session compact tool index in assistant-message order.
 * Text/reasoning deltas should not touch this index, keeping streaming cheap.
 */
export function buildSessionToolParts(
  messages: ToolIndexMessage[],
  lookup?: (message: ToolIndexMessage) => Part[] | undefined,
): ToolPart[] {
  const tools: ToolPart[] = []
  for (const msg of messages) {
    if (msg.role !== "assistant") continue
    const parts = lookup?.(msg) ?? msg.parts
    if (!parts) continue
    for (const part of parts) {
      if (part.type !== "tool") continue
      tools.push(withMessage(part, msg))
    }
  }
  return tools
}

export function reconcileSessionToolParts(tools: ToolPart[]) {
  return reconcile(tools, { key: "id" })
}

export function upsertSessionToolPart(
  current: ToolPart[],
  part: Part,
  msg: { id: string; sessionID?: string },
): ToolPart[] {
  if (part.type !== "tool") return current
  const next = withMessage(part, msg)
  const index = current.findIndex((item) => item.id === part.id)
  if (index < 0) return [...current, next]
  const tools = current.slice()
  tools[index] = next
  return tools
}

export function removeSessionToolPart(current: readonly ToolPart[], partID: string): ToolPart[] {
  return current.filter((part) => part.id !== partID)
}

export function removeSessionToolPartsForMessage(current: readonly ToolPart[], messageID: string): ToolPart[] {
  return current.filter((part) => part.messageID !== messageID)
}
