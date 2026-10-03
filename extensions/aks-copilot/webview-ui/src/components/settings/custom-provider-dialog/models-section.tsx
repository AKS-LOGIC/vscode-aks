import { For, Show } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { Spinner } from "@aks-copilot/ui/spinner"
import { TextField } from "@aks-copilot/ui/text-field"

import { ModelCard } from "../CustomProviderModelCard"
import type { CustomProviderFormContext } from "./use-custom-provider-form"

/** Models editor plus the fetched-models picker. */
export function ModelsSection(props: { ctx: CustomProviderFormContext }) {
  const { language, form, setForm, errors, fetchCtx, addModel, removeModel, toggleAllReasoning, toggleAllImages } =
    props.ctx
  const {
    fetching,
    fetchError,
    fetchStatus,
    fetchedModels,
    search,
    setSearch,
    debouncedSearch,
    filtered,
    selected,
    toggleModel,
    selectAll,
    deselectAll,
    count,
    addSelected,
    cancelFetch,
  } = fetchCtx

  return (
    <div style={{ display: "flex", "flex-direction": "column", gap: "12px" }}>
      <div
        style={{
          display: "flex",
          "justify-content": "space-between",
          "align-items": "center",
          "flex-wrap": "wrap",
          gap: "8px",
        }}
      >
        <div style={{ display: "flex", "align-items": "center", gap: "8px" }}>
          <label
            style={{
              "font-size": "var(--aks-copilot-font-size-12)",
              "font-weight": "500",
              color: "var(--text-weak-base)",
            }}
          >
            {language.t("provider.custom.models.label")}
          </label>
          <Show when={fetching()}>
            <Spinner style={{ width: "12px", height: "12px" }} />
          </Show>
        </div>
        <div style={{ display: "flex", gap: "8px", "align-items": "center", "flex-wrap": "wrap" }}>
          <Button type="button" size="small" variant="ghost" onClick={toggleAllReasoning} disabled={form.models.length === 0}>
            {language.t("provider.custom.models.toggleReasoning")}
          </Button>
          <Button type="button" size="small" variant="ghost" onClick={toggleAllImages} disabled={form.models.length === 0}>
            {language.t("provider.custom.models.toggleImages")}
          </Button>
        </div>
      </div>
      <For each={form.models}>
        {(m, i) => (
          <ModelCard
            m={m}
            errors={errors.models[i()] ?? {}}
            t={language.t}
            canRemove={form.models.length > 1}
            onChangeId={(v) => setForm("models", i(), "id", v)}
            onChangeName={(v) => setForm("models", i(), "name", v)}
            onChangeReasoning={(v) => setForm("models", i(), "reasoning", v)}
            onChangeSupportsImages={(v) => setForm("models", i(), "supportsImages", v)}
            onRemove={() => removeModel(i())}
          />
        )}
      </For>
      <Button type="button" size="small" variant="ghost" icon="plus-small" onClick={addModel}>
        {language.t("provider.custom.models.add")}
      </Button>

      {/* Fetch error */}
      <Show when={fetchError()}>
        {(err) => (
          <span style={{ "font-size": "var(--aks-copilot-font-size-12)", color: "var(--vscode-errorForeground, #f14c4c)" }}>
            {err()}
          </span>
        )}
      </Show>

      {/* Fetch status (success/info messages) */}
      <Show when={!fetchError() && fetchStatus()}>
        {(status) => (
          <span
            style={{
              "font-size": "var(--aks-copilot-font-size-12)",
              color: "var(--text-weak-base, var(--vscode-descriptionForeground))",
            }}
          >
            {status()}
          </span>
        )}
      </Show>

      {/* Model selection picker */}
      <Show when={fetchedModels()}>
        {(models) => (
          <div
            style={{
              border: "1px solid var(--border-weak-base, var(--vscode-panel-border))",
              "border-radius": "6px",
              padding: "12px",
              display: "flex",
              "flex-direction": "column",
              gap: "8px",
            }}
          >
            {/* Header with count + toggle */}
            <div style={{ display: "flex", "justify-content": "space-between", "align-items": "center" }}>
              <span
                style={{
                  "font-size": "var(--aks-copilot-font-size-12)",
                  "font-weight": "500",
                  color: "var(--text-weak-base)",
                }}
              >
                <Show
                  when={debouncedSearch()}
                  fallback={language.t("provider.custom.models.fetch.found", { count: String(models().length) })}
                >
                  {language.t("provider.custom.models.fetch.showing", {
                    shown: String(filtered().length),
                    total: String(models().length),
                  })}
                </Show>
              </span>
              <div style={{ display: "flex", gap: "8px" }}>
                <Button type="button" size="small" variant="ghost" onClick={selectAll}>
                  {language.t("provider.custom.models.fetch.selectAll")}
                </Button>
                <Button type="button" size="small" variant="ghost" onClick={deselectAll}>
                  {language.t("provider.custom.models.fetch.deselectAll")}
                </Button>
              </div>
            </div>

            {/* Search */}
            <Show when={models().length > 10}>
              <TextField
                label={language.t("provider.custom.models.fetch.search")}
                hideLabel
                placeholder={language.t("provider.custom.models.fetch.search")}
                value={search()}
                onChange={setSearch}
              />
            </Show>

            {/* Model list */}
            <div
              style={{
                "max-height": "200px",
                "overflow-y": "auto",
                display: "flex",
                "flex-direction": "column",
                gap: "2px",
              }}
            >
              <For each={filtered()}>
                {(m) => (
                  <label
                    style={{
                      display: "flex",
                      "align-items": "center",
                      gap: "8px",
                      padding: "4px 2px",
                      cursor: "pointer",
                      "font-size": "var(--aks-copilot-font-size-13)",
                      color: "var(--text-base, var(--vscode-foreground))",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={selected().has(m.id)}
                      onChange={() => toggleModel(m.id)}
                      style={{ cursor: "pointer" }}
                    />
                    {m.id}
                  </label>
                )}
              </For>
            </div>

            {/* Actions */}
            <div style={{ display: "flex", gap: "8px", "margin-top": "4px" }}>
              <Button type="button" size="small" variant="primary" onClick={addSelected} disabled={count() === 0}>
                {language.t("provider.custom.models.fetch.add", { count: String(count()) })}
              </Button>
              <Button type="button" size="small" variant="ghost" onClick={cancelFetch}>
                {language.t("common.cancel")}
              </Button>
            </div>
          </div>
        )}
      </Show>
    </div>
  )
}
