import { disposeLog } from "./next-edit/log"
import { AutocompleteServiceManagerBase, managerSingleton } from "./autocomplete-service-base"

type Ctor<T = {}> = new (...args: any[]) => T

export function withAutocompleteDispose<TBase extends Ctor<AutocompleteServiceManagerBase>>(Base: TBase) {
  return class extends Base {
    /**
     * Dispose of all resources used by the AutocompleteServiceManager
     */
    public dispose(): void {
      this.statusBar?.dispose()

      if (this.snoozeTimer) {
        clearTimeout(this.snoozeTimer)
        this.snoozeTimer = null
      }

      // Unsubscribe from connection state changes and SSE events
      this.unsubscribeState?.()
      this.unsubscribeState = null
      this.unsubscribeEvent?.()
      this.unsubscribeEvent = null
      this.config.dispose()

      // Dispose inline completion provider registration
      if (this.inlineCompletionProviderDisposable) {
        this.inlineCompletionProviderDisposable.dispose()
        this.inlineCompletionProviderDisposable = null
        this.inlineCompletionProviderKind = null
      }
      this.notebookCompletionProviderDisposable?.dispose()
      this.notebookCompletionProviderDisposable = null

      // Dispose inline completion provider resources
      this.inlineCompletionProvider.dispose()
      this.nextEditProvider.dispose()
      this.nextEditSuggestionManager.dispose()

      // Drop the dedicated Next Edit OutputChannel so it doesn't leak across
      // extension reloads.
      disposeLog()

      // Clear singleton instance
      managerSingleton.current = null
    }
  }
}
