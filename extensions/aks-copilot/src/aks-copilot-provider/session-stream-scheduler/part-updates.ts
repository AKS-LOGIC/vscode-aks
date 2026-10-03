import type { PartUpdate } from "../../shared/stream-messages"

/** Pure part-merge helpers for the session stream scheduler (extracted). */

export function partField(part: unknown, key: string): unknown {
  if (!part || typeof part !== "object") return undefined
  return (part as Record<string, unknown>)[key]
}

export function appendPart(part: unknown, text: string): unknown {
  if (!part || typeof part !== "object") return part
  const item = part as Record<string, unknown>
  if ((item.type !== "text" && item.type !== "reasoning") || typeof item.text !== "string") return part
  return { ...item, text: item.text + text }
}

export function partUpdateKey(msg: PartUpdate): string | undefined {
  const id = partField(msg.part, "id")
  const mid = msg.messageID || partField(msg.part, "messageID")
  if (typeof id !== "string" || !id) return undefined
  if (typeof mid !== "string" || !mid) return undefined
  return `${msg.sessionID}:${mid}:${id}`
}

export function mergePartUpdate(prev: PartUpdate | undefined, msg: PartUpdate): PartUpdate {
  if (!prev) return msg
  const text = msg.delta?.textDelta
  if (!text) return msg.delta ? prev : msg
  if (!prev.delta) return { ...prev, part: appendPart(prev.part, text) }
  return {
    ...prev,
    part: appendPart(prev.part, text),
    delta: { type: "text-delta", textDelta: `${prev.delta.textDelta}${text}` },
  }
}
