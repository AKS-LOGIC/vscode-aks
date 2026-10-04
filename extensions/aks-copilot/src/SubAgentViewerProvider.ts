import * as vscode from "vscode"
import { sessionResource } from "./chat/aks-copilot-sessions"

/**
 * Opens a sub-agent (child) session in the native chat.
 *
 * The fork rendered child sessions in a read-only webview backed by a second
 * `aks_copilot_provider`. The native session content provider now resolves any
 * aks-copilot session resource — including child sessions — so this just opens
 * the resource.
 */
export class SubAgentViewerProvider implements vscode.Disposable {
  openPanel(sessionID: string, _title?: string, directory?: string): void {
    void vscode.commands.executeCommand("vscode.open", sessionResource(sessionID, directory ?? ""))
  }

  dispose(): void {
    // Nothing to dispose: the native chat owns the session view.
  }
}
