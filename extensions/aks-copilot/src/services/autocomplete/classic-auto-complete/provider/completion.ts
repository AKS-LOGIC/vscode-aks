import * as vscode from "vscode"
import {
  extractPrefixSuffix,
  contextToAutocompleteInput,
  type AutocompleteSuggestionContext,
  type AutocompleteContext,
  type AutocompletePrompt,
} from "../../types"
import { getAutocompleteModelById } from "../../../../shared/autocomplete-models"
import { hasValidCredentials } from "../../fim"
import { shouldSkipAutocomplete } from "../contextualSkip"
import { autocompleteScope, getNotebookContext, supportsNotebook } from "../../continuedev/core/autocomplete/notebook"
import {
  applyFirstLineOnly,
  accessible,
  findMatchingSuggestion,
  stringToInlineCompletions,
  type AutocompleteInlineCompletionProviderBase,
  type Ctor,
} from "./base"

export function withCompletion<TBase extends Ctor<AutocompleteInlineCompletionProviderBase>>(Base: TBase) {
  return class extends Base {
    public async getPrompt(
      document: vscode.TextDocument,
      position: vscode.Position,
    ): Promise<{ prompt: AutocompletePrompt; prefix: string; suffix: string }> {
      // Build complete context with all tracking data
      const recentlyVisitedRanges = this.recentlyVisitedRangesService.getSnippets()
      const recentlyEditedRanges = await this.recentlyEditedTracker.getRecentlyEditedRanges()

      const context: AutocompleteSuggestionContext = {
        document,
        range: new vscode.Range(position, position),
        recentlyVisitedRanges,
        recentlyEditedRanges,
      }

      const input = contextToAutocompleteInput(context)
      const notebook = getNotebookContext(document, position)
      const autocompleteInput = notebook
        ? {
            ...input,
            filepath: notebook.filepath,
            pos: { line: notebook.position.line, character: notebook.position.character },
            manuallyPassFileContents: notebook.contents,
          }
        : input

      const { prefix, suffix } = extractPrefixSuffix(document, position)
      const languageId = document.languageId

      const prompt = await this.fimPromptBuilder.getFimPrompts(
        autocompleteInput,
        this.contextProvider.modelId || "codestral",
      )

      return { prompt, prefix, suffix }
    }

    /**
     * Update the autocomplete model ID. The context provider (shared with the
     * FIM prompt builder) is mutated in place so downstream consumers pick up
     * the new value on the next request.
     */
    public setModel(modelId: string): void {
      this.contextProvider.modelId = modelId
    }

    public async provideInlineCompletionItems(
      document: vscode.TextDocument,
      position: vscode.Position,
      _context: vscode.InlineCompletionContext,
      _token: vscode.CancellationToken,
    ): Promise<vscode.InlineCompletionItem[] | vscode.InlineCompletionList> {
      const settings = this.getSettings()
      const isAutoTriggerEnabled = settings?.enableAutoTrigger ?? false

      if (!isAutoTriggerEnabled) {
        return []
      }

      return this.provideInlineCompletionItems_Internal(document, position, _context, _token)
    }

    public async provideInlineCompletionItems_Internal(
      document: vscode.TextDocument,
      position: vscode.Position,
      _context: vscode.InlineCompletionContext,
      _token: vscode.CancellationToken,
    ): Promise<vscode.InlineCompletionItem[] | vscode.InlineCompletionList> {
      vscode.commands.executeCommand("setContext", "aks-copilot.new.autocomplete.hasSuggestions", false)
      if (!supportsNotebook(document)) return []

      // Build telemetry context
      const telemetryContext: AutocompleteContext = {
        languageId: document.languageId,
        modelId: this.contextProvider.modelId,
        provider: getAutocompleteModelById(this.contextProvider.modelId).provider,
      }

      this.telemetry?.captureSuggestionRequested(telemetryContext)

      if (!hasValidCredentials(this.connectionService)) {
        // bail if no valid API credentials configured
        // this prevents errors when autocomplete is enabled but no provider is set up
        return []
      }

      // Circuit breaker / backoff: skip requests when the API is returning errors.
      // This prevents flooding the API with thousands of failed requests when
      // credits are depleted (402), auth is invalid (401/403), or the server
      // is rate-limiting (429) / having issues (5xx).
      if (this.backoff.blocked()) {
        // For 402 (credits depleted), periodically check the balance endpoint
        // instead of sending a probe FIM request. If the user has added credits,
        // reset the backoff so autocomplete resumes.
        if (this.backoff.getFatalStatus() === 402 && this.backoff.shouldProbe()) {
          if (await this.hasBalance()) {
            this.backoff.reset()
            this.fatalNotified = false
          }
        }
        if (this.backoff.blocked()) return []
      }

      if (!document?.uri?.fsPath) {
        return []
      }

      try {
        // Check if file is ignored (for manual trigger via codeSuggestion)
        // Skip ignore check for untitled documents
        if (!document.isUntitled) {
          try {
            // Try to get the controller with a short timeout
            const controller = await Promise.race([
              this.ignoreController,
              new Promise<null>((resolve) => setTimeout(() => resolve(null), 50)),
            ])

            if (!controller) {
              // If promise hasn't resolved yet, assume file is ignored
              return []
            }

            if (!accessible(controller, document)) {
              return []
            }
          } catch {
            // On error, assume file is ignored
            return []
          }
        }

        const scope = autocompleteScope(document)
        const { prefix, suffix } = extractPrefixSuffix(document, position)

        // Check cache first - allow mid-word lookups from cache
        const matchingResult = applyFirstLineOnly(
          findMatchingSuggestion(scope, prefix, suffix, this.suggestionsHistory),
          prefix,
        )

        if (matchingResult !== null) {
          this.lastSuggestion = {
            ...telemetryContext,
            length: matchingResult.text.length,
          }
          this.telemetry?.captureCacheHit(matchingResult.matchType, telemetryContext, matchingResult.text.length)
          this.telemetry?.startVisibilityTracking(matchingResult.fillInAtCursor, "cache", telemetryContext)
          vscode.commands.executeCommand("setContext", "aks-copilot.new.autocomplete.hasSuggestions", true)
          return stringToInlineCompletions(matchingResult.text, position)
        }

        this.telemetry?.cancelVisibilityTracking() // No suggestion to show - cancel any pending visibility tracking

        // Only skip new LLM requests during mid-word typing or at end of statement
        // Cache lookups above are still allowed
        if (shouldSkipAutocomplete(prefix, suffix, document.languageId)) {
          return []
        }

        const { prompt, prefix: promptPrefix, suffix: promptSuffix } = await this.getPrompt(document, position)

        await this.debouncedFetchAndCacheSuggestion(scope, prompt, promptPrefix, promptSuffix, document.languageId)

        const cachedResult = applyFirstLineOnly(
          findMatchingSuggestion(scope, prefix, suffix, this.suggestionsHistory),
          prefix,
        )
        if (cachedResult) {
          this.lastSuggestion = {
            ...telemetryContext,
            length: cachedResult.text.length,
          }
          this.telemetry?.captureLlmSuggestionReturned(telemetryContext, cachedResult.text.length)
          this.telemetry?.startVisibilityTracking(cachedResult.fillInAtCursor, "llm", telemetryContext)
          vscode.commands.executeCommand("setContext", "aks-copilot.new.autocomplete.hasSuggestions", true)
        } else {
          this.telemetry?.cancelVisibilityTracking() // No suggestion to show - cancel any pending visibility tracking
        }

        return stringToInlineCompletions(cachedResult?.text ?? "", position)
      } catch {
        // only big catch at the top of the call-chain, if anything goes wrong at a lower level
        // do not catch, just let the error cascade
        return []
      }
    }
  }
}
