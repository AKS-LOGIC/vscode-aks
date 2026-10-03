/**
 * Command, toolbar, and URI-adjacent registration extracted from extension.activate.
 * All handlers close over the objects passed in through `deps`.
 */
import * as vscode from "vscode"
import type { aks_copilot_provider } from "../aks-copilot-provider"
import type { AgentManagerProvider } from "../agent-manager/AgentManagerProvider"
import type { BrowserAutomationService } from "../services/browser-automation"
import type { CaffeinationService } from "../services/caffeination"
import type { DiffViewerProvider } from "../diff/DiffViewerProvider"
import type { MarketplacePanelProvider } from "../MarketplacePanelProvider"
import type { RemoteStatusService } from "../services/RemoteStatusService"
import type { SettingsEditorProvider } from "../SettingsEditorProvider"
import type { SubAgentViewerProvider } from "../SubAgentViewerProvider"
import { setBridgeToken } from "../services/browser-automation/token"
import { TelemetryEventName, TelemetryProxy } from "../services/telemetry"

export interface CommandDeps {
  context: vscode.ExtensionContext
  provider: aks_copilot_provider
  agentManagerProvider: AgentManagerProvider
  marketplacePanelProvider: MarketplacePanelProvider
  settingsEditorProvider: SettingsEditorProvider
  subAgentViewerProvider: SubAgentViewerProvider
  diffViewerProvider: DiffViewerProvider
  browserAutomationService: BrowserAutomationService
  remoteService: RemoteStatusService
  awake: CaffeinationService
  toggle: (enabled: boolean) => Promise<void>
}

/**
 * Add extension commands to terminal.integrated.commandsToSkipShell so they
 * work when a VS Code terminal has focus. The setting only ships with built-in
 * commands; extension commands must be added explicitly.
 */
export function ensureCommandsSkipShell(commands: string[]): void {
  const config = vscode.workspace.getConfiguration("terminal.integrated")
  const info = config.inspect<string[]>("commandsToSkipShell")
  // Update whichever scope already carries an override so we don't
  // shadow workspace settings or leak workspace values into global.
  const [existing, target] = info?.workspaceFolderValue
    ? [info.workspaceFolderValue, vscode.ConfigurationTarget.WorkspaceFolder]
    : info?.workspaceValue
      ? [info.workspaceValue, vscode.ConfigurationTarget.Workspace]
      : [info?.globalValue ?? [], vscode.ConfigurationTarget.Global]
  const missing = commands.filter((cmd) => !existing.includes(cmd))
  if (missing.length === 0) return
  config.update("commandsToSkipShell", [...existing, ...missing], target)
}

export function registerCommands(deps: CommandDeps): void {
  const {
    context,
    provider,
    agentManagerProvider,
    marketplacePanelProvider,
    settingsEditorProvider,
    subAgentViewerProvider,
    diffViewerProvider,
    browserAutomationService,
    remoteService,
    awake,
    toggle,
  } = deps

  // Ensure Agent Manager navigation keybindings work when a VS Code terminal has focus.
  // The terminal intercepts all keystrokes unless the command is listed in
  // terminal.integrated.commandsToSkipShell, which only contains built-in
  // commands by default.
  const skip = [
    "aks-copilot.new.agentManagerOpen",
    "aks-copilot.new.agentManager.showTerminal",
    "aks-copilot.new.agentManager.previousTerminal",
    "aks-copilot.new.agentManager.nextTerminal",
  ]
  if (process.platform === "darwin") skip.push("aks-copilot.new.agentManager.runScript")
  ensureCommandsSkipShell(skip)

  // Sidebar menus use wrapper commands so this event measures real title button presses,
  // not programmatic opens, shortcuts, or editor title commands.
  const track = (button: string, command: string) => {
    TelemetryProxy.capture(TelemetryEventName.TITLE_BUTTON_CLICKED, {
      button,
      surface: "sidebar_title",
    })
    void vscode.commands.executeCommand(command)
  }

  // Register toolbar button command handlers
  context.subscriptions.push(
    vscode.commands.registerCommand("aks-copilot.new.sidebarTitle.plusButtonClicked", () => {
      track("new_task", "aks-copilot.new.plusButtonClicked")
    }),
    vscode.commands.registerCommand("aks-copilot.new.sidebarTitle.historyButtonClicked", () => {
      track("history", "aks-copilot.new.historyButtonClicked")
    }),
    vscode.commands.registerCommand("aks-copilot.new.sidebarTitle.agentManagerOpen", () => {
      track("agent_manager", "aks-copilot.new.agentManagerOpen")
    }),
    vscode.commands.registerCommand("aks-copilot.new.sidebarTitle.marketplaceButtonClicked", () => {
      track("marketplace", "aks-copilot.new.marketplaceButtonClicked")
    }),
    vscode.commands.registerCommand("aks-copilot.new.sidebarTitle.profileButtonClicked", () => {
      track("profile", "aks-copilot.new.profileButtonClicked")
    }),
    vscode.commands.registerCommand("aks-copilot.new.sidebarTitle.settingsButtonClicked", () => {
      track("settings", "aks-copilot.new.settingsButtonClicked")
    }),
    vscode.commands.registerCommand("aks-copilot.new.plusButtonClicked", () => {
      void vscode.commands.executeCommand("workbench.action.openChat")
    }),
    vscode.commands.registerCommand("aks-copilot.new.agentManagerOpen", () => {
      agentManagerProvider.openPanel()
    }),
    vscode.commands.registerCommand("aks-copilot.new.marketplaceButtonClicked", (directory?: string | null) => {
      marketplacePanelProvider.openPanel(directory)
    }),
    vscode.commands.registerCommand("aks-copilot.new.historyButtonClicked", () => {
      void vscode.commands.executeCommand("workbench.action.openChat")
    }),
    vscode.commands.registerCommand("aks-copilot.new.cycleAgentMode", () => {
      agentManagerProvider.postMessage({ type: "action", action: "cycleAgentMode" })
    }),
    vscode.commands.registerCommand("aks-copilot.new.cyclePreviousAgentMode", () => {
      agentManagerProvider.postMessage({ type: "action", action: "cyclePreviousAgentMode" })
    }),
    vscode.commands.registerCommand("aks-copilot.new.profileButtonClicked", () => {
      settingsEditorProvider.openPanel("profile")
    }),
    vscode.commands.registerCommand("aks-copilot.new.settingsButtonClicked", (tab?: string, projectId?: string) => {
      settingsEditorProvider.openPanel("settings", tab, projectId)
    }),
    vscode.commands.registerCommand("aks-copilot.new.openIndexingSettings", () => {
      settingsEditorProvider.openPanel("settings", "indexing")
    }),
    vscode.commands.registerCommand("aks-copilot.new.browserAutomation.setBridgeToken", async () => {
      const token = await vscode.window.showInputBox({
        prompt: "Playwright Extension bridge token",
        password: true,
        ignoreFocusOut: true,
        placeHolder: "PLAYWRIGHT_MCP_EXTENSION_TOKEN",
      })
      if (token === undefined) return
      await setBridgeToken(context.secrets, token.trim() || undefined)
      await browserAutomationService.reregisterIfEnabled()
      void vscode.window.showInformationMessage("Browser bridge token saved.")
    }),
    vscode.commands.registerCommand("aks-copilot.new.browserAutomation.clearBridgeToken", async () => {
      await setBridgeToken(context.secrets, undefined)
      await browserAutomationService.reregisterIfEnabled()
      void vscode.window.showInformationMessage("Browser bridge token cleared.")
    }),
    vscode.commands.registerCommand("aks-copilot.new.showMemory", async () => {
      if (agentManagerProvider.isActive()) {
        await agentManagerProvider.showMemory()
        return
      }
      await vscode.commands.executeCommand("workbench.action.openChat")
    }),
    vscode.commands.registerCommand("aks-copilot.new.toggleMemory", async () => {
      if (agentManagerProvider.isActive()) {
        await agentManagerProvider.toggleMemory()
        return
      }
      await vscode.commands.executeCommand("workbench.action.openChat")
    }),
    vscode.commands.registerCommand("aks-copilot.new.toggleCaffeination", (enabled?: boolean) => {
      const state = awake.getState()
      const next = typeof enabled === "boolean" ? enabled : !(state.enabled || state.active)
      if (next && !state.available) {
        return vscode.window.showWarningMessage(state.error ?? "Keep Awake is unavailable on this platform.")
      }
      return toggle(next)
    }),
    vscode.commands.registerCommand("aks-copilot.new.generateTerminalCommand", async () => {
      const input = await vscode.window.showInputBox({
        prompt: "Describe the terminal command you want to generate",
        placeHolder: "e.g., find all .ts files modified in the last 24 hours",
      })
      if (!input) return
      await vscode.commands.executeCommand("workbench.action.chat.open", {
        query: `Generate a terminal command: ${input}`,
        isPartialQuery: true,
      })
    }),
    vscode.commands.registerCommand("aks-copilot.new.toggleRemote", () => {
      remoteService.toggle().catch((err) => console.error("[aks-copilot New] toggleRemote command failed:", err))
    }),
    vscode.commands.registerCommand("aks-copilot.new.openInTab", () => {
      return vscode.commands.executeCommand("workbench.action.openChat")
    }),
    vscode.commands.registerCommand(
      "aks-copilot.new.showChanges",
      (arg?: Parameters<DiffViewerProvider["openFromCommand"]>[0]) => {
        diffViewerProvider.openFromCommand(arg)
      },
    ),
    vscode.commands.registerCommand(
      "aks-copilot.new.openSubAgentViewer",
      (sessionID: string, title?: string, directory?: string) => {
        subAgentViewerProvider.openPanel(sessionID, title, directory)
      },
    ),
    vscode.commands.registerCommand("aks-copilot.new.agentManager.diagnostics", () => {
      // diagnose() spawns git/gh probes and writes to the output channel; a rejection (disposed
      // channel, disposed context mid-probe) would otherwise be an invisible unhandled rejection.
      void agentManagerProvider.diagnose().catch((err: unknown) => {
        console.error("[aks-copilot New] Agent Manager diagnostics failed:", err)
      })
    }),
    ...(
      [
        ["aks-copilot.new.agentManager.previousSession", "sessionPrevious"],
        ["aks-copilot.new.agentManager.nextSession", "sessionNext"],
        ["aks-copilot.new.agentManager.previousTab", "tabPrevious"],
        ["aks-copilot.new.agentManager.nextTab", "tabNext"],
        ["aks-copilot.new.agentManager.previousTerminal", "terminalPrevious"],
        ["aks-copilot.new.agentManager.nextTerminal", "terminalNext"],
        ["aks-copilot.new.agentManager.search", "search"],
        ["aks-copilot.new.agentManager.showTerminal", "showTerminal"],
        ["aks-copilot.new.agentManager.runScript", "runScript"],
        ["aks-copilot.new.agentManager.toggleDiff", "toggleDiff"],
        ["aks-copilot.new.agentManager.showShortcuts", "showShortcuts"],
        ["aks-copilot.new.agentManager.newTab", "newTab"],
        ["aks-copilot.new.agentManager.newTerminalTab", "newTerminalTab"],
        ["aks-copilot.new.agentManager.newSideTerminal", "newSideTerminal"],
        ["aks-copilot.new.agentManager.closeTab", "closeTab"],
        ["aks-copilot.new.agentManager.newWorktree", "newWorktree"],
        ["aks-copilot.new.agentManager.quickWorktree", "quickWorktree"],
        ["aks-copilot.new.agentManager.openWorktree", "openWorktree"],
        ["aks-copilot.new.agentManager.updateFromBase", "updateFromBase"],
        ["aks-copilot.new.agentManager.openPR", "openPR"],
        ["aks-copilot.new.agentManager.closeWorktree", "closeWorktree"],
      ] as const
    ).map(([command, action]) =>
      vscode.commands.registerCommand(command, () => {
        agentManagerProvider.postMessage({ type: "action", action })
      }),
    ),
    vscode.commands.registerCommand("aks-copilot.new.agentManager.advancedWorktree", () =>
      agentManagerProvider.openAdvancedWorktree(),
    ),
    ...Array.from({ length: 9 }, (_, i) =>
      vscode.commands.registerCommand(`aks-copilot.new.agentManager.jumpTo${i + 1}`, () => {
        agentManagerProvider.postMessage({ type: "action", action: `jumpTo${i + 1}` })
      }),
    ),
  )
}
