import { Component } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { Switch } from "@aks-copilot/ui/switch"

import SettingsRow from "../SettingsRow"
import type { IndexingScope } from "../indexing-tab-state"

/** Config scope switcher plus the scope-derived enable switch. */
export const ScopeRows: Component<{
  scope: IndexingScope
  enabled: boolean
  inherited: boolean
  t: (key: string) => string
  tag: () => string | undefined
  onScope: (next: IndexingScope) => void
  onEnabled: (next: boolean) => void
}> = (props) => {
  const scope = () => props.scope
  const language = { t: props.t }
  const enabled = () => props.enabled
  const inherited = () => props.inherited
  const changeScope = props.onScope
  const saveEnabled = props.onEnabled
  const tag = props.tag
  return (
    <>
      <SettingsRow
        title="Configuration scope"
        description={
          scope() === "global"
            ? language.t("settings.indexing.globalEnable.description")
            : language.t("settings.indexing.projectEnable.description")
        }
      >
        <div style={{ display: "flex", gap: "8px" }}>
          <Button
            variant={scope() === "global" ? "primary" : "secondary"}
            size="small"
            onClick={() => changeScope("global")}
          >
            {language.t("settings.config.scope.global")}
          </Button>
          <Button
            variant={scope() === "project" ? "primary" : "secondary"}
            size="small"
            onClick={() => changeScope("project")}
          >
            {language.t("settings.config.scope.local")}
          </Button>
        </div>
      </SettingsRow>
      <SettingsRow
        title={
          scope() === "global"
            ? language.t("settings.indexing.globalEnable.title")
            : language.t("settings.indexing.projectEnable.title")
        }
        description={
          inherited()
            ? `Inherited from global config (${enabled() ? "on" : "off"}) until a project value is saved.`
            : language.t("settings.indexing.enable.description")
        }
        tag={tag}
      >
        <Switch checked={enabled()} onChange={saveEnabled} hideLabel>
          {scope() === "global"
            ? language.t("settings.indexing.globalEnable.title")
            : language.t("settings.indexing.projectEnable.title")}
        </Switch>
      </SettingsRow>
    </>
  )
}
