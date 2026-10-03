import * as os from "os"
import * as vscode from "vscode"
import { buildWebviewHtml } from "../../utils"
import { resolvePanelProjectDirectory } from "../../project-directory"
import type { aks_copilot_connection_service } from "../cli-backend"

export function resolveMarketplaceProject(): string | null {
  const editor = vscode.window.activeTextEditor
  const active =
    editor?.document.uri.scheme === "file"
      ? vscode.workspace.getWorkspaceFolder(editor.document.uri)?.uri.fsPath
      : undefined
  return resolvePanelProjectDirectory(active, vscode.workspace.workspaceFolders)
}

export function resolveMarketplaceDirectory(project: string | null): string {
  return project ?? vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? os.homedir()
}

export function resolveRelevanceRoots(project: string | null): vscode.Uri[] {
  if (!project) return vscode.workspace.workspaceFolders?.map((folder) => folder.uri) ?? []
  const folder = vscode.workspace.workspaceFolders?.find((item) => item.uri.fsPath === project)
  return [folder?.uri ?? vscode.Uri.file(project)]
}

export function openMarketplaceExternal(raw: unknown): void {
  if (typeof raw !== "string") return
  const uri = vscode.Uri.parse(raw)
  if (uri.scheme !== "http" && uri.scheme !== "https") return
  void vscode.env.openExternal(uri)
}

export function buildMarketplaceHtml(
  webview: vscode.Webview,
  extensionUri: vscode.Uri,
  connection: aks_copilot_connection_service,
): string {
  return buildWebviewHtml(webview, {
    scriptUri: webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, "dist", "marketplace.js")),
    styleUri: webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, "dist", "marketplace.css")),
    iconsBaseUri: webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, "assets", "icons")),
    workerUri: webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, "dist", "shiki-worker.js")),
    title: "aks_copilot Marketplace",
    port: connection.getServerInfo()?.port,
  })
}
