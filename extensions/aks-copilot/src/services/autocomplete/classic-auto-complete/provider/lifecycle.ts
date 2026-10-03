import { calcDebounceDelay } from "../inline-utils"
import type { FillInAtCursorSuggestion } from "../../types"
import {
  LATENCY_SAMPLE_SIZE,
  MAX_SUGGESTIONS_HISTORY,
  type AutocompleteInlineCompletionProviderBase,
  type Ctor,
} from "./base"

export function withProviderLifecycle<TBase extends Ctor<AutocompleteInlineCompletionProviderBase>>(Base: TBase) {
  return class extends Base {
    public updateSuggestions(fillInAtCursor: FillInAtCursorSuggestion): void {
      const isDuplicate = this.suggestionsHistory.some(
        (existing) =>
          existing.scope === fillInAtCursor.scope &&
          existing.text === fillInAtCursor.text &&
          existing.prefix === fillInAtCursor.prefix &&
          existing.suffix === fillInAtCursor.suffix,
      )

      if (isDuplicate) {
        return
      }

      // Add to the end of the array (most recent)
      this.suggestionsHistory.push(fillInAtCursor)

      // Remove oldest if we exceed the limit
      if (this.suggestionsHistory.length > MAX_SUGGESTIONS_HISTORY) {
        this.suggestionsHistory.shift()
      }
    }

    /**
     * Records a latency measurement and updates the adaptive debounce delay.
     * Maintains a rolling window of the last LATENCY_SAMPLE_SIZE latencies.
     * Once enough samples are collected, the debounce delay is set to the
     * average of all stored latencies, clamped between MIN_DEBOUNCE_DELAY_MS
     * and MAX_DEBOUNCE_DELAY_MS.
     *
     * @param latencyMs - The latency of the most recent request in milliseconds
     */
    public recordLatency(latencyMs: number): void {
      this.latencyHistory.push(latencyMs)
      if (this.latencyHistory.length > LATENCY_SAMPLE_SIZE) {
        this.latencyHistory.shift()
        this.debounceDelayMs = calcDebounceDelay(this.latencyHistory)
      }
    }

    /**
     * Reset error backoff and allow fatal notifications to fire again.
     * Call this when auth state changes (login, reconnect, org switch).
     */
    public resetBackoff(): void {
      this.backoff.reset()
      this.fatalNotified = false
    }

    public dispose(): void {
      if (this.debounceTimer !== null) {
        clearTimeout(this.debounceTimer)
        this.debounceTimer = null
      }
      this.settleDebouncedPendingRequest()
      this.pendingRequests.length = 0
      for (const controller of this.fimAbortControllers.values()) {
        controller.abort()
      }
      this.fimAbortControllers.clear()
      this.telemetry?.dispose()
      this.contextService?.dispose()
      this.contextService = null
      this.recentlyVisitedRangesService.dispose()
      this.recentlyEditedTracker.dispose()
      void this.disposeIgnoreController()
      if (this.acceptedCommand) {
        this.acceptedCommand.dispose()
        this.acceptedCommand = null
      }
    }

    public async disposeIgnoreController(): Promise<void> {
      const ignoreController = await this.ignoreController.catch(() => null)
      ignoreController?.dispose()
    }
  }
}
