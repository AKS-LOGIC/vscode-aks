import { Show } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { Dialog } from "@aks-copilot/ui/dialog"
import { IconButton } from "@aks-copilot/ui/icon-button"
import { ProviderIcon } from "@aks-copilot/ui/provider-icon"
import { Select } from "@aks-copilot/ui/select"
import { TextField } from "@aks-copilot/ui/text-field"

import { configMessage } from "../../utils/open-config"
import { useCustomProviderForm } from "./custom-provider-dialog/use-custom-provider-form"
import { ModelsSection } from "./custom-provider-dialog/models-section"
import { HeadersSection } from "./custom-provider-dialog/headers-section"
import { MASKED_CUSTOM_PROVIDER_KEY, PACKAGE_OPTIONS, type CustomProviderDialogProps } from "./custom-provider-dialog/helpers"

export type { CustomProviderDialogProps } from "./custom-provider-dialog/helpers"

const CustomProviderDialog = (props: CustomProviderDialogProps) => {
  const ctx = useCustomProviderForm(props)
  const { language, vscode, editing, form, setForm, errors, apiTouched, setApiTouched, fetchCtx, goBack, save } = ctx

  return (
    <Dialog
      size="large"
      title={
        <IconButton
          tabIndex={-1}
          icon="arrow-left"
          variant="ghost"
          onClick={goBack}
          aria-label={language.t("common.goBack")}
        />
      }
      transition
    >
      <div
        style={{
          display: "flex",
          "flex-direction": "column",
          gap: "20px",
          padding: "0 16px 16px 16px",
          "overflow-y": "auto",
          flex: 1,
          width: "100%",
          "box-sizing": "border-box",
        }}
      >
        <div style={{ display: "flex", gap: "16px", "align-items": "center" }}>
          <ProviderIcon id="synthetic" width={20} height={20} />
          <div
            style={{ "font-size": "var(--aks-copilot-font-size-16)", "font-weight": "500", color: "var(--vscode-foreground)" }}
          >
            {editing() ? language.t("provider.custom.edit.title") : language.t("provider.custom.title")}
          </div>
        </div>

        <form onSubmit={save} style={{ display: "flex", "flex-direction": "column", gap: "20px" }}>
          <div style={{ display: "flex", "flex-direction": "column", gap: "10px" }}>
            <div style={{ "font-size": "var(--aks-copilot-font-size-14)", color: "var(--text-base)" }}>
              {language.t("provider.custom.description.prefix")}
              <a
                href="https://kilo.ai/docs/ai-providers#custom-provider"
                onClick={(e) => {
                  e.preventDefault()
                  vscode.postMessage({
                    type: "openExternal",
                    url: "https://kilo.ai/docs/ai-providers#custom-provider",
                  })
                }}
              >
                {language.t("provider.custom.description.link")}
              </a>
              {language.t("provider.custom.description.suffix")}
            </div>
            <Show when={editing()}>
              <div>
                <Button
                  type="button"
                  variant="secondary"
                  size="small"
                  icon="edit"
                  onClick={() => vscode.postMessage(configMessage("global", language.t))}
                >
                  {language.t("provider.custom.edit.advanced")}
                </Button>
              </div>
            </Show>
          </div>

          <div style={{ display: "flex", "flex-direction": "column", gap: "16px" }}>
            <TextField
              autofocus={!editing()}
              label={language.t("provider.custom.field.providerID.label")}
              placeholder={language.t("provider.custom.field.providerID.placeholder")}
              description={language.t("provider.custom.field.providerID.description")}
              value={form.providerID}
              onChange={(v) => setForm("providerID", v)}
              validationState={errors.providerID ? "invalid" : undefined}
              error={errors.providerID}
              disabled={editing()}
            />
            <TextField
              label={language.t("provider.custom.field.name.label")}
              placeholder={language.t("provider.custom.field.name.placeholder")}
              value={form.name}
              onChange={(v) => setForm("name", v)}
              validationState={errors.name ? "invalid" : undefined}
              error={errors.name}
            />
            <div style={{ display: "flex", "flex-direction": "column", gap: "4px" }}>
              <label
                style={{
                  "font-size": "var(--aks-copilot-font-size-12)",
                  "font-weight": "500",
                  color: "var(--text-weak-base)",
                }}
              >
                {language.t("provider.custom.field.package.label")}
              </label>
              <Select
                options={PACKAGE_OPTIONS}
                current={PACKAGE_OPTIONS.find((option) => option.value === form.npm)}
                value={(option) => option.value}
                label={(option) => option.label}
                onSelect={(option) => {
                  if (!option) return
                  setForm("npm", option.value)
                  fetchCtx.setFetchPackage(option.value)
                }}
                variant="secondary"
                triggerVariant="settings"
              />
            </div>
            <TextField
              label={language.t("provider.custom.field.baseURL.label")}
              placeholder={language.t("provider.custom.field.baseURL.placeholder")}
              value={form.baseURL}
              onChange={(v) => {
                setForm("baseURL", v)
                fetchCtx.setFetchURL(v)
              }}
              validationState={errors.baseURL ? "invalid" : undefined}
              error={errors.baseURL}
            />
            <TextField
              type="password"
              label={language.t("provider.custom.field.apiKey.label")}
              placeholder={language.t("provider.custom.field.apiKey.placeholder")}
              description={language.t("provider.custom.field.apiKey.description")}
              value={form.apiKey}
              onChange={(v) => {
                const key = !apiTouched() && form.apiKey === MASKED_CUSTOM_PROVIDER_KEY ? v.replace(/^\*+/, "") : v
                setApiTouched(true)
                setForm("apiKey", key)
                fetchCtx.setFetchKey(key)
              }}
            />
          </div>

          {/* Models */}
          <ModelsSection ctx={ctx} />

          {/* Headers */}
          <HeadersSection ctx={ctx} />

          <Button type="submit" size="large" variant="primary" disabled={form.saving}>
            {form.saving ? language.t("common.saving") : language.t("common.submit")}
          </Button>
        </form>
      </div>
    </Dialog>
  )
}

export default CustomProviderDialog
