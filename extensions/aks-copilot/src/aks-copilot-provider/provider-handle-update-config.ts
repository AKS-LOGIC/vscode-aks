import { aks_copilot_provider_dispatch_providers_message } from "./provider-dispatch-providers-message"
import * as path from "path"
import type { Config } from "./provider-external-types"
import { configFeatures, serverFeatures } from "../features"
import { type ConfigSnapshot } from "./provider-types"

export class aks_copilot_provider_handle_update_config extends aks_copilot_provider_dispatch_providers_message {
  protected async handleUpdateConfig(
    partial: Partial<Config>,
    project: Partial<Config> = {},
    globalUnset: string[][] = [],
    projectUnset: string[][] = [],
    globalBindingId?: string,
    projectBindingId?: string,
  ): Promise<void> {
    if (!this.client || this.connectionState !== "connected") {
      this.postMessage({ type: "configUpdateFailed", message: "Not connected to CLI backend" })
      return
    }

    const refreshProviders =
      partial.provider !== undefined ||
      partial.disabled_providers !== undefined ||
      partial.enabled_providers !== undefined ||
      partial.hide_prompt_training_models !== undefined
    const refreshAgents =
      partial.default_agent !== undefined ||
      partial.agent !== undefined ||
      project.default_agent !== undefined ||
      project.agent !== undefined
    const hasGlobal = Object.keys(partial).length > 0 || globalUnset.length > 0
    const hasProject = Object.keys(project).length > 0 || projectUnset.length > 0
    if (!hasGlobal && !hasProject) return

    const globalBinding = hasGlobal
      ? this.configBindings.get(globalBindingId, this.connectionGeneration, (project) =>
          this.validConfigProject(project),
        )
      : undefined
    const projectBinding = hasProject
      ? this.configBindings.get(projectBindingId, this.connectionGeneration, (project) =>
          this.validConfigProject(project),
        )
      : undefined
    if ((hasGlobal && !globalBinding) || (hasProject && !projectBinding)) {
      this.postMessage({ type: "configUpdateFailed", message: "Settings changed or expired. Reload before saving." })
      return
    }

    this.pending++
    const dir = projectBinding?.directory ?? globalBinding?.directory ?? this.settingsDirectory()
    const completed: Array<"global" | "project"> = []
    let snapshot: ConfigSnapshot | undefined

    try {
      await this.connectionService.drainPendingPrompts()
      if (hasGlobal) {
        const result = await this.client.config.overlayUpdate(
          {
            scope: "global",
            set: partial,
            unset: globalUnset,
            directory: globalBinding!.directory,
            expected: {
              path: globalBinding!.target.path,
              revision: globalBinding!.target.revision,
            },
          },
          { throwOnError: true },
        )
        snapshot = result.data as ConfigSnapshot
        completed.push("global")
      }
      if (hasProject) {
        const result = await this.client.config.overlayUpdate(
          {
            scope: "project",
            set: project,
            unset: projectUnset,
            directory: projectBinding!.directory,
            expected: {
              path: projectBinding!.target.path,
              revision: projectBinding!.target.revision,
            },
          },
          { throwOnError: true },
        )
        snapshot = result.data as ConfigSnapshot
        completed.push("project")
      }
    } catch (error) {
      if (completed.length > 0) {
        if (globalBinding) this.configBindings.consume(globalBinding.id)
        if (projectBinding) this.configBindings.consume(projectBinding.id)
      }
      this.postConfigFailure(error, completed, snapshot, dir)
      this.pending--
      return
    }
    if (globalBinding) this.configBindings.consume(globalBinding.id)
    if (projectBinding) this.configBindings.consume(projectBinding.id)

    try {
      if (!snapshot) throw new Error("Config update returned no authoritative snapshot")
      const features = configFeatures(snapshot.effective, await serverFeatures(this.client, dir))
      // Issue bindings after async reads so a concurrent refresh cannot expire them before publication.
      const bindings = this.bindingsFor(dir, snapshot.targets)
      const global = snapshot.targets.global.raw as Config
      const projectConfig = bindings.project ? (snapshot.targets.project.raw as Config) : undefined
      // Capture the previous source before cachedGlobalConfig moves, so a source
      // change still triggers a catalog refresh.
      const previousSpeech = this.speechToTextSource()
      this.cachedGlobalConfig = global
      this.cachedConfigMessage = {
        type: "configLoaded",
        config: snapshot.effective,
        globalConfig: global,
        projectConfig,
        bindings,
        settings: this.configSettings(),
        features,
      }
      this.postMessage({
        type: "configUpdated",
        config: snapshot.effective,
        globalConfig: global,
        projectConfig,
        bindings,
        settings: this.configSettings(),
        features,
      })
      const currentSpeech = this.speechToTextSource()
      // Re-discover the catalog only when the saved source changed, so a draft
      // switch alone never fetches data for an unsaved source.
      const refreshSpeech =
        previousSpeech?.baseUrl !== currentSpeech?.baseUrl || previousSpeech?.apiKey !== currentSpeech?.apiKey
      await Promise.all([
        refreshProviders ? this.fetchAndSendProviders() : Promise.resolve(),
        refreshAgents ? this.fetchAndSendAgents() : Promise.resolve(),
        refreshSpeech ? this.fetchAndSendSpeechToTextModels() : Promise.resolve(),
      ]).catch((error) => console.error("[aks-copilot New] aks_copilot_provider: Post-config refresh failed:", error))
    } catch (error) {
      this.postConfigFailure(error, completed, snapshot, dir)
    } finally {
      this.pending--
    }
  }
}
