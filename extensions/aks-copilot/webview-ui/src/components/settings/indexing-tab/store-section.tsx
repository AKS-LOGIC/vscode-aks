import { Show } from "solid-js"
import { Card } from "@aks-copilot/ui/card"
import { Select } from "@aks-copilot/ui/select"
import { TextField } from "@aks-copilot/ui/text-field"

import SettingsRow from "../SettingsRow"
import { stores } from "./constants"
import type { IndexingTabContext } from "./use-indexing-tab"

/** Vector store selection and store-specific fields. */
export function StoreSection(props: { ctx: IndexingTabContext }) {
  const {
    language,
    scope,
    vectorStore,
    storeValue,
    saveStoreField,
    setStoreDrafts,
    updateIndexing,
    description,
    tag,
  } = props.ctx

  return (
    <Card>
      <SettingsRow
        title={language.t("settings.indexing.vectorStore.title")}
        description={description(language.t("settings.indexing.vectorStore.description"), [["vectorStore"]])}
        tag={() => tag(scope(), [["vectorStore"]])}
      >
        <Select
          options={stores}
          current={stores.find((item) => item.value === vectorStore())}
          value={(item) => item.value}
          label={(item) => item.label}
          onSelect={(item) => updateIndexing({ vectorStore: item?.value as "lancedb" | "qdrant" | undefined })}
          variant="secondary"
          size="small"
          triggerVariant="settings"
        />
      </SettingsRow>
      <Show
        when={vectorStore() === "qdrant"}
        fallback={
          <SettingsRow
            title={language.t("settings.indexing.lancedbDirectory.title")}
            description={description(language.t("settings.indexing.lancedbDirectory.description"), [
              ["lancedb", "directory"],
            ])}
            tag={() => tag(scope(), [["lancedb", "directory"]])}
            last
          >
            <TextField
              value={storeValue("lancedb", "directory")}
              placeholder={language.t("settings.indexing.lancedbDirectory.placeholder")}
              onInput={(e: InputEvent) => {
                const target = e.currentTarget as HTMLInputElement
                setStoreDrafts((prev) => ({ ...prev, [`${scope()}.lancedb.directory`]: target.value }))
              }}
              onBlur={(e: FocusEvent) => {
                const target = e.currentTarget as HTMLInputElement
                saveStoreField("lancedb", "directory", target.value)
              }}
            />
          </SettingsRow>
        }
      >
        <>
          <SettingsRow
            title={language.t("settings.indexing.qdrantUrl.title")}
            description={description(language.t("settings.indexing.qdrantUrl.description"), [["qdrant", "url"]])}
            tag={() => tag(scope(), [["qdrant", "url"]])}
          >
            <TextField
              value={storeValue("qdrant", "url")}
              placeholder="http://localhost:6333"
              onInput={(e: InputEvent) => {
                const target = e.currentTarget as HTMLInputElement
                setStoreDrafts((prev) => ({ ...prev, [`${scope()}.qdrant.url`]: target.value }))
              }}
              onBlur={(e: FocusEvent) => {
                const target = e.currentTarget as HTMLInputElement
                saveStoreField("qdrant", "url", target.value)
              }}
            />
          </SettingsRow>
          <SettingsRow
            title={language.t("settings.indexing.qdrantApiKey.title")}
            description={description(language.t("settings.indexing.qdrantApiKey.description"), [["qdrant", "apiKey"]])}
            tag={() => tag(scope(), [["qdrant", "apiKey"]])}
            last
          >
            <TextField
              type="password"
              value={storeValue("qdrant", "apiKey")}
              placeholder={language.t("settings.indexing.qdrantApiKey.placeholder")}
              onInput={(e: InputEvent) => {
                const target = e.currentTarget as HTMLInputElement
                setStoreDrafts((prev) => ({ ...prev, [`${scope()}.qdrant.apiKey`]: target.value }))
              }}
              onBlur={(e: FocusEvent) => {
                const target = e.currentTarget as HTMLInputElement
                saveStoreField("qdrant", "apiKey", target.value)
              }}
            />
          </SettingsRow>
        </>
      </Show>
    </Card>
  )
}
