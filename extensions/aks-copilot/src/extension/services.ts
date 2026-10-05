/**
 * Long-lived service bootstrap for the extension host. Creates the shared CLI
 * connection, browser automation/search/CUA services, chat participant, remote
 * status, retention, and the workspace-marking side effects.
 */
import * as vscode from "vscode"
import { aks_copilot_connection_service } from "../services/cli-backend"
import { retention } from "../services/task-cleanup/retention"
import { BrowserAutomationService, BrowserBroker } from "../services/browser-automation"
import { CuaDriverService } from "../services/browser-automation/cua-service"
import { BrowserSearchService } from "../services/browser-search"
import {
  register_aks_copilot_chat_participant,
  aks_copilot_participant_id,
} from "../aks-copilot-chat-participant"
import { aks_copilot_register_mode_provider } from "../chat/aks-copilot-mode-provider"
import { registerAksCopilotInlineChat } from "../chat/aks-copilot-inline-chat"
import { aks_copilot_register_customization_provider } from "../chat/aks-copilot-customizations"
import { aks_copilot_register_model_provider } from "../chat/aks-copilot-model-provider"
import { registerAksCopilotMcp } from "../chat/aks-copilot-mcp"
import { VscodeToolsMcpService } from "../services/vscode-tools-mcp/service"
import { registerAksCopilotEmbeddings, configureEngineIndexing } from "../chat/aks-copilot-embeddings"
import { aks_copilot_manage_models } from "../chat/aks-copilot-manage-models"
import { aks_copilot_login_provider, aks_copilot_manage_credentials } from "../chat/aks-copilot-provider-login"
import { aks_copilot_inspect_agent_modes } from "../chat/aks-copilot-agent-modes-debug"
import {
  integratedBrowserUseSystemChrome,
  migrateIntegratedBrowserUseSystemChrome,
} from "../services/browser-automation/chrome-setting"
import { AutocompleteServiceManager } from "../services/autocomplete/AutocompleteServiceManager"
import { TelemetryProxy } from "../services/telemetry"
import { createNotebookBridge } from "../services/notebook"
import { markWorkspace } from "../util/spotlight"

export async function bootstrapServices(context: vscode.ExtensionContext) {
  const telemetry = TelemetryProxy.getInstance()

  await migrateIntegratedBrowserUseSystemChrome().catch((error: unknown) =>
    console.warn("[aks-copilot New] Integrated Browser Chrome preference migration failed:", error),
  )

  const browserBroker = new BrowserBroker({
    log: (...args) => console.warn("[aks-copilot New] BrowserBroker:", ...args),
    enabled: () => vscode.workspace.getConfiguration("aks-copilot.new.experimental").get("browserAutomation", false),
    trusted: () => vscode.workspace.isTrusted,
    useSystemChrome: () => integratedBrowserUseSystemChrome(),
  })

  // Create shared connection service (one server for all webviews)
  const connectionService = new aks_copilot_connection_service(
    context,
    () => browserBroker.env(),
    (dir): Promise<void> =>
      Promise.all([
        browserAutomationService.ready(dir),
        browserSearchService.ready(dir),
        cuaDriverService.ready(dir),
      ]).then(() => undefined),
  )

  // Manages the built-in Patchright MCP server for ordinary sessions. This is
  // independent from the Agent Manager browser broker above.
  const browserAutomationService = new BrowserAutomationService(connectionService, context)
  void browserAutomationService.syncWithSettings()

  // Browser search drives the user's own Vivaldi, so make sure the mode setting
  // reflects that. Without this, an enabled search could coexist with a stale
  // "builtin" mode and leave the settings UI inconsistent. The nodriver and CUA
  // search backends launch their own browser and need no bridge mode.
  const searchEnabled = vscode.workspace.getConfiguration("aks-copilot.new").get<boolean>("searchViaBrowser", false)
  const searchBackend = vscode.workspace.getConfiguration("aks-copilot.new").get<string>("searchBackend", "browser")
  const browserMode = vscode.workspace.getConfiguration("aks-copilot.new.browserAutomation")
  if (searchEnabled && searchBackend === "browser" && browserMode.get<"builtin" | "external">("mode", "builtin") !== "external") {
    void browserMode.update("mode", "external", vscode.ConfigurationTarget.Global)
  }

  // Manages the browser-backed websearch MCP server and the inbuilt-search
  // config overlay. Independent from browser automation enablement.
  const browserSearchService = new BrowserSearchService(connectionService, context)
  void browserSearchService.syncWithSettings()

  // CUA owns a single MCP server (`aks-copilot-cua`) whenever either browser backend
  // selects it. It is preferred for both automation and search because its
  // background delivery does not move the user's pointer or steal focus.
  const cuaDriverService = new CuaDriverService(connectionService, context)
  void cuaDriverService.syncWithSettings()

  // Native chat participant: the workbench draws the chat UI and aks-copilot
  // streams content from the agent engine. This is the default agent and
  // replaces the extension's own webview chat.
  const chatParticipant = register_aks_copilot_chat_participant(connectionService, context)
  context.subscriptions.push(chatParticipant)

  // Editor commands that open inline chat (explain / fix / improve / tests),
  // handed to VS Code's own inline chat the way github-copilot's
  // inlineChatCommands.ts does. Inline edits stay out of chat history.
  context.subscriptions.push(registerAksCopilotInlineChat())

  // Expose the engine's agents as native chat modes in the workbench picker.
  context.subscriptions.push(aks_copilot_register_mode_provider(context, connectionService))

  // Enumerate the engine's agents, skills and instructions in the native chat
  // customization management UI, replacing the marketplace webview's read-only
  // management half. Install/remove and the remote catalog stay in the webview.
  context.subscriptions.push(aks_copilot_register_customization_provider(context, connectionService))

  // Expose the engine's models to the native model picker.
  context.subscriptions.push(aks_copilot_register_model_provider(context, connectionService))

  // Surface the engine's MCP servers to VS Code's own MCP tooling.
  context.subscriptions.push(registerAksCopilotMcp(connectionService))

  // Give the engine VS Code's tools over an in-process MCP server.
  const vscodeToolsMcp = new VscodeToolsMcpService(connectionService)
  context.subscriptions.push(vscodeToolsMcp)
  void vscodeToolsMcp.start()

  // Vector embeddings: expose the proposed lm embeddings API and a semantic
  // search tool, backed by a configured embedding endpoint.
  context.subscriptions.push(registerAksCopilotEmbeddings())
  // Give the engine's own indexing (and so its agent) the same embeddings.
  void configureEngineIndexing(connectionService)
  context.subscriptions.push(
    vscode.commands.registerCommand("aks-copilot.new.manageModels", () =>
      aks_copilot_manage_models(context, connectionService),
    ),
  )
  context.subscriptions.push(
    vscode.commands.registerCommand("aks-copilot.new.loginProvider", () =>
      aks_copilot_login_provider(context, connectionService),
    ),
  )
  context.subscriptions.push(
    vscode.commands.registerCommand("aks-copilot.new.manageCredentials", () =>
      aks_copilot_manage_credentials(context, connectionService),
    ),
  )
  context.subscriptions.push(
    vscode.commands.registerCommand("aks-copilot.debug.agentModes", () => aks_copilot_inspect_agent_modes()),
  )
  context.subscriptions.push(
    vscode.commands.registerCommand("aks-copilot.debug.extensionState", () => ({
      participant: aks_copilot_participant_id,
      connection: connectionService.getConnectionState(),
      error: connectionService.getConnectionError()?.message,
    })),
  )
  const notebookBridge = createNotebookBridge(connectionService)

  // Daily trigger for the backend-owned session retention pass (Settings → Checkpoints)
  const cleanup = retention(connectionService, context)
  cleanup.start()
  context.subscriptions.push({ dispose: () => cleanup.dispose() })

  const unsubscribeStateChange = connectionService.onStateChange((state) => {
    if (state === "connected") {
      void browserAutomationService
        .reregisterIfEnabled()
        .catch((error) => console.warn("[aks-copilot New] Browser MCP re-registration failed:", error))
      void browserSearchService
        .reregisterIfEnabled()
        .catch((error) => console.warn("[aks-copilot New] Browser search MCP re-registration failed:", error))
      void cuaDriverService
        .reregisterIfEnabled()
        .catch((error) => console.warn("[aks-copilot New] CUA driver MCP re-registration failed:", error))
      const config = connectionService.getServerConfig()
      if (config) {
        telemetry.configure(config.baseUrl, config.password)
        // Sync the CLI's PostHog client with the current consent state. The
        // CLI reads KILO_TELEMETRY_LEVEL once at spawn, so without this call
        // a fresh CLI started while VS Code telemetry was off would stay
        // opted out for the rest of the session.
        telemetry.setEnabled(vscode.env.isTelemetryEnabled)
      }
      AutocompleteServiceManager.getInstance()?.load()
    }
  })

  // Propagate runtime telemetry consent changes to the CLI subprocess so its
  // PostHog client stays in sync with the user's VS Code telemetry setting.
  context.subscriptions.push(
    vscode.env.onDidChangeTelemetryEnabled((enabled) => {
      telemetry.setEnabled(enabled)
    }),
  )

  for (const folder of vscode.workspace.workspaceFolders ?? []) {
    void markWorkspace(folder.uri.fsPath, (msg) => console.warn(`[aks-copilot New] ${msg}`))
  }

  return {
    browserBroker,
    connectionService,
    browserAutomationService,
    browserSearchService,
    cuaDriverService,
    notebookBridge,
    unsubscribeStateChange,
  }
}
