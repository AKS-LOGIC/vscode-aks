import { aks_copilot_provider_handle_model_selector_expanded_message } from "./provider-handle-model-selector-expanded-message"
import * as vscode from "vscode"
import { resetAutocompleteCredentials } from "../services/autocomplete/provider-credentials"
import { indexProvidersById, type SessionRefreshContext } from "../aks-copilot-provider-utils"
import { retry } from "../services/cli-backend/retry"
import { fetchSessionPage } from "./session-page"
import { handleRefreshProfile, type AuthContext } from "./handlers/auth"
import { computeDefaultSelection, fetchProviderData } from "../provider-actions"
import { type TypedWebviewMessage } from "./provider-types"

export class aks_copilot_provider_fetch_and_send_providers extends aks_copilot_provider_handle_model_selector_expanded_message {
  protected async fetchAndSendProviders(): Promise<void> {
    const next = ++this.providersGeneration
    if (this.providersRefresh) {
      this.providersQueued = true
      await this.providersRefresh
      return
    }
    const task = (async () => {
      let generation = next
      while (true) {
        this.providersQueued = false
        const client = this.client
        if (!client) {
          // Nothing was loaded, so remember to fetch once a client is available.
          // The webview retries may already be spent by then.
          if (!this.cachedProvidersMessage) this.providersRetry = true
          if (this.cachedProvidersMessage && generation === this.providersGeneration)
            this.postMessage(this.cachedProvidersMessage)
          return
        }
        try {
          const { response, authMethods, authStates, storedKeys, organizationId, ready } = await fetchProviderData(
            client,
            this.getWorkspaceDirectory(),
          )
          if (generation !== this.providersGeneration || client !== this.client) {
            if (!this.providersQueued) return
            generation = this.providersGeneration
            continue
          }
          this.storedProviderKeys = storedKeys
          // Provider data was refreshed (connect, disconnect, or config save),
          // so the chat-FIM credential cache must not keep stale keys.
          resetAutocompleteCredentials()
          const settings = vscode.workspace.getConfiguration("aks-copilot.new.model")
          const message = {
            type: "providersLoaded",
            providers: indexProvidersById(response.all),
            connected: response.connected,
            defaults: response.default,
            organizationId,
            ready,
            defaultSelection: computeDefaultSelection(
              this.cachedConfigMessage as { config?: { model?: string } } | null,
              settings.get<string>("providerID", ""),
              settings.get<string>("modelID", ""),
              response.connected,
              {
                // User-chosen defaults win over the engine's suggestion.
                ...response.default,
                ...vscode.workspace
                  .getConfiguration("aks-copilot.new")
                  .get<Record<string, string>>("models.default", {}),
              },
            ),
            authMethods,
            authStates,
          }
          this.cachedProvidersMessage = message
          this.providersRetry = false
          this.postMessage(message)
        } catch (error) {
          if (generation !== this.providersGeneration) {
            if (!this.providersQueued) return
            generation = this.providersGeneration
            continue
          }
          // A rejected fetch leaves nothing cached, so retry on the next connect.
          if (!this.cachedProvidersMessage) this.providersRetry = true
          console.error("[aks-copilot New] aks_copilot_provider: Failed to fetch providers:", error)
        }
        if (!this.providersQueued) return
        generation = this.providersGeneration
      }
    })()
    const done = task.finally(() => {
      if (this.providersRefresh === done) this.providersRefresh = null
    })
    this.providersRefresh = done
    await done
  }


  protected async disposeGlobal(): Promise<void> {
    if (!this.client) return

    await this.client.global
      .dispose()
      .catch((e: unknown) => console.warn("[aks-copilot New] aks_copilot_provider: global.dispose() after org switch failed:", e))

    // Org switch succeeded — refresh profile and providers independently (best-effort)
    try {
      const profileResult = await this.client!.kilo.profile()
      // Broadcast to all webviews (sidebar, profile tab, agent manager, etc.)
      this.connectionService.notifyProfileChanged(profileResult.data ?? null)
    } catch (error) {
      console.error("[aks-copilot New] aks_copilot_provider: Failed to refresh profile after org switch:", error)
    }
    try {
      await this.fetchAndSendProviders()
    } catch (error) {
      console.error("[aks-copilot New] aks_copilot_provider: Failed to refresh providers after org switch:", error)
    }
  }

  /**
   * Handle a generic setting update from the webview.
   */

  protected invalidateProviderUsage(): void {
    this.providerUsageGeneration++
    this.cachedProviderUsageMessage = null
    this.postMessage({ type: "providerUsageLoaded", reset: true })
  }


  protected invalidateProviders(): void {
    this.providersGeneration++
    this.cachedProvidersMessage = null
    this.postMessage({ type: "providersLoading" })
  }

  /** Fetch providers and send to webview. Coalesced: at most one in-flight + one queued. */

  protected get authCtx(): AuthContext {
    return {
      client: this.client,
      postMessage: (msg) => this.postMessage(msg),
      getWorkspaceDirectory: () => this.getWorkspaceDirectory(),
      disposeGlobal: () => this.disposeGlobal(),
      invalidateProviderUsage: () => this.invalidateProviderUsage(),
      invalidateProviders: () => this.invalidateProviders(),
      fetchAndSendProviders: () => this.fetchAndSendProviders(),
      fetchAndSendAgents: () => this.fetchAndSendAgents(),
      fetchAndSendSpeechToTextModels: () => this.fetchAndSendSpeechToTextModels(),
    }
  }


  protected async fetchAndSendProviderUsage(force = false): Promise<void> {
    const generation = ++this.providerUsageGeneration
    const directory = this.getProjectDirectory(this.currentSession?.id)
    const result = await this.connectionService
      .getClientAsync(directory)
      .then((client) =>
        force ? client.kilocode.providerUsage.refresh({ directory }) : client.kilocode.providerUsage.get({ directory }),
      )
      .catch((error) => {
        console.error("[aks-copilot New] aks_copilot_provider: Failed to fetch provider usage:", error)
        return undefined
      })
    if (generation !== this.providerUsageGeneration) return
    if (!result?.data) {
      if (this.cachedProviderUsageMessage) {
        this.postMessage(
          force
            ? { ...this.cachedProviderUsageMessage, error: "Provider usage could not be refreshed." }
            : this.cachedProviderUsageMessage,
        )
        return
      }
      this.postMessage({ type: "providerUsageLoaded", error: "Provider usage could not be loaded." })
      return
    }

    const message = { type: "providerUsageLoaded" as const, data: result.data }
    this.cachedProviderUsageMessage = message
    this.postMessage(message)
  }


  protected async handleProfileDataMessage(message: TypedWebviewMessage): Promise<boolean> {
    if (message.type === "refreshProfile") {
      await handleRefreshProfile(this.authCtx)
      return true
    }
    if (message.type === "requestProviderUsage") {
      await this.fetchAndSendProviderUsage()
      return true
    }
    if (message.type === "refreshProviderUsage") {
      await this.fetchAndSendProviderUsage(true)
      return true
    }
    return false
  }


  protected getSessionRefreshContext(revision: number): SessionRefreshContext {
    const client = this.client
    return {
      pendingSessionRefresh: this.pendingSessionRefresh,
      connectionState: this.connectionState,
      listSessions: client
        ? (dir: string) =>
            client.session.list({ directory: dir, roots: true }, { throwOnError: true }).then(({ data }) => data)
        : null,
      listSessionPage: client ? (dir: string, cursor?: number) => fetchSessionPage(client, { dir, cursor }) : null,
      page: this.sessionPages,
      sessionDirectories: this.sessionDirectories,
      worktreeDirectories: this.opts.worktreeDirectories,
      workspaceDirectory: this.getWorkspaceDirectory(),
      isCurrent: () => revision === this.sessionRefreshRevision,
      postMessage: (msg: unknown) => this.postMessage(msg),
    }
  }

  /**
   * Retry a deferred sessions refresh once the client is ready.
   */
}
