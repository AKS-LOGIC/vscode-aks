import { Show, createMemo, onMount } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { Spinner } from "@aks-copilot/ui/spinner"

import type { ProviderConnectContext } from "./use-provider-connect"

/** OAuth auto (device-code) waiting view. */
export function OAuthAutoView(props: { ctx: ProviderConnectContext }) {
  const { language, state, name, dialog, complete, openExternal } = props.ctx
  const code = createMemo(() => {
    const instructions = state.authorization?.instructions
    if (!instructions) return ""
    if (!instructions.includes(":")) return instructions
    return instructions.split(":")[1]?.trim() ?? instructions
  })

  onMount(() => {
    if (state.authorization?.url) openExternal(state.authorization.url)
    complete()
  })

  return (
    <div class="dialog-confirm-body" style={{ display: "flex", "flex-direction": "column", gap: "16px" }}>
      <div class="provider-connect-body">
        {language.t("provider.connect.oauth.auto.visit.prefix")}
        <a
          href={state.authorization?.url ?? "#"}
          onClick={(e) => {
            e.preventDefault()
            if (!state.authorization?.url) return
            openExternal(state.authorization.url)
          }}
        >
          {language.t("provider.connect.oauth.auto.visit.link")}
        </a>
        {language.t("provider.connect.oauth.auto.visit.suffix", { provider: name() })}
      </div>
      <Show when={code()}>
        <div>
          <div class="provider-connect-code-label">{language.t("provider.connect.oauth.auto.confirmationCode")}</div>
          <div class="provider-connect-code">{code()}</div>
        </div>
      </Show>
      <div class="provider-connect-status">
        <Spinner />
        <span>
          {state.error
            ? language.t("provider.connect.status.failed", { error: state.error })
            : language.t("provider.connect.status.waiting")}
        </span>
      </div>
      <div class="dialog-confirm-actions">
        <Button variant="ghost" size="large" type="button" onClick={() => dialog.close()}>
          {language.t("common.cancel")}
        </Button>
      </div>
    </div>
  )
}
