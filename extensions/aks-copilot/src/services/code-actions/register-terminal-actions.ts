import * as vscode from "vscode"
import type { aks_copilot_provider } from "../../aks-copilot-provider"
import type { AgentManagerProvider } from "../../agent-manager/AgentManagerProvider"
import { createPrompt } from "./support-prompt"
import { getTerminalContents } from "../terminal/context"

/**
 * Terminal actions now drive the native chat participant. The retired webview
 * chat is never posted to; the provider/agent-manager arguments are accepted
 * for call-site compatibility.
 */
async function openNativeChat(query: string): Promise<void> {
  await vscode.commands.executeCommand("workbench.action.chat.open", { query })
}

export function registerTerminalActions(
  context: vscode.ExtensionContext,
  provider: aks_copilot_provider,
  agentManager?: AgentManagerProvider,
): void {
  void provider
  void agentManager

  context.subscriptions.push(
    vscode.commands.registerCommand("aks-copilot.new.terminalAddToContext", async (args: any) => {
      let content = args?.selection as string | undefined
      if (!content) {
        content = (await getTerminalContents(-1)).content
      }
      if (!content) {
        vscode.window.showInformationMessage("No terminal content available. Select text in the terminal first.")
        return
      }
      const prompt = createPrompt("TERMINAL_ADD_TO_CONTEXT", {
        terminalContent: content,
        userInput: "",
      })
      await openNativeChat(prompt)
    }),

    vscode.commands.registerCommand("aks-copilot.new.terminalFixCommand", async (args: any) => {
      let content = args?.selection as string | undefined
      if (!content) {
        content = (await getTerminalContents(1)).content
      }
      if (!content) {
        vscode.window.showInformationMessage("No terminal content available. Select text in the terminal first.")
        return
      }
      const prompt = createPrompt("TERMINAL_FIX", {
        terminalContent: content,
        userInput: "",
      })
      await openNativeChat(prompt)
    }),

    vscode.commands.registerCommand("aks-copilot.new.terminalExplainCommand", async (args: any) => {
      let content = args?.selection as string | undefined
      if (!content) {
        content = (await getTerminalContents(1)).content
      }
      if (!content) {
        vscode.window.showInformationMessage("No terminal content available. Select text in the terminal first.")
        return
      }
      const prompt = createPrompt("TERMINAL_EXPLAIN", {
        terminalContent: content,
        userInput: "",
      })
      await openNativeChat(prompt)
    }),
  )
}
