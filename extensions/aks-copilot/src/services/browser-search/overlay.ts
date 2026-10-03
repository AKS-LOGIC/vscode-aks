/**
 * Config-overlay patch helpers for neutralizing the inbuilt web search while
 * browser search is enabled.
 *
 * The built-in `websearch` tool is denied through the runtime config overlay:
 * `permission.websearch = "deny"` and `tools.websearch = false`. The overlay
 * writer merges objects, so existing permission entries are preserved. On
 * disable we restore the prior values (or unset the keys we added) instead of
 * leaving a permanent deny in the user's config.
 */

export interface OverlayPrior {
  hadPermissionWebsearch: boolean
  permissionWebsearch?: unknown
  hadToolsWebsearch: boolean
  toolsWebsearch?: unknown
}

export interface OverlayPatch {
  set?: Record<string, unknown>
  unset?: string[][]
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

export function readPrior(raw: Record<string, unknown>): OverlayPrior {
  const permission = record(raw.permission)
  const tools = record(raw.tools)
  return {
    hadPermissionWebsearch: Object.hasOwn(permission, "websearch"),
    permissionWebsearch: permission.websearch,
    hadToolsWebsearch: Object.hasOwn(tools, "websearch"),
    toolsWebsearch: tools.websearch,
  }
}

export function enablePatch(): OverlayPatch {
  return { set: { permission: { websearch: "deny" }, tools: { websearch: false } } }
}

export function restorePatch(prior: OverlayPrior): OverlayPatch {
  const set: Record<string, unknown> = {}
  const unset: string[][] = []
  if (prior.hadPermissionWebsearch) set.permission = { websearch: prior.permissionWebsearch }
  else unset.push(["permission", "websearch"])
  if (prior.hadToolsWebsearch) set.tools = { websearch: prior.toolsWebsearch }
  else unset.push(["tools", "websearch"])
  return { ...(Object.keys(set).length ? { set } : {}), ...(unset.length ? { unset } : {}) }
}
