import { For } from "solid-js"
import { Card } from "@aks-copilot/ui/card"
import { TextField } from "@aks-copilot/ui/text-field"

import SettingsRow from "../SettingsRow"
import { tuning } from "./constants"
import type { IndexingTabContext } from "./use-indexing-tab"

/** File-extension filter and numeric tuning fields. */
export function ExtensionsSection(props: { ctx: IndexingTabContext }) {
  const {
    language,
    scope,
    extensionValue,
    extensionErrors,
    saveExtensions,
    setExtensionDrafts,
    tuningValue,
    setTuningDrafts,
    saveNumber,
    description,
    tag,
  } = props.ctx

  return (
    <Card>
      <SettingsRow
        title={language.t("settings.indexing.fileExtensions.title")}
        description={description(language.t("settings.indexing.fileExtensions.description"), [["fileExtensions"]])}
        tag={() => tag(scope(), [["fileExtensions"]])}
      >
        <TextField
          value={extensionValue()}
          error={extensionErrors()[scope()]}
          validationState={extensionErrors()[scope()] ? "invalid" : "valid"}
          placeholder=".php, .js, .css"
          onInput={(e: InputEvent) => {
            const target = e.currentTarget as HTMLInputElement
            setExtensionDrafts((prev) => ({ ...prev, [scope()]: target.value }))
          }}
          onBlur={(e: FocusEvent) => {
            const target = e.currentTarget as HTMLInputElement
            saveExtensions(target.value)
          }}
        />
      </SettingsRow>
      <For each={tuning}>
        {(item, index) => (
          <SettingsRow
            title={item.label}
            description={description(language.t("settings.indexing.tuning.description"), [[item.key]])}
            tag={() => tag(scope(), [[item.key]])}
            last={index() === tuning.length - 1}
          >
            <TextField
              value={tuningValue(item.key)}
              placeholder={item.placeholder}
              onInput={(e: InputEvent) => {
                const target = e.currentTarget as HTMLInputElement
                setTuningDrafts((prev) => ({ ...prev, [`${scope()}.${item.key}`]: target.value }))
              }}
              onBlur={(e: FocusEvent) => {
                const target = e.currentTarget as HTMLInputElement
                const integer = item.key !== "searchMinScore"
                const max = item.key === "searchMinScore" ? 1 : undefined
                saveNumber(item.key, target.value, { integer, min: 0, max })
              }}
            />
          </SettingsRow>
        )}
      </For>
    </Card>
  )
}
