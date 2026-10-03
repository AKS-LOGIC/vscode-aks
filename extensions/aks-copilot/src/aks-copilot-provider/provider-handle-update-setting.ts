import { aks_copilot_provider_dispatch_config_message } from "./provider-dispatch-config-message"
import * as vscode from "vscode"
import { type aks_copilot_connection_service } from "../services/cli-backend"
import { runWithMessageConfirmation, buildSettingPath } from "../aks-copilot-provider-utils"
import { dismissNotification } from "./notifications"
import { buildAutocompleteSettingsMessage, validAutocompleteSetting } from "../services/autocomplete/settings"
import * as ModelState from "./model-state"
import { isWorkStyleSetting } from "./work-style"
import { type CloudSessionContext } from "./handlers/cloud-session"
import { validateFavorites } from "../provider-actions"
import { validIndexingSetting } from "./indexing-settings"
import { validChatSetting } from "./chat-settings"
import { buildThroughputSettingMessage } from "./throughput-settings"
import { buildAutoApprovalReasonSettingMessage } from "./auto-approval-reason-settings"
import { buildPushFixesSettingMessage } from "./push-fixes-settings"
import { BROWSER_SEARCH_RESTART_KEYS } from "./provider-types"

export class aks_copilot_provider_handle_update_setting extends aks_copilot_provider_dispatch_config_message {
  protected async handleUpdateSetting(key: string, value: unknown): Promise<void> {
    if (key === "maxCost") {
      const normalized = this.setMaxCost(value)
      await vscode.workspace
        .getConfiguration("aks-copilot.new")
        .update("maxCost", normalized, vscode.ConfigurationTarget.Global)
      for (const sid of this.trackedSessionIds) {
        const oldLimit = this.activeAlerts.get(sid)
        if (oldLimit !== undefined) {
          this.activeAlerts.delete(sid)
          this.postMessage({ type: "sessionCostAlertResolved", sessionID: sid, limit: oldLimit })
        }
        this.costs.rearm(sid)
        this.requestCostAlert(sid, this.costs.sessionCost(sid))
      }
      return
    }
    const { section, leaf } = buildSettingPath(key)
    if (section === "autocomplete" && !validAutocompleteSetting(leaf, value)) return
    if (section === "indexing" && !validIndexingSetting(leaf, value)) return
    if (section === "chat" && !validChatSetting(leaf, value)) return
    const config = vscode.workspace.getConfiguration(`aks-copilot.new${section ? `.${section}` : ""}`)
    // Normalize a webview-side clear to `undefined` so VS Code removes the
    // key from settings.json rather than persisting a literal `null`. This
    // lets the runtime fall back to the resolved default.
    const next = value === null ? undefined : value
    await config.update(leaf, next, vscode.ConfigurationTarget.Global)
    // Enabling browser search requires the external browser. Keep the mode in
    // sync so the built-in browser automation, the settings UI, and search all
    // agree, even if the mode select was never persisted.
    if (key === "searchViaBrowser" && value === true) {
      const browser = vscode.workspace.getConfiguration("aks-copilot.new.browserAutomation")
      if (browser.get<"builtin" | "external">("mode", "builtin") !== "external") {
        await browser.update("mode", "external", vscode.ConfigurationTarget.Global)
      }
    }
    if (isWorkStyleSetting(key)) this.sendWorkStyle()
    if (BROWSER_SEARCH_RESTART_KEYS.has(key)) void this.promptSearchRestart()
  }

  /**
   * The browser search MCP server and the inbuilt-search overlay are read when
   * the backend starts, so a settings change needs a restart to take effect.
   * There is no dedicated backend restart API; a window reload is the available
   * mechanism and the prompt states exactly that.
   */

  protected sendClaudeCompatSetting(): void {
    const enabled = vscode.workspace.getConfiguration("aks-copilot.new").get<boolean>("claudeCodeCompat", false)
    this.postMessage({
      type: "claudeCompatSettingLoaded",
      enabled: enabled ?? false,
    })
  }

  /** Re-fetch all server-side state after an auth change. */

  protected get cloudSessionCtx(): CloudSessionContext {
    const self = this
    return {
      client: this.client,
      get currentSession() {
        return self.currentSession
      },
      set currentSession(session) {
        self.stopCurrentSessionProcesses(session?.id)
        self.setCurrentSession(session)
        if (session) self.contextSessionID = session.id
      },
      trackedSessionIds: this.trackedSessionIds,
      connectionService: this.connectionService,
      postMessage: (msg) => this.postMessage(msg),
      notify: (message) => void vscode.window.showInformationMessage(message),
      getWorkspaceDirectory: (sid) => this.getWorkspaceDirectory(sid),
      gatherEditorContext: () => this.gatherEditorContext(),
      runWithMessageConfirmation: (id, label, run) => runWithMessageConfirmation(this.confirmations, id, label, run),
    }
  }

  // Auth handlers extracted to aks-copilot-provider/handlers/auth.ts


  protected async getGitRemoteUrl(): Promise<string | undefined> {
    try {
      const extension = vscode.extensions.getExtension("vscode.git")
      if (!extension) return undefined
      const api = extension.isActive ? extension.exports?.getAPI(1) : (await extension.activate())?.getAPI(1)
      if (!api) return undefined
      const repo = api.repositories?.[0]
      if (!repo) return undefined
      const remote = repo.state?.remotes?.find((r: { name: string }) => r.name === "origin")
      return remote?.fetchUrl ?? remote?.pushUrl
    } catch (error) {
      console.warn("[aks-copilot New] aks_copilot_provider: Failed to get git remote URL:", error)
      return undefined
    }
  }

  /**
   * Gather VS Code editor context to send alongside messages to the CLI backend.
   */
  /**
   * Return the set of relative paths for all open text-editor tabs within the
   * given directory, filtered through .aks-copilotignore.
   */

  protected async handleDismissNotification(notificationId: string): Promise<void> {
    await dismissNotification(this.notificationsContext(), notificationId)
  }

  /** Read attention settings from VS Code config and push to webview. */

  protected async handleResetAllSettings(): Promise<void> {
    const confirmed = await vscode.window.showWarningMessage(
      "Reset all aks-copilot extension settings to defaults?",
      { modal: true },
      "Reset",
    )
    if (confirmed !== "Reset") return

    const prefix = "aks-copilot.new."
    const ext = vscode.extensions.getExtension("aks-copilot.aks-copilot")
    const properties = ext?.packageJSON?.contributes?.configuration?.properties as Record<string, unknown> | undefined
    if (!properties) return

    for (const key of Object.keys(properties)) {
      if (!key.startsWith(prefix)) continue
      const parts = key.split(".")
      const section = parts.slice(0, -1).join(".")
      const leaf = parts[parts.length - 1]!
      const config = vscode.workspace.getConfiguration(section)
      await config.update(leaf, undefined, vscode.ConfigurationTarget.Global)
    }

    // Clear globalState items that are not part of the configuration
    await this.extensionContext?.globalState.update("variantSelections", undefined)
    await this.extensionContext?.globalState.update("recentModels", undefined)
    await this.extensionContext?.globalState.update("modelUsage", undefined)
    await this.extensionContext?.globalState.update("kilo.dismissedNotificationIds", undefined)
    await this.extensionContext?.globalState.update("kilo.agentMigrationBannerDismissed", undefined)
    await this.extensionContext?.globalState.update("kilo.marketplace.dismissedSuggestions", undefined)

    // Re-send all settings to the webview so the UI reflects the reset
    this.postMessage(buildAutocompleteSettingsMessage())
    await this.sendIndexingSettings()
    this.sendBrowserSettings()
    this.sendNotificationSettings()
    this.sendTimelineSetting()
    this.postMessage(buildThroughputSettingMessage())
    this.postMessage(buildAutoApprovalReasonSettingMessage())
    this.postMessage(buildPushFixesSettingMessage())
    this.sendWorkStyle()
    await ModelState.reset(this.client, (msg) => this.postMessage(msg))

    // Re-send globalState items to the webview
    this.postMessage({ type: "variantsLoaded", variants: {} })
    this.postMessage({ type: "recentsLoaded", recents: [] })
    this.postMessage({ type: "modelUsageLoaded", usage: {} })

    // Re-fetch notifications to reflect cleared dismissed IDs
    await this.fetchAndSendNotifications()

    vscode.window.showInformationMessage("aks-copilot settings have been reset to defaults.")
  }

  /**
   * Read the current browser automation settings and push them to the webview.
   */

  protected async toggleFavorite(message: {
    action: "add" | "remove"
    providerID: string
    modelID: string
  }): Promise<void> {
    const current = validateFavorites(this.extensionContext?.globalState.get("favoriteModels"))
    const key = `${message.providerID}/${message.modelID}`
    const exists = current.some((f) => `${f.providerID}/${f.modelID}` === key)
    const favorites =
      message.action === "add" && !exists
        ? [...current, { providerID: message.providerID, modelID: message.modelID }]
        : message.action === "remove" && exists
          ? current.filter((f) => `${f.providerID}/${f.modelID}` !== key)
          : current
    await this.extensionContext?.globalState.update("favoriteModels", favorites)
    this.connectionService.notifyFavoritesChanged(favorites)
  }

  /**
   * Initialize connection to the CLI backend server.
   * Subscribes to the shared aks_copilot_connection_service.
   */
}
