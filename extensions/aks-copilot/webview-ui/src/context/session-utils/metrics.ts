import type { Part, SessionInfo, SessionModelUsage } from "../../types/messages"
import { SNAPSHOT_PROGRESS_TEXT, snapshotProgress } from "./messages"

/**
 * Derive a human-readable status string from the last streaming part.
 * Returns undefined for part types that don't map to a status.
 */
export function computeStatus(
  part: Part | undefined,
  t: (key: string, params?: Record<string, string | number>) => string,
): string | undefined {
  if (!part) return undefined
  if (part.type === "tool") {
    switch (part.tool) {
      case "task":
        return t("ui.sessionTurn.status.delegating")
      case "todowrite":
      case "todoread":
        return t("ui.sessionTurn.status.planning")
      case "read":
        return t("ui.sessionTurn.status.gatheringContext")
      case "list":
      case "grep":
      case "glob":
        return t("ui.sessionTurn.status.searchingCodebase")
      case "webfetch":
        return t("ui.sessionTurn.status.searchingWeb")
      case "edit":
      case "write":
        return t("ui.sessionTurn.status.makingEdits")
      case "bash":
        return t("ui.sessionTurn.status.runningCommands")
      default:
        return undefined
    }
  }
  if (part.type === "reasoning") return t("ui.sessionTurn.status.thinking")
  if (part.type === "text") return snapshotProgress(part) ? SNAPSHOT_PROGRESS_TEXT : t("session.status.writingResponse")
  return undefined
}

/**
 * Calculate total cost across all assistant messages.
 */
export function calcTotalCost(messages: Array<{ role: string; cost?: number }>): number {
  return messages.reduce((sum, m) => sum + (m.role === "assistant" ? (m.cost ?? 0) : 0), 0)
}

export function sessionCost(
  items: readonly { cost: number }[],
  session: Pick<SessionInfo, "id" | "parentID"> | undefined,
  usage: Pick<SessionModelUsage, "sessionIDs" | "sessionCost" | "totals"> | undefined,
) {
  const loaded = items.reduce((sum, item) => sum + item.cost, 0)
  // Older backends report only the whole tree. Never use that for a child view.
  const reported =
    session && usage?.sessionIDs.includes(session.id)
      ? (usage.sessionCost ?? (session.parentID == null ? usage.totals.cost : undefined))
      : undefined
  return {
    total: Math.max(loaded, reported ?? 0),
    partial: reported !== undefined && Math.abs(loaded - reported) > 0.000001,
  }
}

/**
 * Calculate context usage percentage given token counts and a context limit.
 */
export function calcContextUsage(
  tokens: {
    input: number
    output: number
    reasoning?: number
    cache?: { read: number; write: number }
  },
  contextLimit: number | undefined,
): { tokens: number; percentage: number | null } {
  const total =
    tokens.input + tokens.output + (tokens.reasoning ?? 0) + (tokens.cache?.read ?? 0) + (tokens.cache?.write ?? 0)
  const percentage = contextLimit ? Math.round((total / contextLimit) * 100) : null
  return { tokens: total, percentage }
}

export type TokenUsageMessage = {
  role: string
  tokens?: {
    input: number
    output: number
    reasoning?: number
    cache?: { read: number; write: number }
  }
}

export function calcTokenUsage(
  messages: TokenUsageMessage[],
): { input: number; output: number; cached: number } | undefined {
  const total = messages.reduce(
    (sum, m) => {
      if (m.role !== "assistant" || !m.tokens) return sum
      return {
        input: sum.input + m.tokens.input,
        output: sum.output + m.tokens.output,
        cached: sum.cached + (m.tokens.cache?.read ?? 0),
      }
    },
    { input: 0, output: 0, cached: 0 },
  )

  if (total.input > 0 || total.output > 0 || total.cached > 0) return total
  return undefined
}

/**
 * Pick the throughput snapshot from the last step-finish part that carries a
 * `metrics` block. Returns `undefined` when no step-finish part carries metrics,
 * which is the signal callers use to hide the throughput UI.
 */
export function latestMetrics(parts: readonly Part[]): { generation?: number; source: "computed" } | undefined {
  let generation: number | undefined
  for (const part of parts) {
    if (part.type !== "step-finish") continue
    const metrics = part.metrics
    if (!metrics) continue
    if (metrics.generation !== undefined) generation = metrics.generation
  }
  if (generation === undefined) return undefined
  return { generation, source: "computed" }
}

export function aggregateMetrics(parts: readonly Part[]): { generation?: number; source: "computed" } | undefined {
  return latestMetrics(parts)
}

export function messageMetrics(parts: readonly Part[]): { generation?: number; source: "computed" } | undefined {
  return latestMetrics(parts)
}

/**
 * Weighted generation throughput for a single assistant message. Aggregates
 * output + reasoning tokens across every step-finish part against the sum of
 * their active model-generation durations.
 */
export function messageThroughput(parts: readonly Part[]): { generation?: number; source: "computed" } | undefined {
  let generated = 0
  let elapsedMs = 0
  for (const part of parts) {
    if (part.type !== "step-finish") continue
    const time = part.time
    if (!time || !Number.isFinite(time.elapsed) || time.elapsed <= 0) continue
    const tokens = part.tokens
    if (!tokens) continue
    const stepGenerated = tokens.output + (tokens.reasoning ?? 0)
    if (stepGenerated <= 0) continue
    generated += stepGenerated
    elapsedMs += time.elapsed
  }
  if (generated <= 0 || elapsedMs <= 0) return undefined
  const generation = (generated * 1000) / elapsedMs
  if (!Number.isFinite(generation) || generation <= 0) return undefined
  return { generation, source: "computed" }
}

export function sessionThroughput(parts: readonly Part[]): { generation?: number; source: "computed" } | undefined {
  return messageThroughput(parts)
}

function formatRateValue(value: number | undefined, locale: string): string {
  if (!Number.isFinite(value) || value === undefined || value <= 0) return "–"
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value)} t/s`
}

export function formatTG(value: number | undefined, locale: string) {
  return formatRateValue(value, locale)
}
