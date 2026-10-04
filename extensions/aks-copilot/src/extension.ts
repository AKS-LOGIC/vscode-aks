import * as vscode from "vscode"
import { basename } from "node:path"
import { aks_copilot_provider } from "./aks-copilot-provider"
import { AgentManagerProvider } from "./agent-manager/AgentManagerProvider"
import { DiffViewerProvider } from "./diff/DiffViewerProvider"
import { DocumentViewerProvider } from "./DocumentViewerProvider"
import { DiffSourceCatalog } from "./diff/sources/catalog"
import { DiffVirtualProvider } from "./DiffVirtualProvider"
import { SettingsEditorProvider } from "./SettingsEditorProvider"
import { MarketplacePanelProvider } from "./MarketplacePanelProvider"
import { MarketplaceNotifier } from "./services/marketplace/notifier"
import { SubAgentViewerProvider } from "./SubAgentViewerProvider"
import { registerAutocompleteProvider } from "./services/autocomplete"
import { ensureBackendForAutocomplete } from "./services/autocomplete/ensure-backend"
import { AttentionService, showOSNotification } from "./services/attention"
import { CaffeinationService } from "./services/caffeination"
import { registerCommitMessageService } from "./services/commit-message"
import { registerCodeActions, registerTerminalActions, aks_copilot_action_provider } from "./services/code-actions"
import { registerToggleAutoApprove } from "./commands/toggle-auto-approve"
import { registerHeapSnapshot } from "./commands/heap-snapshot"
import { TelemetryProxy } from "./services/telemetry"
import { isCursorHost } from "./utils"
import { bootstrapServices } from "./extension/services"
import { setupAgentManager } from "./extension/agent-manager"
import { registerSerializers } from "./extension/serializers"
import { registerCommands } from "./extension/commands"
import { registerAksCopilotSessions } from "./chat/aks-copilot-sessions"
import { registerAksCopilotUsageStatus } from "./chat/aks-copilot-usage-status"
import { registerAksCopilotLegacyMigration } from "./chat/aks-copilot-legacy-migration"
import { registerAksCopilotDefaultModelPicker, registerAksCopilotModelPicker } from "./chat/aks-copilot-model-picker"
import { english as usageLabels } from "@aks-copilot/gateway/provider-usage"

let agentManager: AgentManagerProvider | undefined
let caffeination: CaffeinationService | undefined
let shuttingDown = false

const RESTORE_KEY = "kilo.workbench.restore"

type RestoreState = {
  agentManager?: boolean
}

// Activated via "onStartupFinished" and "onUri" (package.json) so that commands, code actions,
// keybindings, autocomplete, commit-message generation, and URI deep links all work immediately —
// without requiring the user to open a aks_copilot sidebar or panel first. The CLI backend is NOT spawned here;
// it starts lazily when a webview connects or when ensureBackendForAutocomplete() triggers it.
export async function activate(context: vscode.ExtensionContext) {
  console.log("aks-copilot extension is now active")
  shuttingDown = false

  // Drives the "!aks-copilot.new.isCursor" guards on the native view/title and
  // editor/title menu contributions — see isCursorHost() for why.
  void vscode.commands.executeCommand("setContext", "aks-copilot.new.isCursor", isCursorHost())

  const services = await bootstrapServices(context)
  const {
    browserBroker,
    connectionService,
    browserAutomationService,
    browserSearchService,
    cuaDriverService,
    notebookBridge,
    remoteService,
    unsubscribeStateChange,
  } = services

  let restore = context.workspaceState.get<RestoreState>(RESTORE_KEY) ?? {}
  const remember = (patch: RestoreState) => {
    const next = { ...restore, ...patch }
    if (shuttingDown && patch.agentManager === false) next.agentManager = restore.agentManager
    restore = next
    void context.workspaceState.update(RESTORE_KEY, restore)
  }

  // Track all open tab panel providers so toolbar button commands can target them.
  // NOTE: The editor/title toolbar for tab panels intentionally omits Agent Manager
  // and Marketplace buttons (unlike the sidebar). Too many icons causes VS Code to
  // collapse them into a "..." overflow menu, hiding important buttons like Settings.
  // Create the provider with shared service. It is retained for the standalone
  // panels (settings, sub-agent) and review-comment plumbing; the sidebar
  // webview chat is retired.
  const provider = new aks_copilot_provider(context.extensionUri, connectionService, context, {
    focusContext: "aks-copilot.new.sidebarFocused",
  })
  provider.setRemoteService(remoteService)

  const deliver = (comments: unknown[], autoSend: boolean, sessionID?: string): void => {
    void provider.appendReviewComments(comments, autoSend, sessionID)
  }
  provider.setReviewCommentsHandler(deliver)

  // The sidebar webview chat is retired: chat runs in the workbench's native
  // chat UI, and aks-copilot is the default participant. The provider instance
  // is kept for the Agent Manager and editor panels, which remain webviews.
  void aks_copilot_provider.viewType

  // Create Agent Manager provider for editor panel
  const { awake, toggle, agentManagerHost, agentManagerProvider } = await setupAgentManager({
    context,
    connectionService,
    remoteService,
    browserBroker,
    provider,
    remember,
  })
  agentManager = agentManagerProvider
  caffeination = awake

  // Native chat session list, replacing the webview `history` surface. Sessions
  // come from the same per-directory source the agent manager uses, so the two
  // views cannot drift. See src/chat/aks-copilot-sessions.ts.
  const sessionDirectories = (): string[] => {
    const roots = (vscode.workspace.workspaceFolders ?? []).map((folder) => folder.uri.fsPath)
    return roots.length > 0 ? roots : [process.cwd()]
  }
  context.subscriptions.push(
    registerAksCopilotSessions(
      {
        directories: sessionDirectories,
        listSessions: (dir) => agentManagerHost.listSessions(dir),
      },
      async (sessionId) => {
        // Reuse the existing deep-link path so a native list selection and a
        // vscode:// link restore a session identically.
        await vscode.commands.executeCommand(`${aks_copilot_provider.viewType}.focus`)
        provider.openCloudSession(sessionId)
      },
    ),
  )

  // Native quick pick for enabling individual models (they default to off).
  context.subscriptions.push(registerAksCopilotModelPicker(context, connectionService))
  context.subscriptions.push(registerAksCopilotLegacyMigration(context, connectionService))
  context.subscriptions.push(registerAksCopilotDefaultModelPicker(context, connectionService))

  // Native plan/quota status, replacing the usage half of the webview profile
  // panel. Reads the same engine endpoint as the webview path so both agree.
  context.subscriptions.push(
    registerAksCopilotUsageStatus(
      {
        directory: () => provider.currentProjectDirectory(),
        fetch: async (directory) => {
          const client = await connectionService.getClientAsync(directory)
          const result = await client.kilocode.providerUsage.get({ directory })
          return result?.data
        },
      },
      usageLabels,
    ),
  )

  // Register toggle auto-approve shortcut (Ctrl+Alt+A / Cmd+Alt+A)
  const defaultDir = () => vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? process.cwd()
  const autoApprove = registerToggleAutoApprove(
    context,
    connectionService,
    (sessionId) => {
      if (sessionId) {
        const dir =
          provider.getSessionDirectories().get(sessionId) ?? agentManagerProvider.getSessionDirectories().get(sessionId)
        if (dir) return dir
      }
      return defaultDir()
    },
    () => {
      const dirs = new Set([defaultDir()])
      for (const dir of provider.getSessionDirectories().values()) dirs.add(dir)
      for (const dir of agentManagerProvider.getSessionDirectories().values()) dirs.add(dir)
      return [...dirs]
    },
  )
  const attention = new AttentionService(connectionService, {
    approve: (event, directory) => autoApprove.approve(event, directory),
    details: async (sessionID, directory) => {
      provider.rememberSession(sessionID, directory)
      const session = await provider.getSessionInfo(sessionID)
      const dir = directory ?? session?.directory
      const workspace = dir
        ? (vscode.workspace.getWorkspaceFolder(vscode.Uri.file(dir))?.name ?? basename(dir))
        : (vscode.workspace.name ?? "Workspace")
      return { workspace, session: session?.title ?? session?.slug ?? sessionID }
    },
    focused: () => vscode.window.state.focused,
    // Every surface already reports the session it displays, gated on its own
    // visibility, so this covers the sidebar, aks_copilot editor tabs, and Agent
    // Manager without each one needing its own accessor.
    visible: (sessionID) => connectionService.isVisible(sessionID),
    os: showOSNotification,
    show: async (sessionID, directory) => {
      if (await agentManagerProvider.revealSession(sessionID)) return
      await vscode.commands.executeCommand("workbench.action.openChat")
      await provider.openSession(sessionID, directory)
    },
  })

  // Prewarm only after all global event consumers are ready.
  ensureBackendForAutocomplete(connectionService)

  provider.setAutoApproveController(autoApprove)
  agentManagerHost.setAutoApproveController(autoApprove)

  const diffSourceCatalog = new DiffSourceCatalog(connectionService)
  context.subscriptions.push(diffSourceCatalog)
  const diffViewerProvider = new DiffViewerProvider(context.extensionUri, connectionService, diffSourceCatalog, {
    sessionIdProvider: () => provider.getCurrentSessionId(),
    sessionDirectoryProvider: (sessionId) => provider.getSessionGitDirectory(sessionId),
  })
  diffViewerProvider.setCommentHandler((comments, autoSend) => {
    void provider.appendReviewComments(comments, autoSend)
  })
  provider.setDiffViewerProvider(diffViewerProvider)
  context.subscriptions.push(diffViewerProvider)

  const documentViewerProvider = new DocumentViewerProvider(context.extensionUri, connectionService, {
    onComments: (comments, autoSend) => void provider.appendReviewComments(comments, autoSend),
  })
  provider.setDocumentViewerProvider(documentViewerProvider)
  context.subscriptions.push(documentViewerProvider)

  // Create diff virtual provider (lightweight single-file diff for permission approval)
  const diffVirtualProvider = new DiffVirtualProvider(context.extensionUri)
  provider.setDiffVirtualProvider(diffVirtualProvider)
  agentManagerHost.setDiffVirtualProvider(diffVirtualProvider)
  context.subscriptions.push(diffVirtualProvider)

  // Create standalone editor providers (open in editor area, not sidebar)
  const settingsEditorProvider = new SettingsEditorProvider(context.extensionUri, connectionService, context, {
    ...agentManagerProvider.settings,
  })
  settingsEditorProvider.setRemoteService(remoteService)
  const marketplacePanelProvider = new MarketplacePanelProvider(context.extensionUri, connectionService, context)
  context.subscriptions.push(settingsEditorProvider, marketplacePanelProvider)

  // Surface a discardable notification when a marketplace item matches the workspace.
  const marketplaceNotifier = new MarketplaceNotifier(connectionService, context, (item) =>
    marketplacePanelProvider.openInstall(item),
  )
  context.subscriptions.push(marketplaceNotifier)
  marketplaceNotifier.start()

  // Create sub-agent viewer provider (read-only editor panel for sub-agent sessions)
  const subAgentViewerProvider = new SubAgentViewerProvider(context.extensionUri, connectionService, context)
  context.subscriptions.push(subAgentViewerProvider)

  registerSerializers({
    context,
    isAgentManagerRestoreDisabled: () => restore.agentManager === false,
    agentManagerHost,
    agentManagerProvider,
    settingsEditorProvider,
    marketplacePanelProvider,
    diffViewerProvider,
  })

  registerCommands({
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
  })

  // Register URI handler for extension deep links (vscode://aks-copilot.aks-copilot/aks-copilot/...)
  context.subscriptions.push(
    vscode.window.registerUriHandler({
      async handleUri(uri: vscode.Uri) {
        const sessionMatch = uri.path.match(/^\/aks-copilot\/s\/([a-zA-Z0-9_-]+)$/)
        const sessionId = sessionMatch?.[1]
        if (sessionId) {
          console.log("[aks-copilot New] URI handler: opening cloud session:", sessionId)
          await vscode.commands.executeCommand(`${aks_copilot_provider.viewType}.focus`)
          provider.openCloudSession(sessionId)
          return
        }

        if (uri.path !== "/aks-copilot/switch" && uri.path !== "/aks-copilot/model") return
        const params = new URLSearchParams(uri.query)
        const modelID = params.get("model") || undefined
        const agent = params.get("agent") || undefined
        if (!modelID && !agent) return
        console.log("[aks-copilot New] URI handler: applying linked aks_copilot selection:", { modelID, agent })
        await vscode.commands.executeCommand(`${aks_copilot_provider.viewType}.focus`)
        provider.selectKiloModel(modelID, agent)
      },
    }),
  )

  // Register autocomplete provider
  void registerAutocompleteProvider(context, connectionService)

  // Register commit message generation
  registerCommitMessageService(context, connectionService)

  registerHeapSnapshot(context, connectionService)

  context.subscriptions.push(
    vscode.commands.registerCommand("aks-copilot.new.reload", () => {
      provider.reload().catch((e) => console.error("[aks-copilot New] reload command failed:", e))
    }),
  )

  // Register code actions (editor context menus, terminal context menus, keyboard shortcuts)
  registerCodeActions(context, provider, agentManagerProvider)
  registerTerminalActions(context, provider, agentManagerProvider)

  // Register CodeActionProvider (lightbulb quick fixes)
  context.subscriptions.push(
    vscode.languages.registerCodeActionsProvider(
      { scheme: "file" },
      new aks_copilot_action_provider(),
      aks_copilot_action_provider.metadata,
    ),
  )

  // Dispose services when extension deactivates (kills the server)
  context.subscriptions.push({
    dispose: () => {
      shuttingDown = true
      void caffeination?.dispose().catch((error: unknown) => {
        console.warn("[aks-copilot New] Keep-awake cleanup failed:", error)
      })
      unsubscribeStateChange()
      attention.dispose()
      browserBroker.dispose()
      browserAutomationService.dispose()
      browserSearchService.dispose()
      cuaDriverService.dispose()
      provider.dispose()
      notebookBridge.dispose()
      connectionService.dispose()
    },
  })
}

export async function deactivate() {
  shuttingDown = true
  const results = await Promise.allSettled([caffeination?.dispose(), agentManager?.shutdown()])
  for (const result of results) {
    if (result.status === "rejected") console.warn("[aks-copilot New] Extension shutdown failed:", result.reason)
  }
  TelemetryProxy.getInstance().shutdown()
}
