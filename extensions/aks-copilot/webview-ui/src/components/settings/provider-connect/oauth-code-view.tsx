import { createSignal, onMount } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { TextField } from "@aks-copilot/ui/text-field"

import type { ProviderConnectContext } from "./use-provider-connect"

/** OAuth authorization-code entry view. */
export function OAuthCodeView(props: { ctx: ProviderConnectContext }) {
  const { language, state, setState, name, method, complete, back, openExternal } = props.ctx
  const [value, setValue] = createSignal("")

  onMount(() => {
    if (!state.authorization?.url) return
    openExternal(state.authorization.url)
  })

  function submit(e: SubmitEvent) {
    e.preventDefault()
    const code = value().trim()
    if (!code) {
      setState({ ...state, error: language.t("provider.connect.oauth.code.required") })
      return
    }
    complete(code)
  }

  return (
    <form class="dialog-confirm-body" style={{ display: "flex", "flex-direction": "column", gap: "16px" }} onSubmit={submit}>
      <div class="provider-connect-body">
        {language.t("provider.connect.oauth.code.visit.prefix")}
        <a
          href={state.authorization?.url ?? "#"}
          onClick={(e) => {
            e.preventDefault()
            if (!state.authorization?.url) return
            openExternal(state.authorization.url)
          }}
        >
          {language.t("provider.connect.oauth.code.visit.link")}
        </a>
        {language.t("provider.connect.oauth.code.visit.suffix", { provider: name() })}
      </div>
      <TextField
        autofocus
        type="text"
        label={language.t("provider.connect.oauth.code.label", { method: method()?.label ?? "" })}
        placeholder={language.t("provider.connect.oauth.code.placeholder")}
        value={value()}
        onChange={setValue}
        validationState={state.error ? "invalid" : undefined}
        error={state.error}
      />
      <div class="dialog-confirm-actions">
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
