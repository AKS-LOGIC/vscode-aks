import { Component, Show } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { Card } from "@aks-copilot/ui/card"
import { showToast } from "@aks-copilot/ui/toast"
import { useDialog } from "@aks-copilot/ui/context/dialog"
import { Dialog } from "@aks-copilot/ui/dialog"
import { useLanguage } from "../../../context/language"
import { compactError } from "./device-auth-utils"

interface DeviceAuthErrorCardProps {
  error?: string
  onRetry: () => void
}

export const DeviceAuthErrorCard: Component<DeviceAuthErrorCardProps> = (props) => {
  const language = useLanguage()
  const dialog = useDialog()

  const errorSummary = () => compactError(props.error, language.t("deviceAuth.status.failed"))

  const hasErrorDetails = () => {
    if (!props.error) return false
    return errorSummary() !== props.error.replace(/\s+/g, " ").trim()
  }

  const handleCopyError = () => {
    if (!props.error) return
    navigator.clipboard.writeText(props.error)
    showToast({ variant: "success", title: language.t("deviceAuth.toast.errorCopied") })
  }

  const handleShowError = () => {
    if (!props.error) return

    dialog.show(() => (
      <Dialog title={language.t("deviceAuth.error.detailsTitle")} fit>
        <div style={{ display: "flex", "flex-direction": "column", gap: "12px", width: "min(720px, 80vw)" }}>
          <pre
            style={{
              margin: 0,
              padding: "12px",
              "max-height": "50vh",
              overflow: "auto",
              background: "var(--vscode-textCodeBlock-background, var(--vscode-editorWidget-background))",
              color: "var(--vscode-foreground)",
              border: "1px solid var(--border-weak-base, var(--vscode-panel-border))",
              "border-radius": "6px",
              "font-size": "var(--aks-copilot-font-size-12)",
              "line-height": "1.5",
              "white-space": "pre-wrap",
              "word-break": "break-word",
            }}
          >
            {props.error}
          </pre>
          <div class="dialog-confirm-actions">
            <Button variant="secondary" size="large" onClick={handleCopyError}>
              {language.t("deviceAuth.action.copyError")}
            </Button>
            <Button variant="primary" size="large" onClick={() => dialog.close()}>
              {language.t("common.close")}
            </Button>
          </div>
        </div>
      </Dialog>
    ))
  }

  return (
    <Card>
      <div style={{ "text-align": "center" }}>
        <span style={{ "font-size": "var(--aks-copilot-font-size-24)" }}>❌</span>
        <p
          style={{
            "font-size": "var(--aks-copilot-font-size-13)",
            color: "var(--vscode-errorForeground)",
            margin: "8px 0 12px 0",
          }}
        >
          {errorSummary()}
        </p>
        <div style={{ display: "flex", gap: "8px", "justify-content": "center", "flex-wrap": "wrap" }}>
          <Show when={props.error}>
            <Button variant="secondary" onClick={handleCopyError}>
              {language.t("deviceAuth.action.copyError")}
            </Button>
          </Show>
          <Show when={hasErrorDetails()}>
            <Button variant="ghost" onClick={handleShowError}>
              {language.t("deviceAuth.action.showDetails")}
            </Button>
          </Show>
          <Button variant="primary" onClick={props.onRetry}>
            {language.t("common.retry")}
          </Button>
        </div>
      </div>
    </Card>
  )
}
