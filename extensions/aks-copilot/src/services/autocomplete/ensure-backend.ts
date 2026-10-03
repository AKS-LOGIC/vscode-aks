import * as vscode from "vscode"
import type { aks_copilot_connection_service } from "../cli-backend"

/**
 * Start the CLI backend if autocomplete is enabled and a workspace folder exists.
 * Idempotent — connectionService.connect() deduplicates concurrent calls.
 */
export function ensureBackendForAutocomplete(connection: aks_copilot_connection_service): void {
  const enabled =
    vscode.workspace.getConfiguration("aks-copilot.new.autocomplete").get<boolean>("enableAutoTrigger") ?? true
  const dir = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath
  if (!enabled || !dir) return
  connection.connect(dir).catch((err) => {
    console.error("[aks-copilot New] Autocomplete: Failed to start CLI backend:", err)
  })
}
