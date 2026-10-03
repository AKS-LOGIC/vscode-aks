import { Component, Switch, Match } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { Card } from "@aks-copilot/ui/card"
import { Spinner } from "@aks-copilot/ui/spinner"
import { useLanguage } from "../../context/language"
import type { DeviceAuthStatus } from "../../types/messages"
import { DeviceAuthPendingCard } from "./device-auth/DeviceAuthPendingCard"
import { DeviceAuthErrorCard } from "./device-auth/DeviceAuthErrorCard"

interface DeviceAuthCardProps {
  status: DeviceAuthStatus
  code?: string
  verificationUrl?: string
  expiresIn?: number
  error?: string
  onCancel: () => void
  onRetry: () => void
}

const DeviceAuthCard: Component<DeviceAuthCardProps> = (props) => {
  const language = useLanguage()

  return (
    <Switch>
      {/* Initiating state */}
      <Match when={props.status === "initiating"}>
        <Card>
          <div style={{ display: "flex", "align-items": "center", gap: "8px" }}>
            <Spinner style={{ width: "14px", height: "14px" }} />
            <span style={{ "font-size": "var(--aks-copilot-font-size-13)", color: "var(--vscode-descriptionForeground)" }}>
              {language.t("deviceAuth.status.initiating")}
            </span>
          </div>
        </Card>
      </Match>

      {/* Pending state — main card */}
      <Match when={props.status === "pending"}>
        <DeviceAuthPendingCard
          code={props.code}
          verificationUrl={props.verificationUrl}
          expiresIn={props.expiresIn}
          onCancel={props.onCancel}
        />
      </Match>

      {/* Success state */}
      <Match when={props.status === "success"}>
        <Card>
          <div style={{ "text-align": "center" }}>
            <span style={{ "font-size": "var(--aks-copilot-font-size-24)" }}>✅</span>
            <p
              style={{
                "font-size": "var(--aks-copilot-font-size-14)",
                "font-weight": "600",
                color: "var(--vscode-foreground)",
                margin: "8px 0 0 0",
              }}
            >
              {language.t("deviceAuth.status.success")}
            </p>
          </div>
        </Card>
      </Match>

      {/* Error state */}
      <Match when={props.status === "error"}>
        <DeviceAuthErrorCard error={props.error} onRetry={props.onRetry} />
      </Match>

      {/* Cancelled state */}
      <Match when={props.status === "cancelled"}>
        <Card>
          <div style={{ "text-align": "center" }}>
            <p
              style={{
                "font-size": "var(--aks-copilot-font-size-13)",
                color: "var(--vscode-descriptionForeground)",
                margin: "0 0 12px 0",
              }}
            >
              {language.t("deviceAuth.status.cancelled")}
            </p>
            <Button variant="primary" onClick={props.onRetry}>
              {language.t("deviceAuth.action.tryAgain")}
            </Button>
          </div>
        </Card>
      </Match>
    </Switch>
  )
}

export default DeviceAuthCard
