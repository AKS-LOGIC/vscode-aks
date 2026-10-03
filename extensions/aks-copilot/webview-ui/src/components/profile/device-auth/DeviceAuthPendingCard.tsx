import { Component, Show, createSignal, createEffect, onCleanup } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { Card } from "@aks-copilot/ui/card"
import { Spinner } from "@aks-copilot/ui/spinner"
import { showToast } from "@aks-copilot/ui/toast"
import { useVSCode } from "../../../context/vscode"
import { useLanguage } from "../../../context/language"
import { generateQRCode } from "../../../utils/qrcode"
import { formatTime } from "./device-auth-utils"

interface DeviceAuthPendingCardProps {
  code?: string
  verificationUrl?: string
  expiresIn?: number
  onCancel: () => void
}

export const DeviceAuthPendingCard: Component<DeviceAuthPendingCardProps> = (props) => {
  const vscode = useVSCode()
  const language = useLanguage()
  const [timeRemaining, setTimeRemaining] = createSignal(props.expiresIn ?? 900)
  const [qrDataUrl, setQrDataUrl] = createSignal("")

  // Countdown timer
  createEffect(() => {
    setTimeRemaining(props.expiresIn ?? 900)
    const interval = setInterval(() => {
      setTimeRemaining((prev) => Math.max(0, prev - 1))
    }, 1000)
    onCleanup(() => clearInterval(interval))
  })

  // QR code generation
  createEffect(() => {
    const url = props.verificationUrl
    if (url) {
      generateQRCode(url).then(setQrDataUrl).catch(console.error)
    }
  })

  const handleCopyUrl = () => {
    if (props.verificationUrl) {
      navigator.clipboard.writeText(props.verificationUrl)
      showToast({ variant: "success", title: language.t("deviceAuth.toast.urlCopied") })
    }
  }

  const handleCopyCode = () => {
    if (props.code) {
      navigator.clipboard.writeText(props.code)
      showToast({ variant: "success", title: language.t("deviceAuth.toast.codeCopied") })
    }
  }

  const handleOpenBrowser = () => {
    if (props.verificationUrl) {
      vscode.postMessage({ type: "openExternal", url: props.verificationUrl })
    }
  }

  return (
    <Card>
      <h3
        style={{
          "font-size": "var(--aks-copilot-font-size-15)",
          "font-weight": "600",
          color: "var(--vscode-foreground)",
          margin: "0 0 16px 0",
          "text-align": "center",
        }}
      >
        {language.t("deviceAuth.title")}
      </h3>

      {/* Step 1: URL */}
      <div style={{ "margin-bottom": "12px" }}>
        <p
          style={{
            "font-size": "var(--aks-copilot-font-size-12)",
            "font-weight": "600",
            color: "var(--vscode-descriptionForeground)",
            margin: "0 0 6px 0",
            "text-transform": "uppercase",
            "letter-spacing": "0.5px",
          }}
        >
          {language.t("deviceAuth.step1")}
        </p>
        <div
          style={{
            display: "flex",
            gap: "4px",
            "align-items": "center",
          }}
        >
          <div
            style={{
              flex: "1",
              background: "var(--vscode-input-background)",
              border: "1px solid var(--vscode-input-border, var(--vscode-panel-border))",
              "border-radius": "3px",
              padding: "6px 8px",
              "font-size": "var(--aks-copilot-font-size-12)",
              color: "var(--vscode-input-foreground)",
              overflow: "hidden",
              "text-overflow": "ellipsis",
              "white-space": "nowrap",
            }}
          >
            {props.verificationUrl}
          </div>
          <Button
            variant="secondary"
            size="small"
            onClick={handleCopyUrl}
            title={language.t("deviceAuth.action.copyUrl")}
          >
            📋
          </Button>
          <Button variant="secondary" size="small" onClick={handleOpenBrowser}>
            {language.t("deviceAuth.action.openBrowser")}
          </Button>
        </div>
      </div>

      {/* QR Code */}
      <Show when={qrDataUrl()}>
        <div
          style={{
            display: "flex",
            "justify-content": "center",
            "margin-bottom": "12px",
          }}
        >
          <img
            src={qrDataUrl()}
            alt={language.t("deviceAuth.qrCode.alt")}
            style={{
              width: "160px",
              height: "160px",
              "border-radius": "4px",
            }}
          />
        </div>
      </Show>

      {/* Step 2: Verification code */}
      <Show when={props.code}>
        <div style={{ "margin-bottom": "16px" }}>
          <p
            style={{
              "font-size": "var(--aks-copilot-font-size-12)",
              "font-weight": "600",
              color: "var(--vscode-descriptionForeground)",
              margin: "0 0 6px 0",
              "text-transform": "uppercase",
              "letter-spacing": "0.5px",
            }}
          >
            {language.t("deviceAuth.step2")}
          </p>
          <div
            onClick={handleCopyCode}
            style={{
              background: "var(--vscode-input-background)",
              border: "2px solid var(--vscode-focusBorder, var(--vscode-panel-border))",
              "border-radius": "4px",
              padding: "12px",
              "text-align": "center",
              cursor: "pointer",
            }}
            title={language.t("deviceAuth.action.clickToCopy")}
          >
            <span
              style={{
                "font-size": "var(--aks-copilot-font-size-24)",
                "font-weight": "700",
                "font-family": "var(--vscode-editor-font-family, monospace)",
                "letter-spacing": "4px",
                color: "var(--vscode-foreground)",
              }}
            >
              {props.code}
            </span>
            <p
              style={{
                "font-size": "var(--aks-copilot-font-size-11)",
                color: "var(--vscode-descriptionForeground)",
                margin: "4px 0 0 0",
              }}
            >
              {language.t("deviceAuth.action.clickToCopy")}
            </p>
          </div>
        </div>
      </Show>

      {/* Timer + waiting */}
      <div
        style={{
          display: "flex",
          "align-items": "center",
          "justify-content": "center",
          gap: "8px",
          "margin-bottom": "12px",
        }}
      >
        <Spinner style={{ width: "12px", height: "12px" }} />
        <span
          style={{
            "font-size": "var(--aks-copilot-font-size-12)",
            color: "var(--vscode-descriptionForeground)",
          }}
        >
          {language.t("deviceAuth.status.waiting")} ({formatTime(timeRemaining())})
        </span>
      </div>

      {/* Cancel button */}
      <Button variant="ghost" onClick={props.onCancel} style={{ width: "100%" }}>
        {language.t("common.cancel")}
      </Button>
    </Card>
  )
}
