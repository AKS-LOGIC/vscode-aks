import { Show } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { Icon } from "@aks-copilot/ui/icon"

interface SaveBarError {
  message: string
  details?: string
}

/** Bottom save bar shown when there are unsaved config changes. */
export function SettingsSaveBar(props: {
  language: { t: (key: string) => string }
  dirty: boolean
  error: SaveBarError | undefined
  saving: boolean
  errorExpanded: boolean
  onToggleError: () => void
  onDiscard: () => void
  onSave: () => void
}) {
  const language = props.language
  return (
    <Show when={props.dirty}>
      <div class="settings-save-bar-wrap">
        <Show when={props.error}>
          {(err) => (
            <div class="settings-save-bar-error">
              <div
                class="settings-save-bar-error-header"
                onClick={props.onToggleError}
                role="button"
                aria-expanded={props.errorExpanded}
              >
                <span
                  class={`settings-save-bar-error-chevron${
                    props.errorExpanded ? " settings-save-bar-error-chevron-expanded" : ""
                  }`}
                >
                  <Icon name="chevron-right" size="small" />
                </span>
                <span class="settings-save-bar-error-title">
                  {language.t("settings.saveBar.saveFailed")}:{" "}
                  <span class="settings-save-bar-error-firstline">{err().message}</span>
                </span>
              </div>
              <Show when={props.errorExpanded}>
                <pre class="settings-save-bar-error-details">{err().details ?? err().message}</pre>
              </Show>
            </div>
          )}
        </Show>
        <div class="settings-save-bar">
          <span class="settings-save-bar-label">{language.t("settings.saveBar.unsavedChanges")}</span>
          <Button variant="ghost" size="small" onClick={props.onDiscard} disabled={props.saving}>
            {language.t("settings.saveBar.discard")}
          </Button>
          <Button variant="primary" size="small" onClick={props.onSave} disabled={props.saving}>
            {props.saving ? language.t("settings.saveBar.saving") : language.t("settings.saveBar.save")}
          </Button>
        </div>
      </div>
    </Show>
  )
}
