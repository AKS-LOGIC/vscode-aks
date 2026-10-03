import { Button } from "@aks-copilot/ui/button"
import { Card } from "@aks-copilot/ui/card"
import { ProviderIcon } from "@aks-copilot/ui/provider-icon"
import { Tag } from "@aks-copilot/ui/tag"
import { Show } from "solid-js"
import { providerIcon } from "../provider-catalog"
import { KILO_PROVIDER_ID } from "../../../../../src/shared/provider-model"
import type { ProvidersTabContext } from "./use-providers-tab"

/** aks_copilot Gateway row — always at the top of the providers tab. */
export function GatewayCard(props: { ctx: ProvidersTabContext }) {
  const { language, kiloLoggedIn, disabledIds, server, disableProvider, enableProvider } = props.ctx
  return (
    <Card>
      <div
        style={{
          display: "flex",
          "align-items": "center",
          gap: "12px",
          "min-height": "56px",
          padding: "12px 0",
        }}
      >
        <ProviderIcon id={providerIcon(KILO_PROVIDER_ID)} width={20} height={20} />
        <span
          style={{
            "font-size": "var(--aks-copilot-font-size-14)",
            "font-weight": "500",
            color: "var(--vscode-foreground)",
          }}
        >
          aks_copilot Gateway
        </span>
        <Show
          when={kiloLoggedIn()}
          fallback={
            <Button size="small" variant="secondary" onClick={() => server.goToLogin()}>
              {language.t("common.signIn")}
            </Button>
          }
        >
          <Tag>{language.t("settings.providers.tag.gateway")}</Tag>
        </Show>
        <div style={{ "margin-left": "auto", display: "flex", "align-items": "center", gap: "4px" }}>
          <Show
            when={disabledIds().has(KILO_PROVIDER_ID)}
            fallback={
              <Button size="large" variant="ghost" onClick={() => disableProvider(KILO_PROVIDER_ID)}>
                {language.t("settings.providers.action.disable")}
              </Button>
            }
          >
            <Button size="large" variant="ghost" onClick={() => enableProvider(KILO_PROVIDER_ID)}>
              {language.t("settings.providers.disabled.enable")}
            </Button>
          </Show>
        </div>
      </div>
    </Card>
  )
}
