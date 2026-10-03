import * as vscode from "vscode"

/**
 * Backend selection for the browser-automation and browser-search services.
 *
 * There is deliberately no fallback: the user's chosen backend is the backend.
 * A missing runtime is a hard, actionable error, never a silent switch to a
 * different driver, because the three drivers differ in ways that materially
 * affect the user (background vs foreground input, profile handling, platform
 * coverage).
 */

export type BrowserBackend = "cua" | "patchright" | "nodriver"
export type SearchBackend = "cua" | "browser" | "nodriver"

export const CUA_SERVER = "aks-copilot-cua"
export const PATCHRIGHT_SERVER = "aks-copilot-patchright"
export const NODRIVER_SERVER = "aks-copilot-nodriver"
export const SEARCH_SERVER = "aks-copilot-search"

const AUTOMATION_CONFIG = "aks-copilot.new.browserAutomation"
const ROOT_CONFIG = "aks-copilot.new"

export function browserBackend(): BrowserBackend {
  const value = vscode.workspace.getConfiguration(AUTOMATION_CONFIG).get<string>("backend", "cua")
  return value === "patchright" || value === "nodriver" ? value : "cua"
}

export function searchBackend(): SearchBackend {
  const value = vscode.workspace.getConfiguration(ROOT_CONFIG).get<string>("searchBackend", "cua")
  return value === "browser" || value === "nodriver" ? value : "cua"
}

export function browserAutomationEnabled(): boolean {
  return vscode.workspace.getConfiguration(AUTOMATION_CONFIG).get<boolean>("enabled", false) === true
}

export function browserSearchEnabled(): boolean {
  return vscode.workspace.getConfiguration(ROOT_CONFIG).get<boolean>("searchViaBrowser", false) === true
}

/** The CUA driver backs automation and search; it is used when either selects it. */
export function cuaInUse(): boolean {
  return browserBackend() === "cua" || searchBackend() === "cua"
}

export function cuaNeeded(): boolean {
  return (browserAutomationEnabled() && browserBackend() === "cua") || (browserSearchEnabled() && searchBackend() === "cua")
}

/** Tool-name prefix for the selected automation backend. */
export function automationServerName(): string {
  const backend = browserBackend()
  if (backend === "cua") return CUA_SERVER
  if (backend === "nodriver") return NODRIVER_SERVER
  return PATCHRIGHT_SERVER
}

/** Settings that should trigger a backend reconcile. */
export const BACKEND_CONFIG_KEYS = [
  `${AUTOMATION_CONFIG}.backend`,
  `${AUTOMATION_CONFIG}.enabled`,
  `${AUTOMATION_CONFIG}.headless`,
  `${AUTOMATION_CONFIG}.mode`,
  `${ROOT_CONFIG}.searchBackend`,
  `${ROOT_CONFIG}.searchViaBrowser`,
  `${ROOT_CONFIG}.searchEngine`,
  `${ROOT_CONFIG}.searchEngineCustomUrl`,
  `${ROOT_CONFIG}.cua.driverPath`,
  `${ROOT_CONFIG}.cua.permissionMode`,
]
