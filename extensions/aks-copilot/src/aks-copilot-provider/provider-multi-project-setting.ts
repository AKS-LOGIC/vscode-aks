import { aks_copilot_provider_send_remote_status } from "./provider-send-remote-status"
import { existsSync } from "fs"
import * as vscode from "vscode"
import type { Config } from "./provider-external-types"
import { GitOps } from "../agent-manager/GitOps"
import { integratedBrowserUseSystemChrome } from "../services/browser-automation/chrome-setting"
import { fetchSnapshot } from "./config-snapshot"
import { registeredProjects } from "../indexing-consent"
import { fetchSpeechToTextModels } from "../speech-to-text/catalog"
import { SPEECH_TO_TEXT_MODELS } from "../speech-to-text/models"
import { hasCustomSource, resolveSpeechToTextSource, type SpeechToTextSource } from "../speech-to-text/source"
import { type ConfigBinding, type ConfigProject, type ConfigTarget } from "./config-bindings"
import { canonicalizePath, projectIdFor, samePath } from "../agent-manager/project/paths"
import { failure } from "../services/task-cleanup/failure"
import { pushFixes } from "./push-fixes-settings"

export class aks_copilot_provider_multi_project_setting extends aks_copilot_provider_send_remote_status {
  protected multiProjectSetting(): boolean {
    return vscode.workspace.getConfiguration("aks-copilot.new.experimental").get<boolean>("multiProject", false)
  }


  protected claudeMigrationSetting(): boolean {
    return vscode.workspace.getConfiguration("aks-copilot.new.experimental").get<boolean>("claudeMigration", false)
  }

  protected browserAutomationSetting(): boolean {
    return vscode.workspace.getConfiguration("aks-copilot.new.experimental").get<boolean>("browserAutomation", false)
  }


  protected configSettings() {
    const naming = vscode.workspace.getConfiguration("aks-copilot.new.agentManager")
    const model = vscode.workspace.getConfiguration("aks-copilot.new.model")
    return {
      maxCost: this.maxCostSetting(),
      languageCommitMessage: this.commitMessageLanguageSetting(),
      multiProject: this.multiProjectSetting(),
      claudeMigration: this.claudeMigrationSetting(),
      browserAutomation: this.browserAutomationSetting(),
      agentManagerBrowserUseSystemChrome: integratedBrowserUseSystemChrome(),
      "model.smallModel": model.get<string>("smallModel", ""),
      "agentManager.autoBranchNaming": naming.get<boolean>("autoBranchNaming", true),
      "agentManager.branchPrefix": naming.get<string>("branchPrefix", ""),
      "agentManager.worktreePool": naming.get<boolean>("worktreePool", true),
      "agentManager.pushFixes": pushFixes(),
    }
  }


  protected configProject(directory: string): ConfigProject | undefined {
    const root = canonicalizePath(directory)
    const pinned = canonicalizePath(this.getRootDirectory())
    if (samePath(root, pinned)) {
      return { id: projectIdFor(root), root, generation: 0, pinned: true }
    }
    if (!this.extensionContext) return undefined
    const project = registeredProjects(this.extensionContext).find((item) => samePath(item.root, root))
    if (!project || !existsSync(project.root)) return undefined
    return { id: project.id, root: project.root, generation: 0, pinned: false }
  }


  protected configTarget(target: ConfigTarget): ConfigTarget {
    return { ...target, raw: { ...target.raw } }
  }


  protected bindingsFor(
    directory: string,
    targets:
      | {
          global: ConfigTarget
          project: ConfigTarget
        }
      | undefined,
  ): { global?: ConfigBinding; project?: ConfigBinding } {
    if (!targets) return {}
    const project = this.configProject(directory)
    return {
      global: this.configBindings.create({
        connection: this.connectionGeneration,
        scope: "global",
        directory,
        target: this.configTarget(targets.global),
      }),
      project: project
        ? this.configBindings.create({
            connection: this.connectionGeneration,
            scope: "project",
            directory: project.root,
            target: this.configTarget(targets.project),
            project,
          })
        : undefined,
    }
  }


  protected speechToTextSource(): SpeechToTextSource | undefined {
    // A project kilo.json must not enable or redirect voice input, so the custom
    // source comes from the global layer only.
    return resolveSpeechToTextSource(this.cachedGlobalConfig ?? undefined)
  }

  /** Monotonic stamp so the webview can discard stale or out-of-order catalogs. */

  protected async fetchAndSendSpeechToTextModels(): Promise<void> {
    const seq = ++this.speechToTextSeq
    const source = this.speechToTextSource()
    const kind = hasCustomSource(source) ? ("custom" as const) : ("gateway" as const)
    const result = await fetchSpeechToTextModels(
      this.connectionService,
      this.getWorkspaceDirectory(),
      undefined,
      source,
    )
    // A newer fetch started while this one was in flight, so drop this result.
    if (seq !== this.speechToTextSeq) return
    if (result.ok) {
      this.postMessage({
        type: "speechToTextModelsLoaded" as const,
        models: result.models,
        source: kind,
        epoch: this.instanceId,
        seq,
      })
      return
    }
    // Gateway keeps its static fallback. A custom failure must not surface Gateway
    // models, so it reports an empty catalog and uses the explicit model ID instead.
    const models = kind === "gateway" ? [...SPEECH_TO_TEXT_MODELS] : []
    this.postMessage({
      type: "speechToTextModelsLoaded" as const,
      models,
      source: kind,
      epoch: this.instanceId,
      seq,
    })
  }


  protected async refreshConfig(type: "configLoaded" | "configUpdated", dir = this.settingsDirectory()) {
    const snapshot = await fetchSnapshot(this.client!, dir, () => this.configSettings())
    const bindings = this.bindingsFor(dir, snapshot.targets)
    const globalConfig = (snapshot.targets?.global.raw ?? snapshot.globalConfig) as Config
    const projectConfig = bindings.project ? (snapshot.targets?.project.raw as Config) : undefined
    const previousSpeech = this.speechToTextSource()
    this.cachedGlobalConfig = globalConfig ?? null
    this.cachedConfigMessage = {
      type: "configLoaded",
      config: snapshot.config,
      globalConfig,
      projectConfig,
      bindings,
      collections: snapshot.collections,
      settings: snapshot.settings,
      features: snapshot.features,
    }
    this.postMessage({
      type,
      config: snapshot.config,
      globalConfig,
      projectConfig,
      bindings,
      collections: snapshot.collections,
      settings: snapshot.settings,
      features: snapshot.features,
    })
    // Every provider instance sees settings saved from another webview through the
    // config-updated event, so refresh its catalog when the saved source changed.
    const currentSpeech = this.speechToTextSource()
    if (previousSpeech?.baseUrl !== currentSpeech?.baseUrl || previousSpeech?.apiKey !== currentSpeech?.apiKey) {
      await this.fetchAndSendSpeechToTextModels()
    }
  }


  protected async fetchAndSendConfig(): Promise<void> {
    if (!this.client || this.connectionState !== "connected") {
      if (this.cachedConfigMessage) {
        this.postMessage(this.cachedConfigMessage)
      }
      return
    }

    // Skip if handleUpdateConfig is in flight — sending a configLoaded now
    // would race with the write and potentially overwrite optimistic webview state.
    if (this.pending > 0) {
      return
    }

    try {
      await this.refreshConfig("configLoaded")
    } catch (error) {
      console.error("[aks-copilot New] aks_copilot_provider: Failed to fetch config:", error)
    }
  }

  /** Fetch global-only config (no project/managed layers) for settings export. */

  protected get removeConfigItemCtx() {
    return {
      connection: this.connectionService,
      marketplace: this.marketplace,
      project: () => this.getProjectDirectory(this.currentSession?.id),
      directory: () => this.getWorkspaceDirectory(),
      refresh: async () => {
        this.cachedAgentsMessage = null
        this.cachedConfigMessage = null
        await Promise.all([this.fetchAndSendAgents(), this.fetchAndSendConfig()])
      },
      storage: this.extensionContext?.globalStorageUri,
    }
  }


  protected async resolveGitRoot(directory: string): Promise<string | undefined> {
    const git = this.statsGitOps ?? new GitOps({ log: () => {} })
    const root = await git.root(directory)
    if (!this.statsGitOps) git.dispose()
    return root
  }


  protected setStatsVisible(visible: boolean): void {
    this.statsVisible = visible
    this.statsPoller?.setEnabled(visible)
    this.statsPoller?.setVisible(visible)
  }

}
