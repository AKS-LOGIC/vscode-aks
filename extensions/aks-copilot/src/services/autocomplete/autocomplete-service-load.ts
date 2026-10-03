import * as vscode from "vscode"
import { getAutocompleteModel } from "../../shared/autocomplete-models"
import { TelemetryProxy, TelemetryEventName } from "../telemetry"
import { AutocompleteServiceManagerBase } from "./autocomplete-service-base"
import { notebookModel, readSettings, selector, writeSettings } from "./autocomplete-service-support"
import { resetRouteCache } from "./custom-route"

type Ctor<T = {}> = new (...args: any[]) => T

export function withAutocompleteLifecycle<TBase extends Ctor<AutocompleteServiceManagerBase>>(Base: TBase) {
  return class extends Base {
    public async load() {
      this.settings = readSettings()
      const info = getAutocompleteModel(this.settings.provider, this.settings.model)
      const key = `${info.providerID}/${info.modelID}`
      if (key !== this.routeKey) {
        // A different model may use a different route; drop stale probe results.
        resetRouteCache()
        this.routeKey = key
      }

      this.inlineCompletionProvider.setModel(notebookModel(this.settings.provider, this.settings.model).id)

      await this.updateGlobalContext()
      this.updateStatusBar()
      await this.ensureInlineCompletionProviderRegistration()
      this.setupSnoozeTimerIfNeeded()
    }

    /**
     * Ensure the inline completion provider registration matches the current settings.
     * Only disposes/re-registers when the desired state actually changes, avoiding
     * unnecessary churn that can break VS Code's provider tracking during startup races.
     */
    private async ensureInlineCompletionProviderRegistration() {
      const shouldBeRegistered = (this.settings?.enableAutoTrigger ?? false) && !this.isSnoozed()
      const info = getAutocompleteModel(this.settings?.provider, this.settings?.model)
      const desiredKind: "classic" | "next-edit" = info.kind === "edit" ? "next-edit" : "classic"

      // Mode change while still enabled requires a swap: tear down the old
      // registration so the new provider takes over.
      if (
        shouldBeRegistered &&
        this.inlineCompletionProviderKind !== null &&
        this.inlineCompletionProviderKind !== desiredKind
      ) {
        if (this.inlineCompletionProviderKind === "next-edit") this.nextEditSuggestionManager.clear()
        this.inlineCompletionProviderDisposable?.dispose()
        this.notebookCompletionProviderDisposable?.dispose()
        this.inlineCompletionProviderDisposable = null
        this.notebookCompletionProviderDisposable = null
        this.inlineCompletionProviderKind = null
      }

      if (!shouldBeRegistered && this.inlineCompletionProviderKind === "next-edit") {
        this.nextEditSuggestionManager.clear()
      }
      const isRegistered = this.inlineCompletionProviderDisposable !== null
      if (shouldBeRegistered === isRegistered) return

      if (!shouldBeRegistered) {
        this.inlineCompletionProviderDisposable!.dispose()
        this.notebookCompletionProviderDisposable?.dispose()
        this.inlineCompletionProviderDisposable = null
        this.notebookCompletionProviderDisposable = null
        this.inlineCompletionProviderKind = null
        return
      }

      const provider: vscode.InlineCompletionItemProvider =
        desiredKind === "next-edit" ? this.nextEditProvider : this.inlineCompletionProvider
      this.inlineCompletionProviderDisposable = vscode.languages.registerInlineCompletionItemProvider(
        selector(desiredKind),
        provider,
      )
      if (desiredKind === "next-edit") {
        this.notebookCompletionProviderDisposable = vscode.languages.registerInlineCompletionItemProvider(
          [{ scheme: "vscode-notebook-cell" }],
          this.inlineCompletionProvider,
        )
      }
      this.inlineCompletionProviderKind = desiredKind
    }

    /** Which provider is currently registered (`null` if none). */
    public get currentMode(): "classic" | "next-edit" | null {
      return this.inlineCompletionProviderKind
    }

    public async disable() {
      await writeSettings({
        enableAutoTrigger: false,
        enableSmartInlineTaskKeybinding: false,
      })

      TelemetryProxy.capture(TelemetryEventName.GHOST_SERVICE_DISABLED)

      await this.load()
    }

    /**
     * Check if autocomplete is currently snoozed
     */
    public isSnoozed(): boolean {
      const snoozeUntil = this.settings?.snoozeUntil
      if (!snoozeUntil) {
        return false
      }
      return Date.now() < snoozeUntil
    }

    /**
     * Cancel snooze and re-enable autocomplete
     */
    public async unsnooze(): Promise<void> {
      if (this.snoozeTimer) {
        clearTimeout(this.snoozeTimer)
        this.snoozeTimer = null
      }

      await writeSettings({ snoozeUntil: undefined })

      await this.load()
    }

    /**
     * Set up a timer to auto-unsnooze if we're currently in a snoozed state.
     */
    private setupSnoozeTimerIfNeeded(): void {
      if (this.snoozeTimer) {
        clearTimeout(this.snoozeTimer)
        this.snoozeTimer = null
      }

      const remainingMs = this.getSnoozeRemainingMs()
      if (remainingMs <= 0) {
        return
      }

      this.snoozeTimer = setTimeout(() => {
        void this.unsnooze()
      }, remainingMs)
    }

    /**
     * Get remaining snooze time in milliseconds
     */
    private getSnoozeRemainingMs(): number {
      const snoozeUntil = this.settings?.snoozeUntil
      if (!snoozeUntil) {
        return 0
      }
      return Math.max(0, snoozeUntil - Date.now())
    }

    private async updateGlobalContext() {
      await vscode.commands.executeCommand(
        "setContext",
        "aks-copilot.autocomplete.enableSmartInlineTaskKeybinding",
        this.settings?.enableSmartInlineTaskKeybinding || false,
      )
    }
  }
}
