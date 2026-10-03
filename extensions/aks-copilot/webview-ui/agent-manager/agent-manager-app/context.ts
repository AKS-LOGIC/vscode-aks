/** Shared agent-manager controller context. */
export type Ctx = Record<string, any>

export type SidebarSelection = string | null

export const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent)
