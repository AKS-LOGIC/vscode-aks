/**
 * Agent Manager + Keep Awake (caffeination) bootstrap, extracted from extension.activate.
 */
import * as vscode from "vscode"
import { AgentManagerProvider } from "../agent-manager/AgentManagerProvider"
import { VscodeHost } from "../agent-manager/vscode-host"
import type { aks_copilot_connection_service } from "../services/cli-backend"
import type { BrowserBroker } from "../services/browser-automation"
import type { RemoteStatusService } from "../services/RemoteStatusService"
import type { aks_copilot_provider } from "../aks-copilot-provider"
import { CaffeinationService } from "../services/caffeination"
import { confirmCaffeination } from "../services/caffeination/confirm"
import { createCaffeinationDriver } from "../services/caffeination/inhibitor"
import { createGitExecutable } from "../util/git-executable"

export async function setupAgentManager(deps: {
  context: vscode.ExtensionContext
  connectionService: aks_copilot_connection_service
  remoteService: RemoteStatusService
  browserBroker: BrowserBroker
  provider: aks_copilot_provider
  remember: (patch: { agentManager?: boolean }) => void
}): Promise<{
  awake: CaffeinationService
  toggle: (enabled: boolean) => Promise<void>
  agentManagerHost: VscodeHost
  agentManagerProvider: AgentManagerProvider
}> {
  const { context, connectionService, remoteService, browserBroker, provider, remember } = deps

  const reason = vscode.env.remoteName ? "Keep Awake is only available in a local VS Code window." : undefined
  const awake = new CaffeinationService(connectionService, createCaffeinationDriver({ reason }))
  let previous = awake.getState()
  const unsubscribeCaffeination = awake.onChange((state) => {
    const prior = previous
    previous = state
    if (state.error && state.error !== prior.error) {
      void vscode.window.showErrorMessage(`Keep Awake stopped: ${state.error}`)
      return
    }
    if (state.enabled === prior.enabled) return
    void vscode.window.showInformationMessage(
      state.enabled ? "Keep Awake enabled. aks_copilot will prevent system sleep while agents work." : "Keep Awake disabled.",
    )
  })
  context.subscriptions.push({ dispose: unsubscribeCaffeination })
  const toggle = confirmCaffeination(awake, async () => {
    if (!vscode.workspace.isTrusted) {
      await vscode.window.showWarningMessage("Trust this workspace before enabling Keep Awake.")
      return false
    }
    if (context.globalState.get<boolean>("caffeination.confirmed") === true) return true
    const detail = [
      "Keep Awake prevents system sleep while aks_copilot sessions are in progress, including some waits for approval. It does not keep the display on or disable screen locking. It turns off when this VS Code window reloads.",
      "Agents may continue to access files, network services, and available credentials while the computer is locked. Enable only if your organization's device policy permits it.",
      ...(process.platform === "linux"
        ? ["On Linux, this can also block manual suspend. Turn Keep Awake off before suspending."]
        : []),
    ].join("\n\n")
    const answer = await vscode.window.showWarningMessage(
      "Keep this computer awake while aks_copilot agents work?",
      { modal: true, detail },
      "Enable Keep Awake",
    )
    if (answer !== "Enable Keep Awake") return false
    await context.globalState.update("caffeination.confirmed", true).then(undefined, (error: unknown) => {
      console.warn("[aks-copilot New] Could not save Keep Awake confirmation:", error)
    })
    return true
  })
  const controls = {
    getState: () => awake.getState(),
    onChange: awake.onChange.bind(awake),
    setEnabled: toggle,
  }
  const git = createGitExecutable({
    preferred: async () => {
      const extension = vscode.extensions.getExtension("vscode.git")
      if (!extension) return undefined
      if (!extension.isActive) await extension.activate()
      return extension.exports?.getAPI(1).git.path
    },
    log: (message) => console.warn(`[aks-copilot New] ${message}`),
  })
  const binary = process.platform === "win32" ? await git() : git
  const agentManagerHost = new VscodeHost(context.extensionUri, connectionService, context, remoteService, controls)
  const agentManagerProvider = new AgentManagerProvider(agentManagerHost, connectionService, binary, browserBroker)
  agentManagerProvider.onPanelVisibilityChange((visible) => remember({ agentManager: visible }))
  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration("aks-copilot.new.experimental.browserAutomation")) {
        agentManagerProvider.refreshBrowserAutomation()
      }
    }),
  )
  context.subscriptions.push(agentManagerProvider)

  // Wire "Continue in Worktree" from sidebar → Agent Manager
  provider.setContinueInWorktreeHandler((sessionId, progress) =>
    agentManagerProvider.continueFromSidebar(sessionId, progress),
  )
  provider.setCreateWorktreeHandler((baseBranch, branchName) =>
    agentManagerProvider.createFromSidebar(baseBranch, branchName),
  )

  return { awake, toggle, agentManagerHost, agentManagerProvider }
}
