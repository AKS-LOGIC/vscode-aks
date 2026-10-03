import { Component, Show } from "solid-js"
import { TextField } from "@aks-copilot/ui/text-field"
import { Switch } from "@aks-copilot/ui/switch"
import { Card } from "@aks-copilot/ui/card"
import { Button } from "@aks-copilot/ui/button"
import { IconButton } from "@aks-copilot/ui/icon-button"

import type { AgentInfo } from "../../types/messages"
import { removable } from "./agent-behaviour-patches"
import SettingsRow from "./SettingsRow"
import PermissionEditor from "./PermissionEditor"
import { ModelSelectorBase } from "../shared/ModelSelector"
import { ThinkingSelectorBase } from "../shared/ThinkingSelector"
import { PermissionRuleset } from "./mode-edit-view/permission-ruleset"
import { useModeEdit } from "./mode-edit-view/use-mode-edit"

interface Props {
  name: string
  onBack: () => void
  onRemove: (agent: AgentInfo) => void
}

const ModeEditView: Component<Props> = (props) => {
  const {
    language,
    config,
    updateConfig,
    agent,
    native,
    expanded,
    setExpanded,
    cfg,
    model,
    variants,
    showVariant,
    update,
    selectModel,
    selectVariant,
    clearVariant,
    updatePermission,
    exportMode,
  } = useModeEdit(props)

  return (
    <div>
      <div
        style={{
          display: "flex",
          "align-items": "center",
          "justify-content": "space-between",
          "margin-bottom": "16px",
        }}
      >
        <div style={{ display: "flex", "align-items": "center" }}>
          <IconButton size="small" variant="ghost" icon="arrow-left" onClick={props.onBack} />
          <span style={{ "font-weight": "600", "font-size": "var(--aks-copilot-font-size-14)", "margin-left": "8px" }}>
            {language.t("settings.agentBehaviour.editMode")} — {props.name}
          </span>
        </div>
        <Show when={!native()}>
          <div style={{ display: "flex", gap: "4px" }}>
            <IconButton
              size="small"
              variant="ghost"
              icon="download"
              title={language.t("settings.agentBehaviour.exportMode")}
              onClick={exportMode}
            />
            <Show when={removable(agent())}>
              <IconButton
                size="small"
                variant="ghost"
                icon="close"
                onClick={() => {
                  const a = agent()
                  if (a) props.onRemove(a)
                }}
              />
            </Show>
          </div>
        </Show>
      </div>

      <Show when={native()}>
        <Card style={{ "margin-bottom": "12px" }}>
          <div
            style={{
              "font-size": "var(--aks-copilot-font-size-12)",
              color: "var(--text-weak-base, var(--vscode-descriptionForeground))",
              padding: "4px 0",
            }}
          >
            {language.t("settings.agentBehaviour.editMode.native")}
          </div>
        </Card>
      </Show>

      {/* Description (full-width, custom modes only) */}
      <Show when={!native()}>
        <Card style={{ "margin-bottom": "12px" }}>
          <div data-slot="settings-row-label-title" style={{ "margin-bottom": "8px" }}>
            {language.t("settings.agentBehaviour.editMode.description")}
          </div>
          <TextField
            value={cfg().description ?? ""}
            placeholder={language.t("settings.agentBehaviour.createMode.description.placeholder")}
            onChange={(val) => update({ description: val || undefined })}
          />
        </Card>
      </Show>

      {/* Prompt (full-width, auto-resizing) */}
      <Card style={{ "margin-bottom": "12px" }}>
        <div data-slot="settings-row-label-title" style={{ "margin-bottom": "8px" }}>
          {native()
            ? language.t("settings.agentBehaviour.editMode.promptOverride")
            : language.t("settings.agentBehaviour.editMode.prompt")}
        </div>
        <TextField
          value={cfg().prompt ?? ""}
          placeholder={language.t("settings.agentBehaviour.createMode.prompt.placeholder")}
          multiline
          onChange={(val) => update({ prompt: val || undefined })}
        />
      </Card>

      {/* Config overrides (wider inputs) */}
      <Card data-variant="wide-input" style={{ "margin-bottom": "12px" }}>
        <SettingsRow
          title={language.t("settings.agentBehaviour.modelOverride.title")}
          description={language.t("settings.agentBehaviour.modelOverride.description")}
        >
          <ModelSelectorBase
            value={model()}
            onSelect={selectModel}
            placement="bottom-start"
            allowClear
            clearLabel={language.t("settings.providers.notSet")}
            label={language.t("settings.agentBehaviour.modelOverride.title")}
            description={language.t("settings.agentBehaviour.modelOverride.description")}
          />
        </SettingsRow>

        <Show when={showVariant()}>
          <SettingsRow
            title={language.t("settings.agentBehaviour.variantOverride.title")}
            description={language.t("settings.agentBehaviour.variantOverride.description")}
          >
            <ThinkingSelectorBase
              variants={variants()}
              value={cfg().variant ?? undefined}
              onSelect={selectVariant}
              onClear={clearVariant}
              allowClear
              clearLabel={language.t("settings.providers.notSet")}
              placement="bottom-start"
              globalTrigger={false}
            />
          </SettingsRow>
        </Show>

        <SettingsRow
          title={language.t("settings.agentBehaviour.temperature.title")}
          description={language.t("settings.agentBehaviour.temperature.description")}
        >
          <TextField
            value={cfg().temperature?.toString() ?? ""}
            placeholder={language.t("common.default")}
            onChange={(val) => {
              const parsed = parseFloat(val)
              update({ temperature: isNaN(parsed) ? undefined : parsed })
            }}
          />
        </SettingsRow>

        <SettingsRow
          title={language.t("settings.agentBehaviour.topP.title")}
          description={language.t("settings.agentBehaviour.topP.description")}
        >
          <TextField
            value={cfg().top_p?.toString() ?? ""}
            placeholder={language.t("common.default")}
            onChange={(val) => {
              const parsed = parseFloat(val)
              update({ top_p: isNaN(parsed) ? undefined : parsed })
            }}
          />
        </SettingsRow>

        <SettingsRow
          title={language.t("settings.agentBehaviour.maxSteps.title")}
          description={language.t("settings.agentBehaviour.maxSteps.description")}
        >
          <TextField
            value={cfg().steps?.toString() ?? ""}
            placeholder={language.t("common.default")}
            onChange={(val) => {
              const parsed = parseInt(val, 10)
              update({ steps: isNaN(parsed) ? undefined : parsed })
            }}
          />
        </SettingsRow>

        <SettingsRow
          title={language.t("settings.agentBehaviour.hidden.title")}
          description={language.t("settings.agentBehaviour.hidden.description")}
        >
          <Switch
            checked={cfg().hidden ?? false}
            onChange={(val) => {
              // Send explicit `false` (not `undefined`) so deepMerge can overwrite a previously-saved `true`.
              update({ hidden: val })
              // Clear default_agent if hiding the current default (null = delete sentinel).
              if (val && config().default_agent === props.name) {
                updateConfig({ default_agent: null })
              }
            }}
            hideLabel
          >
            {language.t("settings.agentBehaviour.hidden.title")}
          </Switch>
        </SettingsRow>

        <SettingsRow
          title={language.t("settings.agentBehaviour.disable.title")}
          description={language.t("settings.agentBehaviour.disable.description")}
          last
        >
          <Switch
            checked={cfg().disable ?? false}
            onChange={(val) => {
              // Send explicit `false` (not `undefined`) so deepMerge can overwrite a previously-saved `true`.
              update({ disable: val })
              // Clear default_agent if disabling the current default (null = delete sentinel).
              if (val && config().default_agent === props.name) {
                updateConfig({ default_agent: null })
              }
            }}
            hideLabel
          >
            {language.t("settings.agentBehaviour.disable.title")}
          </Switch>
        </SettingsRow>
      </Card>

      <Show when={!native()}>
        <Card
          style={{
            "margin-bottom": "12px",
            padding: "0",
            overflow: "hidden",
            border: "1px solid var(--border-base, var(--vscode-panel-border))",
          }}
        >
          <div
            style={{
              padding: "14px 16px 12px",
              "border-bottom": "1px solid var(--border-weak-base, var(--vscode-panel-border))",
              background: "var(--bg-subtle-base, var(--vscode-editorWidget-background))",
            }}
          >
            <div data-slot="settings-row-label-title" style={{ "margin-bottom": "6px" }}>
              Per-Agent Permissions
            </div>
            <div
              style={{
                "font-size": "var(--aks-copilot-font-size-12)",
                color: "var(--text-weak-base, var(--vscode-descriptionForeground))",
                "line-height": "1.45",
              }}
            >
              These settings only apply to this custom agent. Change a dropdown from Default to create an override, or
              use Add path/Add command for tool-specific exceptions.
            </div>
          </div>
          <div style={{ padding: "0 16px 4px" }}>
            <PermissionEditor
              permissions={cfg().permission}
              rules={agent()?.permission}
              component="agent-permission-settings"
              inherited
              onChange={updatePermission}
            />
          </div>
        </Card>
      </Show>

      {/* Calculated permissions (read-only, collapsible) */}
      <Show when={agent()?.permission} keyed>
        {(rules) => (
          <PermissionRuleset
            agent={props.name}
            rules={rules}
            expanded={expanded()}
            onToggle={() => setExpanded((v) => !v)}
          />
        )}
      </Show>

      <div style={{ display: "flex", "justify-content": "flex-end" }}>
        <Button variant="ghost" onClick={props.onBack}>
          {language.t("settings.agentBehaviour.editMode.back")}
        </Button>
      </div>
    </div>
  )
}

export default ModeEditView
