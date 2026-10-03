import { For } from "solid-js"
import { Button } from "@aks-copilot/ui/button"

import type { ProviderConnectContext } from "./use-provider-connect"

/** Provider auth method chooser. */
export function MethodSelection(props: { ctx: ProviderConnectContext }) {
  const { language, name, methods, selectMethod, dialog } = props.ctx
  return (
    <div class="dialog-confirm-body" style={{ display: "flex", "flex-direction": "column", gap: "12px" }}>
      <div class="provider-connect-body">{language.t("provider.connect.selectMethod", { provider: name() })}</div>
      <div style={{ display: "flex", "flex-direction": "column", gap: "8px" }}>
        <For each={methods()}>
          {(item, index) => (
            <Button variant="secondary" size="large" onClick={() => selectMethod(index())}>
              {item.type === "api" ? item.label || language.t("provider.connect.method.apiKey") : item.label}
            </Button>
          )}
        </For>
      </div>
      <div class="dialog-confirm-actions">
        <Button variant="ghost" size="large" onClick={() => dialog.close()}>
          {language.t("common.cancel")}
        </Button>
      </div>
    </div>
  )
}
