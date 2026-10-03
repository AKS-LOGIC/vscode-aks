import { For, Show } from "solid-js"
import { Card } from "@aks-copilot/ui/card"
import { Select } from "@aks-copilot/ui/select"
import { TextField } from "@aks-copilot/ui/text-field"

import SettingsRow from "../SettingsRow"
import { allProviders } from "./constants"
import type { IndexingTabContext } from "./use-indexing-tab"

/** Provider selection and provider-specific credential fields. */
export function ProviderSection(props: { ctx: IndexingTabContext }) {
  const {
    language,
    scope,
    cfg,
    kiloModels,
    kiloValue,
    kiloDefault,
    kiloAvailable,
    staleKiloModel,
    selectedProvider,
    providers,
    fields,
    providerFields,
    updateIndexing,
    saveProvider,
    saveModel,
    description,
    tag,
    providerValue,
    saveProviderField,
    setProviderDrafts,
    saveNumber,
  } = props.ctx

  return (
    <Card>
      <SettingsRow
        title={language.t("settings.indexing.provider.title")}
        description={description(language.t("settings.indexing.provider.description"), [["provider"]])}
        tag={() => tag(scope(), [["provider"]])}
      >
        <Select
          options={providers()}
          current={providers().find((item) => item.value === selectedProvider())}
          value={(item) => item.value}
          label={(item) => item.label}
          onSelect={(item) => saveProvider(item?.value)}
          variant="secondary"
          size="small"
          triggerVariant="settings"
          placeholder={language.t("settings.providers.notSet")}
        />
      </SettingsRow>
      <Show when={selectedProvider() === "kilo"}>
        <Show when={kiloModels().length > 0}>
          <SettingsRow
            title={language.t("settings.indexing.kiloModel.title")}
            description={description(language.t("settings.indexing.kiloModel.description"), [["model"]])}
            tag={() => tag(scope(), [["model"]])}
          >
            <Select
              options={kiloModels()}
              current={kiloModels().find((item) => item.value === kiloValue())}
              value={(item) => item.value}
              label={(item) => item.label}
              onSelect={(item) => updateIndexing({ model: item?.value ?? kiloDefault(), dimension: null })}
              variant="secondary"
              size="small"
              triggerVariant="settings"
              placeholder="Select a model"
            />
          </SettingsRow>
        </Show>
      </Show>
      <Show when={selectedProvider() !== "kilo"}>
        <SettingsRow
          title={language.t("settings.indexing.model.title")}
          description={description(language.t("settings.indexing.model.description"), [["model"]])}
          tag={() => tag(scope(), [["model"]])}
        >
          <TextField value={cfg().model ?? ""} placeholder="Enter model ID" onChange={saveModel} />
        </SettingsRow>
      </Show>
      <SettingsRow
        title={language.t("settings.indexing.dimension.title")}
        description={
          selectedProvider() === "kilo"
            ? language.t("settings.indexing.dimension.description")
            : description(language.t("settings.indexing.dimension.description"), [["dimension"]])
        }
        tag={() => (selectedProvider() === "kilo" ? undefined : tag(scope(), [["dimension"]]))}
        last={!selectedProvider() || (fields().length === 0 && !(selectedProvider() === "kilo" && !kiloAvailable()))}
      >
        <TextField
          value={
            staleKiloModel() || cfg().dimension === undefined || cfg().dimension === null ? "" : String(cfg().dimension)
          }
          placeholder={
            selectedProvider() === "kilo"
              ? "Provided by aks_copilot"
              : language.t("settings.indexing.dimension.placeholder")
          }
          disabled={selectedProvider() === "kilo"}
          onChange={(value) => saveNumber("dimension", value, { integer: true, min: 1 })}
        />
      </SettingsRow>
      <Show when={selectedProvider() === "kilo" && !kiloAvailable()}>
        <SettingsRow
          title={language.t("settings.indexing.kiloSignIn.title")}
          description={language.t("settings.indexing.kiloSignIn.description")}
          last
        >
          <span />
        </SettingsRow>
      </Show>
      <Show when={fields().length > 0 ? selectedProvider() : undefined} keyed>
        {(group) => {
          const groupFields = providerFields(group)
          const name = allProviders.find((item) => item.value === group)?.label ?? group
          return (
            <For each={groupFields}>
              {(field, index) => (
                <SettingsRow
                  title={`${name} ${field.label}`}
                  description={description(language.t("settings.indexing.providerField.description"), [
                    [group, field.key],
                  ])}
                  tag={() => tag(scope(), [[group, field.key]])}
                  last={index() === groupFields.length - 1}
                >
                  <TextField
                    type={field.key === "apiKey" ? "password" : undefined}
                    value={providerValue(group, field.key)}
                    placeholder={field.placeholder}
                    onInput={(e: InputEvent) => {
                      const target = e.currentTarget as HTMLInputElement
                      setProviderDrafts((prev) => ({ ...prev, [`${scope()}.${group}.${field.key}`]: target.value }))
                    }}
                    onBlur={(e: FocusEvent) => {
                      const target = e.currentTarget as HTMLInputElement
                      saveProviderField(group, field.key, target.value)
                    }}
                  />
                </SettingsRow>
              )}
            </For>
          )
        }}
      </Show>
    </Card>
  )
}
