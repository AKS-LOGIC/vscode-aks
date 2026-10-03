import { Card } from "@aks-copilot/ui/card"
import { Select } from "@aks-copilot/ui/select"
import { Switch } from "@aks-copilot/ui/switch"

import { formatIndexingLabel } from "../../../context/indexing"
import SettingsRow from "../SettingsRow"
import { ScopeRows } from "./scope-rows"
import { ProviderSection } from "./provider-section"
import { StoreSection } from "./store-section"
import { ExtensionsSection } from "./extensions-section"
import type { IndexingTabContext } from "./use-indexing-tab"

/** Indexing settings body. Remounted on scope change by the parent. */
export function IndexingTabContent(props: { ctx: IndexingTabContext }) {
  const {
    language,
    settings,
    updateSetting,
    vscode,
    indexing,
    scope,
    changeScope,
    enabled,
    inherited,
    consent,
    projects,
    project,
    tag,
    saveConsent,
    saveEnabled,
  } = props.ctx

  return (
    <div style={{ display: "flex", "flex-direction": "column", gap: "16px" }}>
      <Card>
        <SettingsRow title="Project" description={project()?.root ?? "Select a project for indexing consent."}>
          <Select
            options={projects()}
            current={project()}
            value={(item) => item.id}
            label={(item) => `${item.label} - ${item.root}`}
            onSelect={(item) => item && vscode.postMessage({ type: "requestIndexingSettings", projectId: item.id })}
            variant="secondary"
            size="small"
            triggerVariant="settings"
            placeholder="Select a project"
          />
        </SettingsRow>
        <SettingsRow title={language.t("settings.indexing.status.title")} description={indexing.status().message}>
          <span class={`indexing-status-badge indexing-status-badge--${indexing.tone()}`}>
            {formatIndexingLabel(indexing.status())}
          </span>
        </SettingsRow>
        <SettingsRow
          title={language.t("settings.indexing.enable.title")}
          description={language.t("settings.indexing.enable.description")}
        >
          <Switch checked={consent()} onChange={saveConsent} hideLabel>
            {language.t("settings.indexing.enable.title")}
          </Switch>
        </SettingsRow>
        <ScopeRows
          scope={scope()}
          enabled={enabled()}
          inherited={inherited()}
          t={language.t}
          tag={() => tag(scope(), [["enabled"]])}
          onScope={changeScope}
          onEnabled={saveEnabled}
        />
        <SettingsRow
          title={language.t("settings.indexing.showButton.title")}
          description={language.t("settings.indexing.showButton.description")}
          last
        >
          <Switch
            checked={Boolean(settings()["indexing.showButtonWhenDisabled"] ?? true)}
            onChange={(checked) => updateSetting("indexing.showButtonWhenDisabled", checked)}
            hideLabel
          >
            {language.t("settings.indexing.showButton.title")}
          </Switch>
        </SettingsRow>
      </Card>

      <ProviderSection ctx={props.ctx} />
      <StoreSection ctx={props.ctx} />
      <ExtensionsSection ctx={props.ctx} />
    </div>
  )
}
