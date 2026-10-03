/**
 * Webview-facing projections for sessions, providers, and agents.
 */
import type { Session, Agent, ProviderListResponse } from "@aks-copilot/sdk/v2/client"

/** A single provider entry as returned by the /provider list endpoint. */
export type ProviderInfo = ProviderListResponse["all"][number]

export function sessionToWebview(
  session: Pick<Session, "id" | "parentID" | "title" | "time" | "summary" | "revert" | "metadata">,
) {
  const goal = session.metadata?.["kilo.goal"]
  return {
    id: session.id,
    parentID: session.parentID ?? null,
    title: session.title,
    createdAt: new Date(session.time.created).toISOString(),
    updatedAt: new Date(session.time.updated).toISOString(),
    // Use null (not undefined) so the value survives postMessage JSON serialization.
    // Without this, unrevert responses lose the revert key entirely and the
    // SolidJS store merge never clears the existing revert state.
    revert: session.revert ?? null,
    summary: session.summary ?? null,
    goal:
      goal &&
      typeof goal === "object" &&
      "text" in goal &&
      typeof goal.text === "string" &&
      "active" in goal &&
      typeof goal.active === "boolean"
        ? {
            text: goal.text,
            active: goal.active,
            ...("status" in goal &&
            (goal.status === "active" ||
              goal.status === "complete" ||
              goal.status === "blocked" ||
              goal.status === "paused")
              ? { status: goal.status }
              : {}),
            ...("reason" in goal && typeof goal.reason === "string" ? { reason: goal.reason } : {}),
          }
        : null,
  }
}

export function indexProvidersById(all: ProviderInfo[]): Record<string, ProviderInfo> {
  const normalized: Record<string, ProviderInfo> = {}
  for (const provider of all) {
    normalized[provider.id] = provider
  }
  return normalized
}

export function filterVisibleAgents(agents: Agent[]): { visible: Agent[]; defaultAgent: string } {
  const visible = agents.filter((a) => a.mode !== "subagent" && !a.hidden)
  const defaultAgent = visible.length > 0 ? visible[0]!.name : "code"
  return { visible, defaultAgent }
}
