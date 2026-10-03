import * as vscode from "vscode"
import { getAutocompleteModel, DEFAULT_AUTOCOMPLETE_MODEL } from "../../shared/autocomplete-models"
import type { aks_copilot_connection_service } from "../cli-backend"
import { TelemetryEventName, TelemetryProxy } from "../telemetry"
import { AutocompleteCodeActionProvider } from "./AutocompleteCodeActionProvider"
import { AutocompleteInlineCompletionProvider } from "./classic-auto-complete/AutocompleteInlineCompletionProvider"
import { AutocompleteTelemetry } from "./classic-auto-complete/AutocompleteTelemetry"
import { NextEditInlineCompletionProvider } from "./next-edit/NextEditInlineCompletionProvider"
import { NextEditSuggestionManager } from "./next-edit/NextEditSuggestionManager"
import { toAllowedMercuryRecentSnippets } from "./next-edit/recentSnippetsAdapter"
import { AutocompleteServiceManagerBase, managerSingleton } from "./autocomplete-service-base"
import { withAutocompleteDispose } from "./autocomplete-service-dispose"
import { withAutocompleteLifecycle } from "./autocomplete-service-load"
import { withAutocompleteStatus } from "./autocomplete-service-status"

export { selector, notebookModel, type AutocompleteServiceSettings } from "./autocomplete-service-support"

export class AutocompleteServiceManager extends withAutocompleteDispose(
  withAutocompleteStatus(withAutocompleteLifecycle(AutocompleteServiceManagerBase)),
) {
  constructor(context: vscode.ExtensionContext, connectionService: aks_copilot_connection_service) {
    super()
    if (managerSingleton.current) {
      throw new Error(
        "AutocompleteServiceManager is a singleton. Use AutocompleteServiceManager.getInstance() instead.",
      )
    }

    this.context = context
    this.connectionService = connectionService
    managerSingleton.current = this

    const workspacePath = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? ""

    // Register the providers
    this.codeActionProvider = new AutocompleteCodeActionProvider()
    this.inlineCompletionProvider = new AutocompleteInlineCompletionProvider(
      this.context,
      DEFAULT_AUTOCOMPLETE_MODEL.id,
      connectionService,
      this.updateCostTracking.bind(this),
      () => this.settings,
      workspacePath,
      new AutocompleteTelemetry(),
      (status) => this.handleFatalAutocompleteError(status),
    )
    // Cache the resolved ignore controller for synchronous snippet filtering.
    void this.inlineCompletionProvider.ignoreController.then((ic) => {
      this.ignoreControllerSync = ic
    })

    this.nextEditSuggestionManager = new NextEditSuggestionManager()
    this.nextEditProvider = new NextEditInlineCompletionProvider({
      connectionService,
      suggestionManager: this.nextEditSuggestionManager,
      getModelSelection: () => {
        const info = getAutocompleteModel(this.settings?.provider, this.settings?.model)
        return { providerId: info.providerID, modelId: info.modelID }
      },
      isFileAllowed: async (fsPath) => {
        const ignore = await this.inlineCompletionProvider.ignoreController
        return ignore.validateAccess(fsPath)
      },
      getRecentlyViewedSnippets: () => {
        // Reuse the LRU populated by the classic provider — keeps a single
        // RecentlyVisitedRangesService instance instead of double-tracking.
        // Suppress snippets until access checks are available, then include
        // only content explicitly approved by the ignore controller.
        const raw = this.inlineCompletionProvider.recentlyVisitedRangesService.getSnippets()
        const ignore = this.ignoreControllerSync
        if (!ignore) return []
        return toAllowedMercuryRecentSnippets(raw, (path) => ignore.validateAccess(path))
      },
      onFatalError: (status) => this.handleFatalAutocompleteError(status),
      onSuggestion: (event) => {
        const eventName =
          event.status === "error"
            ? TelemetryEventName.AUTOCOMPLETE_LLM_REQUEST_FAILED
            : event.shown
              ? TelemetryEventName.AUTOCOMPLETE_LLM_SUGGESTION_RETURNED
              : TelemetryEventName.AUTOCOMPLETE_LLM_REQUEST_COMPLETED
        TelemetryProxy.capture(eventName, {
          mode: "next-edit",
          model: getAutocompleteModel(this.settings?.provider, this.settings?.model).id,
          latencyMs: event.latencyMs,
          inputTokens: event.inputTokens,
          outputTokens: event.outputTokens,
          shown: event.shown,
          errorStatus: event.errorStatus,
        })
      },
    })

    // Reload when CLI backend connection state changes so autocomplete
    // picks up the connected state even if it wasn't ready at startup.
    // Also reset error backoff — a reconnect may mean the user re-authenticated
    // or added credits, so we should give autocomplete a fresh chance.
    this.unsubscribeState = connectionService.onStateChange(() => {
      this.inlineCompletionProvider.resetBackoff()
      void this.load()
    })

    // Reset error backoff when auth state changes (login, logout, org switch).
    // The CLI emits global.disposed after these actions, which is the most
    // reliable signal that credentials may have changed.
    this.unsubscribeEvent = connectionService.onEventFiltered(
      (event) => event.type === "global.disposed",
      () => this.inlineCompletionProvider.resetBackoff(),
    )

    this.config = vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration("aks-copilot.new.language")) {
        this.updateStatusBar()
      }
    })

    void this.load()
  }

  /**
   * Get the singleton instance of AutocompleteServiceManager
   */
  public static getInstance(): AutocompleteServiceManager | null {
    return (managerSingleton.current as AutocompleteServiceManager | null) ?? null
  }

  /**
   * Reset the singleton instance (for testing purposes only)
   * @internal
   */
  public static _resetInstance(): void {
    managerSingleton.current = null
  }
}
