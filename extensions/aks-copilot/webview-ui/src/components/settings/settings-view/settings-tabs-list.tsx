import { Show } from "solid-js"
import { Icon } from "@aks-copilot/ui/icon"
import { Tabs } from "@aks-copilot/ui/tabs"

/** Vertical settings tab triggers. */
export function SettingsTabsList(props: {
  language: { t: (key: string) => string }
  indexing: boolean
  sandboxing: boolean
  agentManagerSettings?: boolean
}) {
  const language = props.language
  return (
    <Tabs.List>
      <Tabs.Trigger value="models" aria-label={language.t("settings.models.title")}>
        <Icon name="models" />
        <span class="label">{language.t("settings.models.title")}</span>
      </Tabs.Trigger>
      <Tabs.Trigger value="providers" aria-label={language.t("settings.providers.title")}>
        <Icon name="providers" />
        <span class="label">{language.t("settings.providers.title")}</span>
      </Tabs.Trigger>
      <Tabs.Trigger value="agentBehaviour" aria-label={language.t("settings.agentBehaviour.title")}>
        <Icon name="brain" />
        <span class="label">{language.t("settings.agentBehaviour.title")}</span>
      </Tabs.Trigger>
      <Tabs.Trigger value="autoApprove" aria-label={language.t("settings.autoApprove.title")}>
        <Icon name="checklist" />
        <span class="label">{language.t("settings.autoApprove.title")}</span>
      </Tabs.Trigger>
      <Show when={props.agentManagerSettings}>
        <Tabs.Trigger value="agentManager" aria-label={language.t("agentManager.settings.title")}>
          <Icon name="settings-gear" />
          <span class="label">{language.t("agentManager.settings.title")}</span>
        </Tabs.Trigger>
      </Show>
      <Tabs.Trigger value="browser" aria-label={language.t("settings.webTools.title")}>
        <Icon name="window-cursor" />
        <span class="label">{language.t("settings.webTools.title")}</span>
      </Tabs.Trigger>
      <Tabs.Trigger value="checkpoints" aria-label={language.t("settings.checkpoints.title")}>
        <Icon name="branch" />
        <span class="label">{language.t("settings.checkpoints.title")}</span>
      </Tabs.Trigger>
      <Tabs.Trigger value="display" aria-label={language.t("settings.display.title")}>
        <Icon name="eye" />
        <span class="label">{language.t("settings.display.title")}</span>
      </Tabs.Trigger>
      <Tabs.Trigger value="autocomplete" aria-label={language.t("settings.autocomplete.title")}>
        <Icon name="code-lines" />
        <span class="label">{language.t("settings.autocomplete.title")}</span>
      </Tabs.Trigger>
      <Tabs.Trigger value="notifications" aria-label={language.t("settings.notifications.title")}>
        <Icon name="circle-check" />
        <span class="label">{language.t("settings.notifications.title")}</span>
      </Tabs.Trigger>
      <Tabs.Trigger value="context" aria-label={language.t("settings.context.title")}>
        <Icon name="server" />
        <span class="label">{language.t("settings.context.title")}</span>
      </Tabs.Trigger>

      <Tabs.Trigger value="commitMessage" aria-label={language.t("settings.commitMessage.title")}>
        <Icon name="edit" />
        <span class="label">{language.t("settings.commitMessage.title")}</span>
      </Tabs.Trigger>
      <Show when={props.indexing}>
        <Tabs.Trigger value="indexing" aria-label={language.t("settings.indexing.title")}>
          <Icon name="database" />
          <span class="label">{language.t("settings.indexing.title")}</span>
        </Tabs.Trigger>
      </Show>
      <Tabs.Trigger value="experimental" aria-label={language.t("settings.experimental.title")}>
        <Icon name="settings-gear" />
        <span class="label">{language.t("settings.experimental.title")}</span>
      </Tabs.Trigger>
      <Show when={props.sandboxing}>
        <Tabs.Trigger value="sandboxing" aria-label={language.t("settings.sandboxing.title")}>
          <Icon name="shield" />
          <span class="label">{language.t("settings.sandboxing.title")}</span>
        </Tabs.Trigger>
      </Show>
      <Tabs.Trigger value="language" aria-label={language.t("settings.language.title")}>
        <Icon name="speech-bubble" />
        <span class="label">{language.t("settings.language.title")}</span>
      </Tabs.Trigger>
      <Tabs.Trigger value="aboutaks-copilot" aria-label={language.t("settings.aboutaks-copilot.title")}>
        <Icon name="help" />
        <span class="label">{language.t("settings.aboutaks-copilot.title")}</span>
      </Tabs.Trigger>
    </Tabs.List>
  )
}
