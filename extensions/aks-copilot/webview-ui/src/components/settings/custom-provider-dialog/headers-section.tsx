import { For } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { IconButton } from "@aks-copilot/ui/icon-button"
import { TextField } from "@aks-copilot/ui/text-field"

import type { CustomProviderFormContext } from "./use-custom-provider-form"

/** Custom headers editor. */
export function HeadersSection(props: { ctx: CustomProviderFormContext }) {
  const { language, form, setForm, errors, addHeader, removeHeader } = props.ctx
  return (
    <div style={{ display: "flex", "flex-direction": "column", gap: "12px" }}>
      <label
        style={{ "font-size": "var(--aks-copilot-font-size-12)", "font-weight": "500", color: "var(--text-weak-base)" }}
      >
        {language.t("provider.custom.headers.label")}
      </label>
      <For each={form.headers}>
        {(h, i) => (
          <div style={{ display: "flex", gap: "8px", "align-items": "start" }}>
            <div style={{ flex: 1 }}>
              <TextField
                label={language.t("provider.custom.headers.key.label")}
                hideLabel
                placeholder={language.t("provider.custom.headers.key.placeholder")}
                value={h.key}
                onChange={(v) => setForm("headers", i(), "key", v)}
                validationState={errors.headers[i()]?.key ? "invalid" : undefined}
                error={errors.headers[i()]?.key}
              />
            </div>
            <div style={{ flex: 1 }}>
              <TextField
                label={language.t("provider.custom.headers.value.label")}
                hideLabel
                placeholder={language.t("provider.custom.headers.value.placeholder")}
                value={h.value}
                onChange={(v) => setForm("headers", i(), "value", v)}
                validationState={errors.headers[i()]?.value ? "invalid" : undefined}
                error={errors.headers[i()]?.value}
              />
            </div>
            <IconButton
              type="button"
              icon="trash"
              variant="ghost"
              onClick={() => removeHeader(i())}
              disabled={form.headers.length <= 1}
              aria-label={language.t("provider.custom.headers.remove")}
              style={{ "margin-top": "6px" }}
            />
          </div>
        )}
      </For>
      <Button type="button" size="small" variant="ghost" icon="plus-small" onClick={addHeader}>
        {language.t("provider.custom.headers.add")}
      </Button>
    </div>
  )
}
