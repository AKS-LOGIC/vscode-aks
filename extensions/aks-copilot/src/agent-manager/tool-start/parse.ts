import type { ToolTask, ToolRequest } from "./types"



export function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object"
}

export function model(value: unknown): ToolTask["model"] {
  if (!record(value)) return undefined
  const providerID = typeof value.providerID === "string" ? value.providerID.trim() : ""
  const modelID = typeof value.modelID === "string" ? value.modelID.trim() : ""
  if (!providerID || !modelID) return undefined
  return { providerID, modelID }
}

export function task(value: unknown): ToolTask | undefined {
  if (!record(value)) return undefined
  const out: ToolTask = {}
  for (const key of ["prompt", "name", "branchName"] as const) {
    if (Object.hasOwn(value, key) && typeof value[key] === "string" && value[key].trim()) out[key] = value[key]
  }
  const hasModel = Object.hasOwn(value, "model")
  const selected = hasModel ? model(value.model) : undefined
  if (hasModel && !selected) return undefined
  if (selected) out.model = selected

  if (Object.hasOwn(value, "variant")) {
    if (!selected || typeof value.variant !== "string" || !value.variant.trim()) return undefined
    out.variant = value.variant.trim()
  }
  if (selected && !out.prompt) return undefined
  if (!out.prompt && !out.name && !out.branchName) return undefined
  return out
}

export function parseToolRequest(value: unknown): ToolRequest | undefined {
  if (!record(value)) return undefined
  const mode = value.mode
  const tasks = value.tasks
  if (mode !== "worktree" && mode !== "local") return undefined
  if (!Array.isArray(tasks) || tasks.length === 0) return undefined
  const limited = tasks.slice(0, 20)
  if (value.worktreeID != null) {
    if (typeof value.worktreeID !== "string" || !value.worktreeID.trim()) return undefined
    if (mode !== "local" || value.versions === true) return undefined
    if (tasks.some((item) => record(item) && item.branchName != null)) return undefined
  }
  const parsed = limited.map(task).filter((item): item is ToolTask => !!item)
  if (parsed.length !== limited.length) return undefined
  return {
    requestID: typeof value.requestID === "string" ? value.requestID : `am-${Date.now()}`,
    projectId: typeof value.projectId === "string" ? value.projectId : undefined,
    sessionID: typeof value.sessionID === "string" ? value.sessionID : undefined,
    directory: typeof value.directory === "string" ? value.directory : undefined,
    sandboxInheritanceToken:
      typeof value.sandboxInheritanceToken === "string" ? value.sandboxInheritanceToken : undefined,
    mode,
    ...(value.worktreeID != null ? { worktreeID: value.worktreeID as string } : {}),
    versions: typeof value.versions === "boolean" ? value.versions : undefined,
    tasks: parsed,
  }
}