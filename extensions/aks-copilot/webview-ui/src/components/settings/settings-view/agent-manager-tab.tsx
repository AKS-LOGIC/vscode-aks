import { Component, createSignal, createEffect, onCleanup, Show } from "solid-js"
import { useDialog } from "@aks-copilot/ui/context/dialog"
import { Button } from "@aks-copilot/ui/button"
import { Card } from "@aks-copilot/ui/card"
import { Icon } from "@aks-copilot/ui/icon"
import { Select } from "@aks-copilot/ui/select"
import { Spinner } from "@aks-copilot/ui/spinner"
import { Switch } from "@aks-copilot/ui/switch"
import { TextField } from "@aks-copilot/ui/text-field"

import { useConfig } from "../../../context/config"
import { useLanguage } from "../../../context/language"
import { useVSCode } from "../../../context/vscode"
import type {
  AgentManagerSettingsBranchesLoadedMessage,
  AgentManagerSettingsLoadedMessage,
  AgentManagerSettingsProject,
  ExtensionMessage,
} from "../../../types/messages"
import SettingsRow from "../SettingsRow"
import { ProjectBranchDialog } from "../../../../agent-manager/ProjectBranchDialog"

export const AgentManagerTab: Component<{ projectId?: string }> = (props) => {
  const language = useLanguage()
  const { settings, updateSetting, applySetting } = useConfig()
  const vscode = useVSCode()
  const dialog = useDialog()
  const [projects, setProjects] = createSignal<AgentManagerSettingsProject[]>([])
  const remembered = vscode.getState<{ agentManagerProjectId?: string }>()?.agentManagerProjectId
  const [selected, setSelected] = createSignal<string | undefined>(props.projectId ?? remembered)
  const [branches, setBranches] = createSignal<AgentManagerSettingsBranchesLoadedMessage>()
  const [branchLoading, setBranchLoading] = createSignal(false)
  const [loading, setLoading] = createSignal(true)
  let count = 0
  let latestSettings = ""
  let latestBranches = ""
  const issue = () => {
    return `${Date.now() * 1000 + ++count}`
  }
  const scriptPath = () =>
    projects().find((item) => item.id === selected())?.setupScriptPath ?? branches()?.setupScriptPath
  const load = (projectId?: string) => {
    if (!projectId) return
    setSelected(projectId)
    setBranches(undefined)
    setBranchLoading(false)
    vscode.setState({ ...vscode.getState<Record<string, unknown>>(), agentManagerProjectId: projectId })
    latestSettings = issue()
    latestBranches = latestSettings
    vscode.postMessage({ type: "requestAgentManagerSettings", projectId, requestId: latestSettings })
  }
  const loadBranches = (projectId?: string) => {
    if (!projectId || (branches()?.projectId === projectId && !branches()?.error) || branchLoading()) return
    setBranchLoading(true)
    latestBranches = issue()
    vscode.postMessage({ type: "requestAgentManagerSettingsBranches", projectId, requestId: latestBranches })
  }
  createEffect(() => {
    if (props.projectId && props.projectId !== selected()) load(props.projectId)
  })
  const onMessage = (message: ExtensionMessage) => {
    if (message.type === "agentManagerSettingsLoaded") {
      const event = message as AgentManagerSettingsLoadedMessage
      if (event.requestId !== latestSettings) return
      setProjects(event.projects)
      const current = selected()
      const next = event.projects.some((project) => project.id === current) ? current : event.projectId
      setSelected(next)
      setLoading(false)
      return
    }
    if (message.type === "agentManagerSettingsBranchesLoaded") {
      const event = message as AgentManagerSettingsBranchesLoadedMessage
      if (event.requestId !== latestBranches) return
      if (event.projectId === selected()) {
        setBranches(event.error ? undefined : event)
        setBranchLoading(false)
      }
    }
  }
  const initial = props.projectId ?? remembered
  const timeout = setTimeout(() => setLoading(false), 3000)
  const unsubscribe = vscode.onMessage(onMessage)
  onCleanup(() => {
    unsubscribe()
    clearTimeout(timeout)
  })
  latestSettings = issue()
  vscode.postMessage({ type: "requestAgentManagerSettings", projectId: initial, requestId: latestSettings })
  const project = () => projects().find((item) => item.id === selected())
  const projectText = (item: AgentManagerSettingsProject) => `${item.label} - ${item.root}`
  const branchLabel = () => {
    const data = branches()
    const configured = data ? data.configuredBaseBranch : project()?.defaultBaseBranch
    if (configured) return configured
    const detected = data?.defaultBranch ?? project()?.defaultBranch
    return `${language.t("agentManager.worktree.defaultBaseBranchAuto")}${detected ? ` (${detected})` : ""}`
  }
  const setBranch = (branch?: string) => {
    const id = selected()
    if (!id) return
    setBranches((current) => (current ? { ...current, configuredBaseBranch: branch } : current))
    latestSettings = issue()
    latestBranches = latestSettings
    vscode.postMessage({ type: "setAgentManagerDefaultBaseBranch", projectId: id, branch, requestId: latestSettings })
  }
  const openBranches = () => {
    const id = selected()
    if (!id || project()?.missing) return
    loadBranches(id)
    dialog.show(() => (
      <ProjectBranchDialog
        selected={branches()?.configuredBaseBranch ?? project()?.defaultBaseBranch}
        detected={branches()?.defaultBranch ?? project()?.defaultBranch}
        branches={() => branches()?.branches ?? []}
        loading={branchLoading}
        onClose={() => dialog.close()}
        onSelect={setBranch}
      />
    ))
  }
  return (
    <Show when={!loading()} fallback={<Spinner />}>
      <div class="settings-agent-manager">
        <Card>
          <SettingsRow
            title={language.t("agentManager.settings.autoBranchNaming.title")}
            description={language.t("agentManager.settings.autoBranchNaming.description")}
          >
            <Switch
              checked={(settings()["agentManager.autoBranchNaming"] as boolean | undefined) ?? true}
              onChange={(value) => updateSetting("agentManager.autoBranchNaming", value)}
              hideLabel
            >
              {language.t("agentManager.settings.autoBranchNaming.title")}
            </Switch>
          </SettingsRow>
          <SettingsRow
            title={language.t("agentManager.settings.branchPrefix.title")}
            description={language.t("agentManager.settings.branchPrefix.description")}
          >
            <TextField
              label={language.t("agentManager.settings.branchPrefix.title")}
              hideLabel
              value={(settings()["agentManager.branchPrefix"] as string | undefined) ?? ""}
              placeholder="feature/"
              onChange={(value) => updateSetting("agentManager.branchPrefix", value)}
            />
          </SettingsRow>
          <SettingsRow
            title={language.t("agentManager.settings.worktreePool.title")}
            description={language.t("agentManager.settings.worktreePool.description")}
          >
            <Switch
              checked={(settings()["agentManager.worktreePool"] as boolean | undefined) ?? true}
              onChange={(value) => applySetting("agentManager.worktreePool", value)}
              hideLabel
            >
              {language.t("agentManager.settings.worktreePool.title")}
            </Switch>
          </SettingsRow>
          <SettingsRow
            title={language.t("agentManager.settings.project.title")}
            description={language.t("agentManager.settings.project.description")}
          >
            <Select
              options={projects()}
              current={project()}
              value={(item) => item.id}
              label={projectText}
              onSelect={(item) => load(item?.id)}
              variant="secondary"
              size="small"
              triggerVariant="settings"
              triggerProps={{ title: project()?.root }}
              children={(item) => (item ? <span title={projectText(item)}>{projectText(item)}</span> : "")}
            />
          </SettingsRow>
          <Show when={project()} fallback={<p>{language.t("agentManager.settings.project.empty")}</p>}>
            <SettingsRow
              title={language.t("agentManager.worktree.defaultBaseBranch")}
              description={language.t("agentManager.settings.defaultBaseBranch.description")}
            >
              <Button
                variant="secondary"
                size="small"
                class="settings-branch-trigger"
                title={branchLabel()}
                disabled={project()?.missing || branchLoading()}
                onClick={openBranches}
              >
                <span class="settings-branch-trigger-label">{branchLabel()}</span>
                <Icon name="selector" size="small" />
              </Button>
            </SettingsRow>
            <SettingsRow
              title={language.t("agentManager.worktree.setupScript")}
              description={language.t("agentManager.settings.setupScript.description")}
              last
            >
              <Button
                variant="secondary"
                size="small"
                icon="edit"
                disabled={project()?.missing}
                onClick={() =>
                  vscode.postMessage({
                    type: "configureAgentManagerSetupScript",
                    projectId: selected()!,
                    requestId: (latestSettings = issue()),
                  })
                }
              >
                {scriptPath()
                  ? language.t("agentManager.settings.setupScript.edit")
                  : language.t("agentManager.settings.setupScript.create")}
              </Button>
            </SettingsRow>
          </Show>
        </Card>
      </div>
    </Show>
  )
}
