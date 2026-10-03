import { createSignal, For, Show } from "solid-js"
import { Select } from "@aks-copilot/ui/select"
import { Card } from "@aks-copilot/ui/card"
import { Button } from "@aks-copilot/ui/button"
import { Dialog } from "@aks-copilot/ui/dialog"
import { Switch } from "@aks-copilot/ui/switch"

import type { AgentInfo } from "../../../types/messages"
import SettingsRow from "../SettingsRow"
import ModeEditView from "../ModeEditView"
import ModeCreateView from "../ModeCreateView"
import { parseImport, MAX_IMPORT_SIZE } from "../mode-io"
import type { ImportError } from "../mode-io"
import { selectedDefaultAgentValue } from "../agent-behaviour-patches"
import { AgentListRow } from "./agent-list-row"
import type { AgentBehaviourContext } from "./use-agent-behaviour"

/** Agents subtab: default-agent card plus the available agents list. */
export function AgentsSubtab(props: { ctx: AgentBehaviourContext }) {
  const {
    language,
    config,
    settings,
    updateConfig,
    updateSetting,
    session,
    dialog,
    browse,
    agentNames,
    defaultAgentOptions,
    agentView,
    editingAgent,
    setAgentView,
    startEdit,
    back,
  } = props.ctx

  const [importError, setImportError] = createSignal("")

  const errorKey = (tag: ImportError) => `settings.agentBehaviour.importMode.${tag}` as const

  const confirmRemoveMode = (agent: AgentInfo) => {
    dialog.show(() => (
      <Dialog title={language.t("settings.agentBehaviour.removeAgent.title")} fit>
        <div class="dialog-confirm-body">
          <span>{language.t("settings.agentBehaviour.removeAgent.confirm", { name: agent.name })}</span>
          <div class="dialog-confirm-actions">
            <Button variant="ghost" size="large" onClick={() => dialog.close()}>
              {language.t("common.cancel")}
            </Button>
            <Button
              variant="primary"
              size="large"
              onClick={() => {
                dialog.close()
                // Delay optimistic removal until after dialog close animation (100ms)
                // to prevent the reactive list re-render from firing click handlers
                // on shifted list items while the dialog overlay is still present.
                setTimeout(() => {
                  session.removeAgent(agent.name)
                  // If we were editing this mode, go back to list
                  if (editingAgent() === agent.name) {
                    setAgentView("list")
                    setEditingAgent("")
                  }
                }, 150)
              }}
            >
              {language.t("settings.agentBehaviour.removeAgent.button")}
            </Button>
          </div>
        </div>
      </Dialog>
    ))
  }

  const importMode = (file: File) => {
    setImportError("")
    if (file.size > MAX_IMPORT_SIZE) {
      setImportError(language.t(errorKey("tooLarge")))
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const result = parseImport(reader.result as string, agentNames())
      if (!result.ok) {
        setImportError(language.t(errorKey(result.error)))
        return
      }
      const existing = config().agent ?? {}
      updateConfig({ agent: { ...existing, [result.name]: result.config } })
      setImportError("")
    }
    reader.readAsText(file)
  }

  const triggerImport = () => {
    const input = document.createElement("input")
    input.type = "file"
    input.accept = ".json"
    input.onchange = () => {
      const file = input.files?.[0]
      if (file) importMode(file)
    }
    input.click()
  }

  const view = agentView()
  if (view === "create") return <ModeCreateView taken={agentNames()} onBack={back} />
  if (view === "edit") return <ModeEditView name={editingAgent()} onBack={back} onRemove={confirmRemoveMode} />

  return (
    <div>
      {/* Default agent */}
      <Card style={{ "margin-bottom": "12px" }}>
        <SettingsRow
          title={language.t("settings.agentBehaviour.defaultAgent.title")}
          description={language.t("settings.agentBehaviour.defaultAgent.description")}
        >
          <Select
            options={defaultAgentOptions()}
            current={defaultAgentOptions().find((o) => o.value === (config().default_agent ?? ""))}
            value={(o) => o.value}
            label={(o) => o.label}
            onSelect={(o) => {
              if (!o) return
              const next = selectedDefaultAgentValue(o.value)
              if (next === (config().default_agent ?? null)) return
              updateConfig({ default_agent: next })
            }}
            variant="secondary"
            size="small"
            triggerVariant="settings"
          />
        </SettingsRow>
        <SettingsRow
          title={language.t("settings.agentBehaviour.pushFixes.title")}
          description={language.t("settings.agentBehaviour.pushFixes.description")}
        >
          <Switch
            checked={settings()["agentManager.pushFixes"] !== false}
            onChange={(checked: boolean) => updateSetting("agentManager.pushFixes", checked)}
            hideLabel
          >
            {language.t("settings.agentBehaviour.pushFixes.title")}
          </Switch>
        </SettingsRow>
        <SettingsRow
          title={language.t("settings.agentBehaviour.sharedAgentBoard.title")}
          description={language.t("settings.agentBehaviour.sharedAgentBoard.description")}
          last
        >
          <Switch
            checked={config().shared_agent_board ?? true}
            onChange={(checked: boolean) => updateConfig({ shared_agent_board: checked })}
            hideLabel
          >
            {language.t("settings.agentBehaviour.sharedAgentBoard.title")}
          </Switch>
        </SettingsRow>
      </Card>

      {/* Available agents list header + create button */}
      <div
        style={{
          display: "flex",
          "align-items": "center",
          "justify-content": "space-between",
          "margin-bottom": "8px",
          "margin-top": "16px",
        }}
      >
        <div data-slot="settings-row-label-title">{language.t("settings.agentBehaviour.availableAgents")}</div>
        <div style={{ display: "flex", gap: "8px" }}>
          <Button variant="ghost" size="small" onClick={triggerImport}>
            {language.t("settings.agentBehaviour.importMode")}
          </Button>
          <Button variant="ghost" size="small" onClick={browse}>
            {language.t("settings.agentBehaviour.mcpBrowseMarketplace")}
          </Button>
          <Button variant="secondary" size="small" onClick={() => setAgentView("create")}>
            {language.t("settings.agentBehaviour.createMode")}
          </Button>
        </div>
      </div>

      <Show when={importError()}>
        <div
          style={{
            "font-size": "var(--aks-copilot-font-size-12)",
            color: "var(--vscode-errorForeground)",
            "margin-bottom": "8px",
          }}
        >
          {importError()}
        </div>
      </Show>

      {/* Agents list - clickable to edit */}
      <Show
        when={agentNames().length > 0}
        fallback={
          <Card style={{ "margin-bottom": "12px" }}>
            <div
              style={{
                "font-size": "var(--aks-copilot-font-size-12)",
                color: "var(--text-weak-base, var(--vscode-descriptionForeground))",
              }}
            >
              {language.t("settings.agentBehaviour.noAgentsFound")}
            </div>
          </Card>
        }
      >
        <Card style={{ "margin-bottom": "12px" }}>
          <For each={agentNames()}>
            {(name, index) => (
              <AgentListRow
                ctx={props.ctx}
                name={name}
                index={index()}
                total={agentNames().length}
                onStartEdit={startEdit}
                onRemove={confirmRemoveMode}
              />
            )}
          </For>
        </Card>
      </Show>
    </div>
  )
}
