/**
 * Helpers mapping tool parts to active question/suggestion requests.
 * Extracted from AssistantMessage.tsx.
 */

import type { Part as SDKPart, ToolPart } from "@aks-copilot/sdk/v2"

/**
 * Match a tool part to an active request (question or suggestion) by tool name
 * and callID/messageID. Returns the matched request or undefined.
 */
export function matchToolRequest<T extends { tool?: { callID: string; messageID: string } }>(
  part: SDKPart,
  name: string,
  requests: T[],
): T | undefined {
  if (part.type !== "tool") return undefined
  const tp = part as unknown as ToolPart
  if (tp.tool !== name) return undefined
  return requests.find((r) => r.tool?.callID === tp.callID && r.tool?.messageID === tp.messageID)
}

/** A question tool part still executes until the backend returns its result. */
export function questionBusy(part: SDKPart): boolean {
  if (part.type !== "tool") return false
  const status = (part as unknown as ToolPart).state?.status
  return status === "pending" || status === "running"
}
