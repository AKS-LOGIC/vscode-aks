import crypto from "crypto"
import * as vscode from "vscode"
import { getAutocompleteModel, isKnownAutocompleteModel } from "../../shared/autocomplete-models"
import { t } from "../i18n"
import { TelemetryEventName, TelemetryProxy } from "../telemetry"
import { AutocompleteStatusBar } from "./AutocompleteStatusBar"
import { AutocompleteServiceManagerBase } from "./autocomplete-service-base"
import { getRouteState, type AutocompleteRoute } from "./custom-route"
import { hasValidCredentials } from "./fim"

type Ctor<T = {}> = new (...args: any[]) => T

export function withAutocompleteStatus<TBase extends Ctor<AutocompleteServiceManagerBase>>(Base: TBase) {
  return class extends Base {
    public async codeSuggestion() {
      const editor = vscode.window.activeTextEditor
      if (!editor) {
        return
      }

      this.taskId = crypto.randomUUID()
      TelemetryProxy.capture(TelemetryEventName.INLINE_ASSIST_AUTO_TASK, {
        taskId: this.taskId,
      })

      const document = editor.document

      // Call the inline completion provider directly with manual trigger context
      const position = editor.selection.active
      const context: vscode.InlineCompletionContext = {
        triggerKind: vscode.InlineCompletionTriggerKind.Invoke,
        selectedCompletionInfo: undefined,
      }
      const tokenSource = new vscode.CancellationTokenSource()

      const completions = await this.inlineCompletionProvider.provideInlineCompletionItems_Internal(
        document,
        position,
        context,
        tokenSource.token,
      )
      tokenSource.dispose()

      // If we got completions, directly insert the first one
      if (completions && (Array.isArray(completions) ? completions.length > 0 : completions.items.length > 0)) {
        const items = Array.isArray(completions) ? completions : completions.items
        const firstCompletion = items[0]

        if (firstCompletion?.insertText) {
          const insertText =
            typeof firstCompletion.insertText === "string"
              ? firstCompletion.insertText
              : firstCompletion.insertText.value

          await editor.edit((editBuilder) => {
            editBuilder.insert(position, insertText)
          })
        }
      }
    }

    private initializeStatusBar() {
      this.statusBar = new AutocompleteStatusBar({
        enabled: false,
        model: "loading...",
        provider: "loading...",
        totalSessionCost: 0,
        completionCount: 0,
        sessionStartTime: this.sessionStartTime,
      })
    }

    private getCurrentModelName(): string {
      const info = getAutocompleteModel(this.settings?.provider, this.settings?.model)
      return info.label
    }

    private getCurrentProviderName(): string {
      const info = getAutocompleteModel(this.settings?.provider, this.settings?.model)
      return info.provider
    }

    private getCurrentTarget(): string {
      const info = getAutocompleteModel(this.settings?.provider, this.settings?.model)
      return `${info.providerID}/${info.modelID}`
    }

    /**
     * Route for the configured model. Curated models are known up front; custom
     * pairs start as "unknown" until the FIM probe reports an outcome.
     */
    private getCurrentRoute(): AutocompleteRoute {
      const info = getAutocompleteModel(this.settings?.provider, this.settings?.model)
      if (isKnownAutocompleteModel(info.providerID, info.modelID)) {
        return info.kind === "edit" ? "next-edit" : "fim"
      }
      return getRouteState(info.providerID, info.modelID)
    }

    private hasNoUsableProvider(): boolean {
      return !hasValidCredentials(this.connectionService)
    }

    /**
     * Handle a fatal (non-retriable) autocomplete error such as 402 Payment Required.
     * Shows a one-time notification to the user so they know autocomplete is paused.
     */
    protected handleFatalAutocompleteError(status: number | null): void {
      const msg =
        status === 402
          ? t("aks-copilot:autocomplete.creditsExhausted.message")
          : t("aks-copilot:autocomplete.authError.message")

      if (status === 402) {
        vscode.window
          .showWarningMessage(msg, t("aks-copilot:autocomplete.creditsExhausted.addCredits"))
          .then((choice) => {
            if (choice === t("aks-copilot:autocomplete.creditsExhausted.addCredits")) {
              vscode.env.openExternal(vscode.Uri.parse("https://app.kilo.ai/credits"))
            }
          })
      } else {
        vscode.window.showWarningMessage(msg)
      }
    }

    protected updateCostTracking(cost: number, _inputTokens: number, _outputTokens: number): void {
      this.completionCount++
      this.sessionCost += cost
      this.updateStatusBar()
    }

    protected updateStatusBar() {
      if (!this.statusBar) {
        this.initializeStatusBar()
      }

      this.statusBar?.update({
        enabled: this.settings?.enableAutoTrigger,
        snoozed: this.isSnoozed(),
        model: this.getCurrentModelName(),
        provider: this.getCurrentProviderName(),
        target: this.getCurrentTarget(),
        route: this.getCurrentRoute(),
        hasNoUsableProvider: this.hasNoUsableProvider(),
        totalSessionCost: this.sessionCost,
        completionCount: this.completionCount,
        sessionStartTime: this.sessionStartTime,
      })
    }

    public async showIncompatibilityExtensionPopup() {
      const message = t("aks-copilot:autocomplete.incompatibilityExtensionPopup.message")
      const disableCopilot = t("aks-copilot:autocomplete.incompatibilityExtensionPopup.disableCopilot")
      const disableInlineAssist = t("aks-copilot:autocomplete.incompatibilityExtensionPopup.disableInlineAssist")
      const response = await vscode.window.showErrorMessage(message, disableCopilot, disableInlineAssist)

      if (response === disableCopilot) {
        await vscode.commands.executeCommand("github.copilot.completions.disable")
      } else if (response === disableInlineAssist) {
        await vscode.commands.executeCommand("aks-copilot.new.autocomplete.disable")
      }
    }
  }
}
