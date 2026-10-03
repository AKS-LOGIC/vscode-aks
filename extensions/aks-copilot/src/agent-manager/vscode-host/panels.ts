import * as vscode from "vscode"
import type { PanelContext, SessionProvider } from "../host"
import { aks_copilot_provider } from "../../aks-copilot-provider"
import { PLATFORM, SNAPSHOT_INITIALIZATION } from "../constants"
import { buildWebviewHtml } from "../../utils"
import { VscodeHostBase } from "./base"

const INTRO_KEY = "kilo.agentManager.introDismissed"

/** Webview panel creation and wiring for the VS Code host adapter. */
export abstract class VscodeHostPanels extends VscodeHostBase {
  openPanel(opts: {
    onBeforeMessage: (msg: Record<string, unknown>) => Promise<Record<string, unknown> | null>
    worktreeDirectories?: () => string[]
  }): PanelContext {
    const panel = vscode.window.createWebviewPanel(
      "aks-copilot.new.AgentManagerPanel",
      "Agent Manager",
      vscode.ViewColumn.One,
      {
        enableScripts: true,
        enableForms: true,
        retainContextWhenHidden: true,
        localResourceRoots: [this.extensionUri],
      },
    )
    return this.wirePanel(panel, opts)
  }

  /** Wrap an existing vscode.WebviewPanel (e.g. deserialized on restart). */
  wrapExistingPanel(
    panel: vscode.WebviewPanel,
    opts: {
      onBeforeMessage: (msg: Record<string, unknown>) => Promise<Record<string, unknown> | null>
      worktreeDirectories?: () => string[]
      workspaceRoot?: () => string | undefined
      projectId?: () => string | undefined
    },
  ): PanelContext {
    return this.wirePanel(panel, opts)
  }

  private wirePanel(
    panel: vscode.WebviewPanel,
    opts: {
      onBeforeMessage: (msg: Record<string, unknown>) => Promise<Record<string, unknown> | null>
      worktreeDirectories?: () => string[]
      workspaceRoot?: () => string | undefined
      projectId?: () => string | undefined
    },
  ): PanelContext {
    panel.webview.options = {
      enableScripts: true,
      enableForms: true,
      localResourceRoots: [this.extensionUri],
    }

    panel.iconPath = {
      light: vscode.Uri.joinPath(this.extensionUri, "assets", "icons", "aks-light.svg"),
      dark: vscode.Uri.joinPath(this.extensionUri, "assets", "icons", "aks-dark.svg"),
    }

    const port = this.connectionService.getServerInfo()?.port
    panel.webview.html = buildWebviewHtml(panel.webview, {
      scriptUri: panel.webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, "dist", "agent-manager.js")),
      styleUri: panel.webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, "dist", "agent-manager.css")),
      iconsBaseUri: panel.webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, "assets", "icons")),
      workerUri: panel.webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, "dist", "shiki-worker.js")),
      title: "Agent Manager",
      port,
      browserAutomation: this.browserAutomation(),
      introDismissed: this.context.globalState.get<boolean>(INTRO_KEY) === true,
      frameSrc: ["localhost", "127.0.0.1"].map((host) => `http://${host}:*`).join(" "),
    })

    const provider = new aks_copilot_provider(this.extensionUri, this.connectionService, this.context, {
      tabTitle: (title) => {
        panel.title = title
      },
      tabLabel: "Agent Manager",
      platform: PLATFORM,
      snapshotInitialization: SNAPSHOT_INITIALIZATION,
      slimEditMetadata: true,
      worktreeDirectories: () => opts.worktreeDirectories?.() ?? [],
      rootDirectory: opts.workspaceRoot,
      disableViewedRegistration: true,
      disableStatsPolling: true,
      focusTargetContext: {
        prompt: "aks-copilot.new.agentManagerPromptFocused",
        mainTerminal: "aks-copilot.new.agentManagerMainTerminalFocused",
        sideTerminal: "aks-copilot.new.agentManagerSideTerminalFocused",
      },
      routeService: this.routes,
      projectQualifier: () => {
        const projectId = opts.projectId?.()
        return projectId ? { projectId } : undefined
      },
    })
    if (this.diffVirtual) {
      provider.setDiffVirtualProvider(this.diffVirtual)
    }
    provider.setRemoteService(this.remoteService)
    const snapshot = () => {
      if (this.caffeination) {
        void panel.webview.postMessage({ type: "agentManager.caffeination", ...this.caffeination.getState() })
      }
    }
    const unsubscribe = this.caffeination?.onChange(snapshot)
    panel.onDidDispose(() => unsubscribe?.())
    provider.attachToWebview(panel.webview, {
      onBeforeMessage: async (msg) => {
        if (msg.type === "agentManager.setCaffeination") {
          if (typeof msg.enabled === "boolean") await this.caffeination?.setEnabled(msg.enabled)
          return null
        }
        if (msg.type === "agentManager.requestCaffeination") {
          snapshot()
          return null
        }
        if (msg.type !== "agentManager.setIntroDismissed") return opts.onBeforeMessage(msg)
        if (typeof msg.dismissed === "boolean") await this.context.globalState.update(INTRO_KEY, msg.dismissed)
        return null
      },
    })
    provider.setStreamVisibility(panel.active && panel.visible)
    const streams = panel.onDidChangeViewState((event) =>
      provider.setStreamVisibility(event.webviewPanel.active && event.webviewPanel.visible),
    )
    if (this.autoApprove) provider.setAutoApproveController(this.autoApprove)

    const sessions: SessionProvider = {
      setSessionDirectory: (id, dir) => provider.setSessionDirectory(id, dir),
      clearSessionDirectory: (id) => provider.clearSessionDirectory(id),
      getSessionDirectories: () => provider.getSessionDirectories(),
      getSessionInfo: (id) => provider.getSessionInfo(id),
      listSessions: (dir) => this.listProjectSessions(dir),
      trackSession: (id) => provider.trackSession(id),
      refreshSessions: () => provider.refreshSessions(),
      registerSession: (s) => provider.registerSession(s),
      recoverPendingPrompts: () => provider.recoverPendingPrompts(),
      onFollowupAdopted: (cb) => provider.onFollowupAdopted(cb),
      acknowledgeDraft: (draftID, sessionID) => provider.acknowledgeDraft(draftID, sessionID),
      abortSessions: (ids) => provider.abortSessions(ids),
      showMemory: (id) => provider.showMemory(id),
      toggleMemory: (id) => provider.toggleMemory(id),
      registerProjectRoute: (ref, root, generation) => provider.registerProjectRoute(ref, root, generation),
      unregisterProjectRoute: (projectId) => provider.unregisterProjectRoute(projectId),
      registerWorktreeRoute: (ref, directory, generation) => provider.registerWorktreeRoute(ref, directory, generation),
      registerSessionRoute: (ref, directory, generation) => provider.registerSessionRoute(ref, directory, generation),
      unregisterSessionRoute: (ref) => provider.unregisterSessionRoute(ref),
      isSessionRouteAmbiguous: (sessionId) => provider.isSessionRouteAmbiguous(sessionId),
      routeSessionDirectoryFor: (ref) => provider.routeSessionDirectoryFor(ref),
      refreshGitStatus: () => void provider.refreshGitStatus(),
      dispose: () => provider.dispose(),
    }

    return {
      get active() {
        return panel.active
      },
      get visible() {
        return panel.visible
      },
      postMessage(msg) {
        void panel.webview.postMessage(msg)
      },
      waitForReady() {
        return provider.waitForReady()
      },
      waitForActive() {
        if (panel.active) return Promise.resolve()
        return new Promise((resolve) => {
          const sub = panel.onDidChangeViewState((e) => {
            if (!e.webviewPanel.active) return
            sub.dispose()
            resolve()
          })
        })
      },
      reveal(preserveFocus) {
        panel.reveal(vscode.ViewColumn.One, preserveFocus ?? false)
      },
      sessions,
      onDidChangeVisibility(cb) {
        return panel.onDidChangeViewState((e) => cb(e.webviewPanel.visible))
      },
      onDidDispose(cb) {
        return panel.onDidDispose(cb)
      },
      dispose() {
        streams.dispose()
        provider.dispose()
        panel.dispose()
      },
    }
  }
}
