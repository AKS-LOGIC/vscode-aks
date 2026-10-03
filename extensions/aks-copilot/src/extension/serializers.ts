/**
 * Webview panel serializer registration so each standalone surface restores
 * (or is cleanly disposed) after a VS Code restart.
 */
import * as vscode from "vscode"
import { AgentManagerProvider } from "../agent-manager/AgentManagerProvider"
import type { VscodeHost } from "../agent-manager/vscode-host"
import { DocumentViewerProvider } from "../DocumentViewerProvider"
import { DiffViewerProvider } from "../diff/DiffViewerProvider"
import { MarketplacePanelProvider } from "../MarketplacePanelProvider"
import type { SettingsEditorProvider } from "../SettingsEditorProvider"

export function registerSerializers(deps: {
  context: vscode.ExtensionContext
  isAgentManagerRestoreDisabled: () => boolean
  agentManagerHost: VscodeHost
  agentManagerProvider: AgentManagerProvider
  settingsEditorProvider: SettingsEditorProvider
  marketplacePanelProvider: MarketplacePanelProvider
  diffViewerProvider: DiffViewerProvider
}): void {
  const {
    context,
    isAgentManagerRestoreDisabled,
    agentManagerHost,
    agentManagerProvider,
    settingsEditorProvider,
    marketplacePanelProvider,
    diffViewerProvider,
  } = deps

  // Register serializer so Agent Manager restores when VS Code restarts
  context.subscriptions.push(
    vscode.window.registerWebviewPanelSerializer(AgentManagerProvider.viewType, {
      deserializeWebviewPanel(panel: vscode.WebviewPanel) {
        if (isAgentManagerRestoreDisabled()) {
          panel.dispose()
          return Promise.resolve()
        }
        const ctx = agentManagerHost.wrapExistingPanel(panel, {
          onBeforeMessage: (msg) => agentManagerProvider.handleMessage(msg),
          worktreeDirectories: () => agentManagerProvider.getWorktreeDirectories(),
          workspaceRoot: () => agentManagerProvider.workspaceRoot(),
          projectId: () => agentManagerProvider.projectId(),
        })
        agentManagerProvider.deserializePanel(ctx)
        return Promise.resolve()
      },
    }),
  )

  // Register serializers so standalone panels restore on restart
  const settingsViews = ["settingsPanel", "profilePanel"] as const
  for (const suffix of settingsViews) {
    context.subscriptions.push(
      vscode.window.registerWebviewPanelSerializer(`aks-copilot.new.${suffix}`, {
        deserializeWebviewPanel(panel: vscode.WebviewPanel) {
          settingsEditorProvider.deserializePanel(panel)
          return Promise.resolve()
        },
      }),
    )
  }

  context.subscriptions.push(
    vscode.window.registerWebviewPanelSerializer(MarketplacePanelProvider.viewType, {
      deserializeWebviewPanel(panel: vscode.WebviewPanel) {
        marketplacePanelProvider.deserializePanel(panel)
        return Promise.resolve()
      },
    }),
  )

  context.subscriptions.push(
    vscode.window.registerWebviewPanelSerializer(DocumentViewerProvider.viewType, {
      deserializeWebviewPanel(panel: vscode.WebviewPanel) {
        panel.dispose()
        return Promise.resolve()
      },
    }),
  )

  context.subscriptions.push(
    vscode.window.registerWebviewPanelSerializer(DiffViewerProvider.viewType, {
      deserializeWebviewPanel(panel: vscode.WebviewPanel) {
        diffViewerProvider.deserializePanel(panel)
        return Promise.resolve()
      },
    }),
  )

  context.subscriptions.push(
    vscode.window.registerWebviewPanelSerializer("aks-copilot.new.SubAgentViewerPanel", {
      deserializeWebviewPanel(panel: vscode.WebviewPanel) {
        // Sub-agent viewer requires a session ID that can't be recovered
        // after restart, so dispose the stale panel cleanly.
        panel.dispose()
        return Promise.resolve()
      },
    }),
  )
}
