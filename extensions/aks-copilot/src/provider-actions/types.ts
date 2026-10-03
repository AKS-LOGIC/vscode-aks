/**
 * Shared action-context types and the small validation helpers used by every
 * provider action handler.
 */
import type { aks_copilot_client } from "@aks-copilot/sdk/v2"
import { validateProviderID as validateProviderIDShared } from "../shared/custom-provider"

export type PostMessage = (message: unknown) => void
export type GetErrorMessage = (error: unknown) => string
export type SetCachedConfig = (msg: unknown) => void
export type AuthMetadata = Record<string, string>

export interface ActionContext {
  client: aks_copilot_client
  postMessage: PostMessage
  getErrorMessage: GetErrorMessage
  workspaceDir: string
  disposeGlobal: (reason: string) => Promise<void>
  fetchAndSendProviders: () => Promise<void>
}

export function postError(
  ctx: ActionContext,
  requestId: string,
  providerID: string,
  action: "connect" | "disconnect" | "authorize",
  message: string,
) {
  ctx.postMessage({ type: "providerActionError", requestId, providerID, action, message })
}

export function validateID(
  ctx: ActionContext,
  requestId: string,
  providerID: string,
  action: "connect" | "disconnect" | "authorize",
): string | null {
  const result = validateProviderIDShared(providerID)
  if ("value" in result) return result.value
  postError(ctx, requestId, providerID, action, result.error)
  return null
}

export function cleanMetadata(input?: Record<string, unknown>): AuthMetadata | undefined {
  const entries = Object.entries(input ?? {})
    .map(([key, value]) => [key, typeof value === "string" ? value.trim() : ""] as const)
    .filter(([key, value]) => key !== "" && value !== "")
  if (entries.length === 0) return undefined
  return Object.fromEntries(entries)
}
