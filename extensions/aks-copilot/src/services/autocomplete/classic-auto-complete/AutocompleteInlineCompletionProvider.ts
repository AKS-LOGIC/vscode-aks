import { AutocompleteInlineCompletionProviderBase } from "./provider/base"
import { withCompletion } from "./provider/completion"
import { withDebounce } from "./provider/debounce"
import { withProviderLifecycle } from "./provider/lifecycle"

export {
  accessible,
  findMatchingSuggestion,
  applyFirstLineOnly,
  stringToInlineCompletions,
  INLINE_COMPLETION_ACCEPTED_COMMAND,
} from "./provider/base"
export type {
  CostTrackingCallback,
  AutocompletePrompt,
  MatchingSuggestionResult,
  LLMRetrievalResult,
  MatchingSuggestionWithFillIn,
} from "./provider/base"

export class AutocompleteInlineCompletionProvider extends withProviderLifecycle(
  withDebounce(withCompletion(AutocompleteInlineCompletionProviderBase)),
) {}
