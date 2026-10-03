import { postprocessAutocompleteSuggestion } from "../uselessSuggestionFilter"
import { findCoveringPendingRequest } from "../inline-utils"
import { hasValidCredentials } from "../../fim"
import { getAutocompleteModelById } from "../../../../shared/autocomplete-models"
import type {
  AutocompleteContext,
  AutocompletePrompt,
  FillInAtCursorSuggestion,
  PendingRequest,
} from "../../types"
import type { AutocompleteInlineCompletionProviderBase, Ctor } from "./base"

export function withDebounce<TBase extends Ctor<AutocompleteInlineCompletionProviderBase>>(Base: TBase) {
  return class extends Base {
    public processSuggestion(
      suggestionText: string,
      scope: string,
      prefix: string,
      suffix: string,
      telemetryContext: AutocompleteContext,
      languageId?: string,
    ): FillInAtCursorSuggestion {
      if (!suggestionText) {
        this.telemetry?.captureSuggestionFiltered("empty_response", telemetryContext)
        return { text: "", scope, prefix, suffix }
      }

      const processedText = postprocessAutocompleteSuggestion({
        suggestion: suggestionText,
        prefix,
        suffix,
        model: this.contextProvider.modelId || "",
        languageId,
      })

      if (processedText) {
        return { text: processedText, scope, prefix, suffix }
      }

      this.telemetry?.captureSuggestionFiltered("filtered_by_postprocessing", telemetryContext)
      return { text: "", scope, prefix, suffix }
    }

    /**
     * Remove a pending request from the list when it completes.
     */
    public removePendingRequest(request: PendingRequest): void {
      const index = this.pendingRequests.indexOf(request)
      if (index !== -1) {
        this.pendingRequests.splice(index, 1)
      }
    }

    public settleDebouncedPendingRequest(): void {
      const pending = this.debouncedPendingRequest
      if (!pending) return

      this.removePendingRequest(pending)
      pending.resolve?.()
      this.debouncedPendingRequest = null
    }

    /**
     * Debounced fetch with leading edge execution and pending request reuse.
     * - First call executes immediately (leading edge)
     * - Subsequent calls reset the timer and wait for DEBOUNCE_DELAY_MS of inactivity (trailing edge)
     * - If a pending request covers the current prefix/suffix, reuse it instead of starting a new one
     */
    public debouncedFetchAndCacheSuggestion(
      scope: string,
      prompt: AutocompletePrompt,
      prefix: string,
      suffix: string,
      languageId: string,
    ): Promise<void> {
      // Check if any existing pending request covers this one
      const coveringRequest = findCoveringPendingRequest(scope, prefix, suffix, this.pendingRequests)
      if (coveringRequest) {
        // Wait for the existing request to complete - no need to start a new one
        return coveringRequest.promise
      }

      // If this is the first call (no pending debounce), execute immediately
      // but still track it as a pending request so subsequent calls can reuse it
      if (this.isFirstCall && this.debounceTimer === null) {
        this.isFirstCall = false
        const promise = this.fetchAndCacheSuggestion(scope, prompt, prefix, suffix, languageId)
        const leading: PendingRequest = { scope, prefix, suffix, promise }
        promise.finally(() => this.removePendingRequest(leading))
        this.pendingRequests.push(leading)
        return promise
      }

      // Clear any existing timer and remove the stale pending request it belongs to.
      // The cancelled timer's callback will never fire, so the pending entry would
      // otherwise linger with a never-resolving promise.
      if (this.debounceTimer !== null) {
        clearTimeout(this.debounceTimer)
        this.debounceTimer = null
        this.settleDebouncedPendingRequest()
      }

      // Create the pending request object first so we can reference it in the cleanup
      const pendingRequest: PendingRequest = {
        scope,
        prefix,
        suffix,
        promise: null!, // Will be set immediately below
      }

      const requestPromise = new Promise<void>((resolve) => {
        pendingRequest.resolve = resolve
        this.debounceTimer = setTimeout(async () => {
          this.debounceTimer = null
          this.debouncedPendingRequest = null
          this.isFirstCall = true // Reset for next sequence
          try {
            await this.fetchAndCacheSuggestion(scope, prompt, prefix, suffix, languageId)
          } finally {
            this.removePendingRequest(pendingRequest)
            resolve()
          }
        }, this.debounceDelayMs)
      })

      // Complete the pending request object
      pendingRequest.promise = requestPromise

      // Track so we can remove it if the timer is cleared by a subsequent call
      this.debouncedPendingRequest = pendingRequest

      // Add to the list of pending requests
      this.pendingRequests.push(pendingRequest)

      return requestPromise
    }

    public async fetchAndCacheSuggestion(
      scope: string,
      prompt: AutocompletePrompt,
      prefix: string,
      suffix: string,
      languageId: string,
    ): Promise<void> {
      // Defense-in-depth: credentials may become invalid between the provider gate and the actual
      // debounced execution. In that case, do not attempt an LLM call at all.
      if (!hasValidCredentials(this.connectionService)) {
        return
      }

      // Abort only the request superseded within this file/notebook scope.
      this.fimAbortControllers.get(scope)?.abort()
      const controller = new AbortController()
      this.fimAbortControllers.set(scope, controller)

      const startTime = performance.now()

      // Build telemetry context for this request
      const telemetryContext: AutocompleteContext = {
        languageId,
        modelId: this.contextProvider.modelId,
        provider: getAutocompleteModelById(this.contextProvider.modelId).provider,
      }

      try {
        // Curry processSuggestion with request context
        const curriedProcessSuggestion = (text: string) =>
          this.processSuggestion(text, scope, prefix, suffix, telemetryContext, languageId)

        const result = await this.fimPromptBuilder.getFromFIM(
          this.connectionService,
          this.contextProvider.modelId,
          prompt,
          curriedProcessSuggestion,
          controller.signal,
        )

        const latencyMs = performance.now() - startTime

        this.telemetry?.captureLlmRequestCompleted(
          {
            latencyMs,
            cost: result.cost,
            inputTokens: result.inputTokens,
            outputTokens: result.outputTokens,
          },
          telemetryContext,
        )

        // Record latency for adaptive debounce delay
        this.recordLatency(latencyMs)

        this.costTrackingCallback(result.cost, result.inputTokens, result.outputTokens)

        // Successful response — reset any backoff / circuit breaker state
        this.backoff.success()
        this.fatalNotified = false

        // Always update suggestions, even if text is empty (for caching)
        this.updateSuggestions(result.suggestion)
      } catch (error) {
        // Aborted requests are expected (user typed again) — don't report as failures
        if (controller.signal.aborted) return

        const latencyMs = performance.now() - startTime
        this.telemetry?.captureLlmRequestFailed(
          {
            latencyMs,
            error: error instanceof Error ? error.message : String(error),
          },
          telemetryContext,
        )

        // Update circuit breaker / backoff state based on the error kind
        const kind = this.backoff.failure(error)

        // Notify once when a fatal error (402/401/403) is first detected
        if (kind === "fatal" && !this.fatalNotified) {
          this.fatalNotified = true
          this.onFatalError?.(this.backoff.getFatalStatus())
        }
      } finally {
        if (this.fimAbortControllers.get(scope) === controller) {
          this.fimAbortControllers.delete(scope)
        }
      }
    }

    /**
     * Check the user's credit balance via the profile endpoint.
     * Returns true if the user has a positive balance, false otherwise.
     * Returns false on any error (not connected, fetch failed, etc.).
     */
    public async hasBalance(): Promise<boolean> {
      try {
        const client = await this.connectionService.getClientAsync()
        const result = await client.kilo.profile().catch(() => null)
        return (result?.data?.balance?.balance ?? 0) > 0
      } catch {
        return false
      }
    }
  }
}
