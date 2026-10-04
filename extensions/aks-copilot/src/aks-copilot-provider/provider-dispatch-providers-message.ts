import { aks_copilot_provider_handle_provider_action } from "./provider-handle-provider-action"
import { existsSync } from "fs"
import { type MaxCostChoice } from "./provider-external-types"
import { getErrorMessage, getConfigErrorDetails } from "../aks-copilot-provider-utils"
import { removeMcp } from "./remove-config-item"
import { removeAgent } from "../services/agent-removal"
import { recordFollowup } from "./followup-session"
import * as McpOAuth from "./mcp-oauth"
import { indexingConsentStore, registeredProjects } from "../indexing-consent"
import { fetchImageModels } from "../image-generation/models"
import { type ConfigProject } from "./config-bindings"
import { canonicalizePath, samePath } from "../agent-manager/project/paths"
import { type WebviewMessage, type ConfigSnapshot } from "./provider-types"

export class aks_copilot_provider_dispatch_providers_message extends aks_copilot_provider_handle_provider_action {
  protected async dispatchProvidersMessage(message: WebviewMessage): Promise<boolean> {
    switch (message.type) {
      case "requestProviders":
        this.fetchAndSendProviders().catch((e) => console.error("[aks-copilot New] fetchAndSendProviders failed:", e))
        break
      case "connectProvider":
      case "authorizeProviderOAuth":
      case "completeProviderOAuth":
      case "disconnectProvider":
      case "saveCustomProvider":
        await this.handleProviderAction(message)
        break
      case "anacondaDesktopStatus":
      case "anacondaDesktopOpen":
      case "anacondaDesktopSync":
      case "cancelAnacondaDesktopRequest":
        await this.anacondaDesktop.handle(message, {
          client: this.client,
          directory: this.getWorkspaceDirectory(),
          post: (reply) => this.postMessage(reply),
          refresh: () => this.fetchAndSendProviders(),
          error: getErrorMessage,
        })
        break
      case "fetchCustomProviderModels":
        this.handleFetchCustomProviderModels(message).catch((e) =>
          console.error("[aks-copilot New] fetchCustomProviderModels failed:", e),
        )
        break
      case "compact":
        await this.handleCompact(message.sessionID, message.providerID, message.modelID)
        break
      case "requestAgents":
        this.fetchAndSendAgents().catch((e) => console.error("[aks-copilot New] fetchAndSendAgents failed:", e))
        break
      case "requestSkills":
        this.fetchAndSendSkills().catch((e) => console.error("[aks-copilot New] fetchAndSendSkills failed:", e))
        break
      case "requestCommands":
        this.fetchAndSendCommands().catch((e) => console.error("[aks-copilot New] fetchAndSendCommands failed:", e))
        break
      case "removeSkill":
        this.removeSkillViaCli(message.location).catch((e: unknown) =>
          console.error("[aks-copilot New] removeSkill failed:", e),
        )
        break
      case "removeAgent":
        this.handleRemoveAgent(message.name).catch((e) => console.error("[aks-copilot New] handleRemoveAgent failed:", e))
        break
      case "removeMcp":
        this.handleRemoveMcp(message.name).catch((e) => console.error("[aks-copilot New] handleRemoveMcp failed:", e))
        break
      case "requestMcpStatus":
        this.fetchAndSendMcpStatus().catch((e) => console.error("[aks-copilot New] fetchAndSendMcpStatus failed:", e))
        break
      case "connectMcp": {
        const c1 = this.client
        if (c1) {
          void McpOAuth.connectMcpServer(c1, message.name, this.getWorkspaceDirectory(), () =>
            this.refreshMcpStatus(),
          ).catch((e) => console.error("[aks-copilot New] connectMcpServer failed:", e))
        }
        break
      }
      case "disconnectMcp": {
        const c2 = this.client
        if (c2) {
          void McpOAuth.disconnectMcpServer(c2, message.name, this.getWorkspaceDirectory(), () =>
            this.refreshMcpStatus(),
          ).catch((e) => console.error("[aks-copilot New] disconnectMcpServer failed:", e))
        }
        break
      }
      case "authenticateMcp": {
        const c = this.client
        if (c) {
          void McpOAuth.authenticateMcpServer(c, message.name, this.getWorkspaceDirectory(), () =>
            this.refreshMcpStatus(),
          ).catch((e) => console.error("[aks-copilot New] authenticateMcpServer failed:", e))
        }
        break
      }

      default:
        return false
    }
    return true
  }

  protected noteFollowup(answers: string[][], sessionID?: string) {
    const dir = this.getWorkspaceDirectory(sessionID)
    this.pendingFollowup = recordFollowup({ answers, dir, now: Date.now() }) ?? null
  }


  protected async handleCostAlertResponse(sid: string, limit: number, response: MaxCostChoice): Promise<void> {
    this.activeAlerts.delete(sid)
    this.costs.resolve(sid, response, limit)
    if (response !== "continue") await this.handleAbort(sid)
    this.postMessage({ type: "sessionCostAlertResolved", sessionID: sid, limit })
  }


  protected async fetchAndSendGlobalConfig(): Promise<void> {
    if (!this.client || this.connectionState !== "connected") return
    try {
      const { data: config } = await this.client.global.config.get({ throwOnError: true })
      this.cachedGlobalConfig = config ?? null
      this.postMessage({ type: "globalConfigLoaded", config })
    } catch (error) {
      console.error("[aks-copilot New] aks_copilot_provider: Failed to fetch global config:", error)
    }
  }


  protected async setIndexingConsent(projectId: string, enabled: boolean): Promise<void> {
    if (!this.extensionContext) return
    const store = indexingConsentStore(this.extensionContext)
    const projects = await store.list(this.getRootDirectory(), registeredProjects(this.extensionContext))
    const project = projects.find((item) => item.id === projectId)
    if (!project) return
    await store.set(project.id, enabled)
    this.indexingProjectId = project.id
    await this.sendIndexingSettings(project.id)
    const config = this.connectionService.getServerConfig()
    if (!config) return
    if (this.indexingProjectId !== project.id) {
      await this.syncIndexingConsent(project.root, enabled, config)
      return
    }
    const target = {
      source: this.getWorkspaceDirectory(this.currentSession?.id),
      directory: project.root,
      projectId: project.id,
    }
    this.indexingTarget = target
    const request = ++this.indexingStatusRequest
    const status = await this.syncIndexingConsent(project.root, enabled, config)
    if (
      (enabled && request !== this.indexingStatusRequest) ||
      target !== this.indexingScope ||
      this.indexingProjectId !== project.id
    )
      return
    const message = { type: "indexingStatusLoaded", status, projectId: project.id }
    this.cachedIndexingStatusMessage = message
    this.postMessage(message)
  }


  protected async fetchAndSendKiloEmbeddingModels(): Promise<void> {
    const dir = this.getWorkspaceDirectory()
    const empty = { defaultModel: "", models: [], aliases: {} }
    const catalog = this.client
      ? await this.client.indexing
          .models({ directory: dir }, { throwOnError: true })
          .then((response) => response.data)
          .catch(() => empty)
      : empty
    const message = { type: "kiloEmbeddingModelsLoaded", catalog }
    this.cachedKiloEmbeddingModelsMessage = message
    this.postMessage(message)
  }


  protected async fetchAndSendImageModels(): Promise<void> {
    const dir = this.getWorkspaceDirectory()
    const result = await fetchImageModels(this.connectionService, dir)
    if (!result.ok) {
      if (this.cachedImageModelsMessage) {
        this.postMessage(this.cachedImageModelsMessage)
      }
      return
    }
    const message = { type: "imageModelsLoaded" as const, models: result.models }
    this.cachedImageModelsMessage = message
    this.postMessage(message)
  }


  protected validConfigProject(project: ConfigProject): boolean {
    if (project.pinned) {
      return samePath(project.root, canonicalizePath(this.getRootDirectory())) && existsSync(project.root)
    }
    if (!this.extensionContext) return false
    const current = registeredProjects(this.extensionContext).find((item) => item.id === project.id)
    return !!current && samePath(current.root, project.root) && existsSync(current.root)
  }


  protected postConfigFailure(
    error: unknown,
    completed: Array<"global" | "project"> = [],
    snapshot?: ConfigSnapshot,
    directory?: string,
  ): void {
    console.error("[aks-copilot New] aks_copilot_provider: Failed to update config:", error)
    const bindings = snapshot && directory ? this.bindingsFor(directory, snapshot.targets) : undefined
    this.postMessage({
      type: "configUpdateFailed",
      message: getErrorMessage(error) || "Failed to update config",
      details: getConfigErrorDetails(error),
      completedScopes: completed,
      config: snapshot?.effective,
      globalConfig: snapshot?.targets.global.raw,
      projectConfig: bindings?.project ? snapshot?.targets.project.raw : undefined,
      bindings,
    })
  }
}
