import { Component, For, Show } from "solid-js"
import { Card } from "@aks-copilot/ui/card"
import { Select } from "@aks-copilot/ui/select"
import { Switch } from "@aks-copilot/ui/switch"
import { TextField } from "@aks-copilot/ui/text-field"
import { Tooltip } from "@aks-copilot/ui/tooltip"
import { parseModelString } from "../../../../src/shared/provider-model"
import { ModelSelectorBase } from "../shared/ModelSelector"
import { ThinkingSelectorBase } from "../shared/ThinkingSelector"
import SettingsRow from "./SettingsRow"
import { DEFAULT_SPEECH_TO_TEXT_MODEL } from "../../../../src/speech-to-text/models"
import { useModelsTab } from "./models-tab/use-models-tab"

const ModelsTab: Component = () => {
  const {
    config,
    features,
    updateConfig,
    language,
    handleModelSelect,
    smallModelValue,
    smallModelFallback,
    handleSmallModelChange,
    subagentModel,
    subagentVariants,
    subagentVariant,
    handleSubagentModelSelect,
    updateSubagentVariant,
    allAgents,
    handleModeModelSelect,
    handleAutocompleteModelSelect,
    customAutocompleteValue,
    handleCustomAutocomplete,
    speechOptions,
    speechOption,
    kiloReady,
    customSpeech,
    updateSpeech,
    autocompleteSelection,
    AUTOCOMPLETE_SELECTOR_MODELS,
  } = useModelsTab()

  return (
    <div>
      <Card>
        <SettingsRow
          title={language.t("settings.providers.defaultModel.title")}
          description={language.t("settings.providers.defaultModel.description")}
        >
          <ModelSelectorBase
            value={parseModelString(config().model ?? undefined)}
            onSelect={handleModelSelect("model")}
            placement="bottom-start"
            allowClear
            clearLabel={language.t("settings.providers.notSet")}
            label={language.t("settings.providers.defaultModel.title")}
            description={language.t("settings.providers.defaultModel.description")}
          />
        </SettingsRow>
        <SettingsRow
          title={language.t("settings.providers.smallModel.title")}
          description={language.t("settings.providers.smallModel.description")}
        >
          <TextField
            value={smallModelValue()}
            placeholder={smallModelFallback()}
            onChange={handleSmallModelChange}
            aria-label={language.t("settings.providers.smallModel.title")}
          />
        </SettingsRow>
        <SettingsRow
          title={language.t("settings.providers.subagentModel.title")}
          description={language.t("settings.providers.subagentModel.description")}
        >
          <div style={{ display: "flex", "flex-direction": "column", "align-items": "flex-end", gap: "8px" }}>
            <ModelSelectorBase
              value={subagentModel()}
              onSelect={handleSubagentModelSelect}
              placement="bottom-start"
              allowClear
              clearLabel={language.t("settings.providers.notSet")}
              label={language.t("settings.providers.subagentModel.title")}
              description={language.t("settings.providers.subagentModel.description")}
            />
            <Show when={subagentVariants().length > 0}>
              <ThinkingSelectorBase
                variants={subagentVariants()}
                value={subagentVariant()}
                onSelect={(value) => updateSubagentVariant(value)}
                onClear={() => updateSubagentVariant(null)}
                allowClear
                clearLabel={language.t("settings.providers.notSet")}
                placement="bottom-start"
                globalTrigger={false}
              />
            </Show>
          </div>
        </SettingsRow>
        <SettingsRow
          title={language.t("settings.context.compactionModel.title")}
          description={language.t("settings.context.compactionModel.description")}
        >
          <ModelSelectorBase
            value={parseModelString(config().agent?.compaction?.model ?? undefined)}
            onSelect={(providerID, modelID) =>
              updateConfig({
                agent: { compaction: { model: providerID && modelID ? `${providerID}/${modelID}` : null } },
              })
            }
            placement="bottom-start"
            allowClear
            clearLabel={language.t("settings.context.compactionModel.useChatModel")}
            label={language.t("settings.context.compactionModel.title")}
            description={language.t("settings.context.compactionModel.description")}
          />
        </SettingsRow>
        <SettingsRow
          title={language.t("settings.autocomplete.model.title")}
          description={language.t("settings.autocomplete.model.description")}
        >
          <div style={{ display: "flex", "flex-direction": "column", "align-items": "flex-end", gap: "8px" }}>
            <ModelSelectorBase
              value={autocompleteSelection()}
              onSelect={handleAutocompleteModelSelect}
              placement="bottom-start"
              models={AUTOCOMPLETE_SELECTOR_MODELS}
              favorites={false}
              allowClear
              clearLabel={language.t("settings.providers.notSet")}
              label={language.t("settings.autocomplete.model.title")}
              description={language.t("settings.autocomplete.model.description")}
            />
            <TextField
              value={customAutocompleteValue()}
              placeholder="provider/model"
              onChange={handleCustomAutocomplete}
              aria-label={language.t("settings.autocomplete.model.title")}
            />
          </div>
        </SettingsRow>
        <SettingsRow
          title={language.t("settings.models.speechToTextBaseUrl.title")}
          description={language.t("settings.models.speechToTextBaseUrl.description")}
        >
          <TextField
            value={config().experimental?.speech_to_text_base_url ?? ""}
            placeholder={language.t("settings.models.speechToTextBaseUrl.placeholder")}
            onChange={(value: string) => updateSpeech({ speech_to_text_base_url: value.trim() || null })}
          />
        </SettingsRow>
        <SettingsRow
          title={language.t("settings.models.speechToTextApiKey.title")}
          description={language.t("settings.models.speechToTextApiKey.description")}
        >
          <TextField
            type="password"
            value={config().experimental?.speech_to_text_api_key ?? ""}
            placeholder={language.t("settings.models.speechToTextApiKey.placeholder")}
            disabled={!customSpeech()}
            onChange={(value: string) => updateSpeech({ speech_to_text_api_key: value.trim() || null })}
          />
        </SettingsRow>
        <SettingsRow
          title={language.t("settings.models.speechToTextModel.title")}
          description={
            !features().speechToText
              ? language.t("settings.models.speechToText.remoteDescription")
              : customSpeech()
                ? language.t("settings.models.speechToTextModel.customDescription")
                : kiloReady()
                  ? language.t("settings.models.speechToTextModel.description")
                  : language.t("settings.models.speechToText.disabledDescription")
          }
        >
          <Show
            when={!customSpeech()}
            fallback={
              <TextField
                value={config().experimental?.speech_to_text_model ?? ""}
                placeholder={language.t("settings.models.speechToTextModel.customPlaceholder")}
                onChange={(value: string) => updateSpeech({ speech_to_text_model: value.trim() || null })}
              />
            }
          >
            <Tooltip
              value={language.t("settings.models.speechToText.disabledDescription")}
              placement="top"
              inactive={kiloReady()}
            >
              <Select
                options={speechOptions()}
                current={speechOption()}
                value={(item) => item.value}
                label={(item) => `${item.label} (${item.provider})`}
                onSelect={(item) =>
                  updateSpeech({ speech_to_text_model: item?.value ?? DEFAULT_SPEECH_TO_TEXT_MODEL.id })
                }
                variant="secondary"
                size="small"
                triggerVariant="settings"
                triggerProps={{
                  "aria-label": `${language.t("settings.models.speechToTextModel.title")}: ${speechOption()?.label}`,
                }}
                disabled={!kiloReady()}
                placeholder={DEFAULT_SPEECH_TO_TEXT_MODEL.label}
              />
            </Tooltip>
          </Show>
        </SettingsRow>
        <SettingsRow
          title={language.t("settings.models.hidePromptTraining.title")}
          description={language.t("settings.models.hidePromptTraining.description")}
          last
        >
          <Switch
            checked={config().hide_prompt_training_models === true}
            onChange={(checked: boolean) => updateConfig({ hide_prompt_training_models: checked })}
            hideLabel
          >
            {language.t("settings.models.hidePromptTraining.title")}
          </Switch>
        </SettingsRow>
      </Card>

      <h4 style={{ "margin-top": "24px", "margin-bottom": "8px" }}>{language.t("settings.providers.modeModels")}</h4>
      <Card>
        <For each={allAgents()}>
          {(agent, index) => (
            <SettingsRow
              title={agent.name.charAt(0).toUpperCase() + agent.name.slice(1)}
              last={index() === allAgents().length - 1}
            >
              <ModelSelectorBase
                value={parseModelString(config().agent?.[agent.name]?.model ?? undefined)}
                onSelect={handleModeModelSelect(agent.name)}
                placement="bottom-start"
                allowClear
                clearLabel={language.t("settings.providers.notSet")}
                label={`${language.t("settings.providers.modeModels")}: ${agent.name}`}
                description={language.t("settings.providers.modeModels.description")}
              />
            </SettingsRow>
          )}
        </For>
      </Card>
    </div>
  )
}

export default ModelsTab
