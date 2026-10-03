import { Component, Match, Switch } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { Dialog } from "@aks-copilot/ui/dialog"
import { Spinner } from "@aks-copilot/ui/spinner"

import AnacondaDesktopDialog from "./AnacondaDesktopDialog"
import { formatError } from "./provider-connect/logic"
import { useProviderConnect, type ProviderConnectDialogProps } from "./provider-connect/use-provider-connect"
import { MethodSelection } from "./provider-connect/method-selection"
import { ApiView } from "./provider-connect/api-view"
import { OAuthCodeView } from "./provider-connect/oauth-code-view"
import { OAuthAutoView } from "./provider-connect/oauth-auto-view"

const ProviderConnectDialog: Component<ProviderConnectDialogProps> = (props) => {
  if (props.providerID === "anaconda-desktop") return <AnacondaDesktopDialog />

  const ctx = useProviderConnect(props)
  const { language, state, method, back, title } = ctx

  return (
    <Dialog title={title()} fit>
      <Switch>
        <Match when={state.methodIndex === undefined}>
          <MethodSelection ctx={ctx} />
        </Match>
        <Match when={state.phase === "authorizing"}>
          <div class="dialog-confirm-body">
            <div class="provider-connect-status">
              <Spinner />
              <span>{language.t("provider.connect.status.inProgress")}</span>
            </div>
          </div>
        </Match>
        <Match when={state.failed}>
          <div class="dialog-confirm-body" style={{ display: "flex", "flex-direction": "column", gap: "16px" }}>
            <div>{formatError(state.failed, language.t("common.requestFailed"))}</div>
            <div class="dialog-confirm-actions">
              <Button variant="ghost" size="large" onClick={back}>
                {language.t("common.goBack")}
              </Button>
            </div>
          </div>
        </Match>
        <Match when={method()?.type === "api"}>
          <ApiView ctx={ctx} />
        </Match>
        <Match when={state.authorization?.method === "code"}>
          <OAuthCodeView ctx={ctx} />
        </Match>
        <Match when={state.authorization?.method === "auto"}>
          <OAuthAutoView ctx={ctx} />
        </Match>
        <Match when={true}>
          <div class="dialog-confirm-body" style={{ display: "flex", "flex-direction": "column", gap: "16px" }}>
            <div>{formatError(state.error ?? state.failed, language.t("common.requestFailed"))}</div>
            <div class="dialog-confirm-actions">
              <Button variant="ghost" size="large" onClick={back}>
                {language.t("common.goBack")}
              </Button>
            </div>
          </div>
        </Match>
      </Switch>
    </Dialog>
  )
}

export default ProviderConnectDialog
