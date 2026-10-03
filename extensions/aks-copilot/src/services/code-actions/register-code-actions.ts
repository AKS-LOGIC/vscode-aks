import * as vscode from "vscode"
import type { aks_copilot_provider } from "../../aks-copilot-provider"
import type { AgentManagerProvider } from "../../agent-manager/AgentManagerProvider"
import { getEditorContext } from "./editor-utils"
import { createPrompt } from "./support-prompt"

/**
 * Code actions now drive the workbench's native chat participant. Prompts are
 * submitted through `workbench.action.chat.open`, which sets the chat input and
 * accepts it. The webview chat is retired, so the provider/agent-manager
 * arguments are accepted for call-site compatibility but no longer posted to.
 */
async function openNativeChat(query?: string): Promise<void> {
  await vscode.commands.executeCommand("workbench.action.chat.open", query ? { query } : undefined)
}

export function registerCodeActions(
  context: vscode.ExtensionContext,
  provider: aks_copilot_provider,
  agentManager?: AgentManagerProvider,
  activeTabProvider?: () => aks_copilot_provider | undefined,
): void {
  void provider
  void agentManager
  void activeTabProvider

  context.subscriptions.push(
    vscode.commands.registerCommand("aks-copilot.new.explainCode", async () => {
      const ctx = getEditorContext()
      if (!ctx) return
      await openNativeChat(
        createPrompt("EXPLAIN", {
          filePath: ctx.filePath,
          startLine: String(ctx.startLine),
          endLine: String(ctx.endLine),
          selectedText: ctx.selectedText,
          userInput: "",
        }),
      )
    }),

    vscode.commands.registerCommand("aks-copilot.new.fixCode", async () => {
      const ctx = getEditorContext()
      if (!ctx) return
      await openNativeChat(
        createPrompt("FIX", {
          filePath: ctx.filePath,
          startLine: String(ctx.startLine),
          endLine: String(ctx.endLine),
          selectedText: ctx.selectedText,
          diagnostics: ctx.diagnostics,
          userInput: "",
        }),
      )
    }),

    vscode.commands.registerCommand("aks-copilot.new.improveCode", async () => {
      const ctx = getEditorContext()
      if (!ctx) return
      await openNativeChat(
        createPrompt("IMPROVE", {
          filePath: ctx.filePath,
          startLine: String(ctx.startLine),
          endLine: String(ctx.endLine),
          selectedText: ctx.selectedText,
          userInput: "",
        }),
      )
    }),

    vscode.commands.registerCommand("aks-copilot.new.addToContext", async () => {
      await openNativeChat()
    }),

    vscode.commands.registerCommand("aks-copilot.new.focusChatInput", async () => {
      await openNativeChat()
      await vscode.commands.executeCommand("workbench.action.chat.focusInput")
    }),

    vscode.commands.registerCommand("aks-copilot.new.toggleChatSearch", async () => {
      await openNativeChat()
    }),
  )
}
