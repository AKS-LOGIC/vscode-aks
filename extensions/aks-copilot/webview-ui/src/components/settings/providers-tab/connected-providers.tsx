import { For, Show } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { Card } from "@aks-copilot/ui/card"
import { ProviderIcon } from "@aks-copilot/ui/provider-icon"
import { Tag } from "@aks-copilot/ui/tag"

import { providerIcon } from "../provider-catalog"
import type { ProvidersTabContext } from "./use-providers-tab"

/** Connected providers section (excluding the gateway). */
export function ConnectedProviders(props: { ctx: ProvidersTabContext }) {
  const {
    language,
    connectedProviders,
    sourceTag,
    canDisconnect,
    canChangeKey,
    chatgpt,
    connectChatGPT,
    connectProvider,
    isCustom,
    editProvider,
    disconnect,
  } = props.ctx

  return (
    <>
      <h4 style={{ "margin-top": "16px", "margin-bottom": "8px" }}>
        {language.t("settings.providers.section.connected")}
      </h4>
      <Card>
        <Show
          when={connectedProviders().length > 0}
          fallback={
            <div
              style={{
                padding: "16px 0",
                "font-size": "var(--aks-copilot-font-size-14)",
                color: "var(--text-weak-base, var(--vscode-descriptionForeground))",
              }}
            >
              {language.t("settings.providers.connected.empty")}
            </div>
          }
        >
          <For each={connectedProviders()}>
            {(item) => (
              <div
                style={{
                  display: "flex",
                  "flex-wrap": "wrap",
                  "align-items": "center",
                  "justify-content": "space-between",
                  gap: "16px",
                  "min-height": "56px",
                  padding: "12px 0",
                  "border-bottom": "1px solid var(--border-weak-base)",
                }}
              >
                <div style={{ display: "flex", "align-items": "center", gap: "12px", "min-width": 0 }}>
                  <ProviderIcon id={providerIcon(item)} width={20} height={20} />
                  <span
                    style={{
                      "font-size": "var(--aks-copilot-font-size-14)",
                      "font-weight": "500",
                      color: "var(--vscode-foreground)",
                      overflow: "hidden",
                      "text-overflow": "ellipsis",
                      "white-space": "nowrap",
                    }}
                  >
                    {item.name}
                  </span>
                  <Tag>{sourceTag(item)}</Tag>
                </div>
                <div style={{ display: "flex", "align-items": "center", gap: "4px" }}>
                  <Show when={!canDisconnect(item)}>
                    <span
                      style={{
                        "font-size": "var(--aks-copilot-font-size-14)",
                        color: "var(--text-base, var(--vscode-descriptionForeground))",
                        "padding-right": "12px",
                      }}
                    >
                      {language.t("settings.providers.connected.environmentDescription")}
                    </span>
                  </Show>
                  <Show when={chatgpt(item)}>
                    <Button size="large" variant="ghost" onClick={() => connectChatGPT(item)}>
                      {language.t("settings.providers.action.signInChatGPT")}
                    </Button>
                  </Show>
                  <Show when={item.id === "anaconda-desktop"}>
                    <Button size="large" variant="ghost" onClick={() => connectProvider(item)}>
                      {language.t("provider.anaconda.action.manage")}
                    </Button>
                  </Show>
                  <Show when={canDisconnect(item)}>
                    <Show when={canChangeKey(item)}>
                      <Button size="large" variant="ghost" onClick={() => connectProvider(item)}>
                        {language.t("settings.providers.action.changeApiKey")}
                      </Button>
                    </Show>
                    <Show when={isCustom(item)}>
                      <Button size="large" variant="ghost" onClick={() => editProvider(item)}>
                        {language.t("provider.custom.edit.title")}
                      </Button>
                    </Show>
                    <Button size="large" variant="ghost" onClick={() => disconnect(item.id, item.name)}>
                      {language.t(isCustom(item) ? "common.delete" : "common.disconnect")}
                    </Button>
                  </Show>
                </div>
              </div>
            )}
          </For>
        </Show>
      </Card>
    </>
  )
}
