import { For, Match, Show, Switch, createMemo, createSignal } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { Select } from "@aks-copilot/ui/select"
import { TextField } from "@aks-copilot/ui/text-field"
import { createStore } from "solid-js/store"

import {
  ATOMIC_CHAT_PROVIDER_KEY,
  isLocalProviderOptionalApiKey,
  LOCAL_PROVIDER_API_KEY_PLACEHOLDER,
} from "../../../utils/local-providers"
import { visible } from "./logic"
import type { ProviderConnectContext } from "./use-provider-connect"

/** API-key / credentials entry view. */
export function ApiView(props: { ctx: ProviderConnectContext }) {
  const {
    language,
    state,
    setState,
    name,
    method,
    bedrockKeys,
    vertexCredentials,
    promptLabel,
    promptPlaceholder,
    optionText,
    optional,
    connect,
    back,
    openExternal,
  } = props.ctx
  const providerID = props.ctx.props.providerID

  const [value, setValue] = createSignal("")
  const [fields, setFields] = createStore<Record<string, string>>({})
  const prompts = createMemo(() => method()?.prompts?.filter((prompt) => visible(prompt, fields)) ?? [])
  const apiKeyOptional = () => isLocalProviderOptionalApiKey(providerID)

  function apiKeyDescription() {
    if (bedrockKeys()) {
      return language.t("provider.connect.bedrock.description")
    }
    if (vertexCredentials()) {
      return language.t("provider.connect.vertex.description")
    }
    if (providerID === ATOMIC_CHAT_PROVIDER_KEY) {
      return language.t("provider.connect.atomicChat.description")
    }
    if (apiKeyOptional()) {
      return language.t("provider.connect.apiKey.description.local", { provider: name() })
    }
    return language.t("provider.connect.apiKey.description", { provider: name() })
  }

  function apiKeyLabel() {
    if (bedrockKeys()) {
      return language.t("provider.connect.bedrock.accessKeyId.label")
    }
    if (vertexCredentials()) {
      return language.t("provider.connect.vertex.credentials.label")
    }
    if (apiKeyOptional()) {
      return language.t("provider.connect.apiKey.label.optional", { provider: name() })
    }
    return language.t("provider.connect.apiKey.label", { provider: name() })
  }

  function apiKeyRequired() {
    if (bedrockKeys()) return language.t("provider.connect.bedrock.accessKeyId.required")
    if (vertexCredentials()) return language.t("provider.connect.vertex.credentials.required")
    return language.t("provider.connect.apiKey.required")
  }

  function submit(e: SubmitEvent) {
    e.preventDefault()
    const trimmed = value().trim()
    const apiKey = trimmed || (apiKeyOptional() ? LOCAL_PROVIDER_API_KEY_PLACEHOLDER : "")
    if (!apiKey) {
      setState({ ...state, error: apiKeyRequired(), field: "apiKey" })
      return
    }
    const serviceAccount = (() => {
      if (!vertexCredentials()) return undefined
      try {
        const parsed = JSON.parse(apiKey) as Record<string, unknown>
        if (parsed.type !== "service_account") return undefined
        if (typeof parsed.client_email !== "string" || !parsed.client_email.trim()) return undefined
        if (typeof parsed.private_key !== "string" || !parsed.private_key.trim()) return undefined
        return parsed
      } catch {
        return undefined
      }
    })()
    if (vertexCredentials() && !serviceAccount) {
      setState({ ...state, error: language.t("provider.connect.vertex.credentials.invalid"), field: "apiKey" })
      return
    }
    const metadata: Record<string, string> = {}
    for (const prompt of prompts()) {
      const field = (fields[prompt.key] ?? "").trim()
      if (!field && !optional(prompt)) {
        setState({
          ...state,
          error: language.t("provider.connect.prompt.required", { field: promptLabel(prompt) }),
          field: prompt.key,
        })
        return
      }
      if (!field) continue
      metadata[prompt.key] = field
    }
    if (
      vertexCredentials() &&
      !metadata.project &&
      !(typeof serviceAccount?.project_id === "string" && serviceAccount.project_id.trim())
    ) {
      setState({
        ...state,
        error: language.t("provider.connect.vertex.project.required"),
        field: "project",
      })
      return
    }
    if (bedrockKeys()) metadata.authType = "accessKey"
    if (vertexCredentials()) metadata.authType = "serviceAccount"
    connect(apiKey, Object.keys(metadata).length > 0 ? metadata : undefined)
  }

  return (
    <form class="dialog-confirm-body" style={{ display: "flex", "flex-direction": "column", gap: "16px" }} onSubmit={submit}>
      <div class="provider-connect-body">{apiKeyDescription()}</div>
      <TextField
        autofocus
        type={vertexCredentials() ? "text" : "password"}
        multiline={vertexCredentials()}
        style={{
          "max-height": vertexCredentials() ? "min(240px, 35vh)" : undefined,
          "overflow-y": vertexCredentials() ? "auto" : undefined,
        }}
        autocomplete="off"
        spellcheck={false}
        label={apiKeyLabel()}
        placeholder={
          bedrockKeys()
            ? language.t("provider.connect.bedrock.accessKeyId.placeholder")
            : vertexCredentials()
              ? language.t("provider.connect.vertex.credentials.placeholder")
              : apiKeyOptional()
                ? language.t("provider.connect.apiKey.placeholder.optional")
                : language.t("provider.connect.apiKey.placeholder")
        }
        value={value()}
        onChange={setValue}
        validationState={state.field === "apiKey" ? "invalid" : undefined}
        error={state.field === "apiKey" ? state.error : undefined}
      />
      <For each={prompts()}>
        {(prompt) => (
          <Switch>
            <Match when={prompt.type === "text"}>
              <TextField
                type={bedrockKeys() && ["secretAccessKey", "sessionToken"].includes(prompt.key) ? "password" : "text"}
                autocomplete="off"
                spellcheck={false}
                label={promptLabel(prompt)}
                placeholder={promptPlaceholder(prompt)}
                value={fields[prompt.key] ?? ""}
                onChange={(next) => setFields(prompt.key, next)}
                validationState={state.field === prompt.key ? "invalid" : undefined}
                error={state.field === prompt.key ? state.error : undefined}
              />
            </Match>
            <Match when={prompt.type === "select"}>
              <div style={{ display: "flex", "flex-direction": "column", gap: "4px" }}>
                <label
                  style={{
                    "font-size": "var(--aks-copilot-font-size-12)",
                    "font-weight": "500",
                    color: "var(--text-weak-base)",
                  }}
                >
                  {promptLabel(prompt)}
                </label>
                <Select
                  options={prompt.type === "select" ? prompt.options : []}
                  current={
                    prompt.type === "select" ? prompt.options.find((item) => item.value === fields[prompt.key]) : undefined
                  }
                  value={(item) => item.value}
                  label={(item) => optionText(prompt, item)}
                  onSelect={(item) => setFields(prompt.key, item?.value ?? "")}
                  variant="secondary"
                  size="small"
                  triggerVariant="settings"
                />
                <Show when={state.field === prompt.key && state.error}>
                  <span style={{ "font-size": "var(--aks-copilot-font-size-12)", color: "var(--vscode-errorForeground)" }}>
                    {state.error}
                  </span>
                </Show>
              </div>
            </Match>
          </Switch>
        )}
      </For>
      <Show when={state.error && !state.field}>
        <div style={{ color: "var(--vscode-errorForeground)", "font-size": "var(--aks-copilot-font-size-13)" }}>
          {state.error}
        </div>
      </Show>
      <div class="dialog-confirm-actions provider-connect-actions">
        <div class="provider-connect-byok">
          {language.t("provider.connect.kiloGateway.byok.prefix")}
          <a
            href="https://blog.kilo.ai/p/aks-copilot-gateway-now-supports-byok-20-providers"
            onClick={(e) => {
              e.preventDefault()
              openExternal("https://blog.kilo.ai/p/aks-copilot-gateway-now-supports-byok-20-providers")
            }}
            class="provider-connect-byok-link"
          >
            {language.t("provider.connect.kiloGateway.byok.link")}
          </a>
          {language.t("provider.connect.kiloGateway.byok.suffix")}
        </div>
        <Button variant="ghost" size="large" type="button" onClick={back}>
          {language.t("common.goBack")}
        </Button>
        <Button variant="primary" size="large" type="submit" disabled={state.phase === "connecting"}>
          {language.t("common.submit")}
        </Button>
      </div>
    </form>
  )
}
