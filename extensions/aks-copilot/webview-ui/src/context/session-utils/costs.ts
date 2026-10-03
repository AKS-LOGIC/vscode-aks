import { childID } from "../../../../src/aks-copilot-provider/task-session"
import { calcTotalCost } from "./metrics"
import { stringField, type TaskPart } from "./tools"

/** Minimal message shape for cost breakdown helpers. */
export type CostMessage = { id: string; role: string; cost?: number }

/**
 * Build a map of session ID → **own cost** for each session in the family
 * that has non-zero own cost.
 *
 * Pure function — no store dependency.
 */
export function buildFamilyCosts(
  family: Set<string>,
  messages: Record<string, Array<{ role: string; cost?: number }>>,
  sessions: Record<string, { parentID?: string | null } | undefined>,
  parents: Map<string, string> = new Map(),
): Map<string, number> {
  const totals = new Map<string, number>()
  for (const sid of family) totals.set(sid, calcTotalCost(messages[sid] ?? []))

  const own = new Map<string, number>(totals)
  for (const sid of family) {
    const parent = sessions[sid]?.parentID ?? parents.get(sid)
    if (!parent || !own.has(parent)) continue
    own.set(parent, (own.get(parent) ?? 0) - (totals.get(sid) ?? 0))
  }

  const costs = new Map<string, number>()
  for (const [sid, cost] of own) {
    if (cost > 0) costs.set(sid, cost)
  }
  return costs
}

/**
 * Build child session ID -> parent session ID links from task tool metadata.
 * This fills the gap when child messages are synced before their SessionInfo.
 */
export function buildFamilyParents(
  family: Set<string>,
  messages: Record<string, CostMessage[]>,
  parts: Record<string, TaskPart[]>,
): Map<string, string> {
  return buildFamilyParentsFromTools(family, (sid) => {
    const msgs = messages[sid]
    if (!msgs) return []
    return msgs.flatMap((msg) => parts[msg.id] ?? [])
  })
}

export function buildFamilyParentsFromTools(
  family: Set<string>,
  tools: (sessionID: string) => readonly TaskPart[],
): Map<string, string> {
  const parents = new Map<string, string>()
  for (const sid of family) {
    for (const p of tools(sid)) {
      const child = childID(p)
      if (!child || !family.has(child) || parents.has(child)) continue
      parents.set(child, sid)
    }
  }
  return parents
}

const LABEL_CAP = 24

/**
 * Build a map of child session ID → label by scanning tool parts in the
 * family for task tool metadata. Pure function — no store dependency.
 */
export function buildFamilyLabels(
  family: Set<string>,
  messages: Record<string, CostMessage[]>,
  parts: Record<string, TaskPart[]>,
): Map<string, string> {
  return buildFamilyLabelsFromTools(family, (sid) => {
    const msgs = messages[sid]
    if (!msgs) return []
    return msgs.flatMap((msg) => parts[msg.id] ?? [])
  })
}

export function buildFamilyLabelsFromTools(
  family: Set<string>,
  tools: (sessionID: string) => readonly TaskPart[],
): Map<string, string> {
  const labels = new Map<string, string>()
  for (const sid of family) {
    for (const p of tools(sid)) {
      if (p.type !== "tool") continue
      const child = childID(p)
      if (!child || !family.has(child)) continue
      const raw =
        stringField(p.state?.input?.subagent_type) ?? stringField(p.state?.input?.description) ?? p.tool ?? "task"
      const desc = raw.length > LABEL_CAP ? raw.slice(0, LABEL_CAP - 2) + "…" : raw
      if (!labels.has(child)) labels.set(child, desc)
    }
  }
  return labels
}

/**
 * Combine costs and labels into the final breakdown array.
 * Pure function — no store dependency.
 */
export function buildCostBreakdown(
  root: string,
  costs: Map<string, number>,
  labels: Map<string, string>,
  rootLabel: string,
): Array<{ label: string; cost: number }> {
  const items: Array<{ label: string; cost: number }> = []
  for (const [sid, cost] of costs) {
    const label = sid === root ? rootLabel : (labels.get(sid) ?? sid.slice(0, 8))
    items.push({ label, cost })
  }
  return items
}

const VISIBLE_CHILDREN = 8

/**
 * Collapse a cost breakdown for display in the tooltip.
 * Pure function — no store dependency.
 */
export function collapseCostBreakdown(
  items: Array<{ label: string; cost: number }>,
  summaryLabel: (count: number) => string,
): Array<{ label: string; cost: number }> {
  const root = items[0]
  const children = items.slice(1)
  const reversed = [...children].reverse()

  if (reversed.length <= VISIBLE_CHILDREN) return [root, ...reversed]

  const visible = reversed.slice(0, VISIBLE_CHILDREN)
  const hidden = reversed.slice(VISIBLE_CHILDREN)
  const aggregated = hidden.reduce((sum, e) => sum + e.cost, 0)
  return [root, ...visible, { label: summaryLabel(hidden.length), cost: aggregated }]
}
