export interface CompletionOptions extends BaseCompletionOptions {
  model: string
}

export interface CacheBehavior {
  cacheSystemMessage?: boolean
  cacheConversation?: boolean
}

export interface BaseCompletionOptions {
  temperature?: number
  topP?: number
  presencePenalty?: number
  frequencyPenalty?: number
  stop?: string[]
  maxTokens?: number
  raw?: boolean
  stream?: boolean
  reasoning?: boolean
  reasoningBudgetTokens?: number
  promptCaching?: boolean
}

export interface ModelCapability {
  uploadImage?: boolean
  tools?: boolean
}

export interface JSONEmbedOptions {
  apiBase?: string
  apiKey?: string
  model?: string
  deployment?: string
  apiType?: string
  apiVersion?: string
  maxEmbeddingChunkSize?: number
  maxEmbeddingBatchSize?: number

  // AWS options
  profile?: string

  // AWS and VertexAI Options
  region?: string

  // VertexAI and Watsonx Options
  projectId?: string
}

// TODO: We should consider renaming this to AutocompleteOptions.
export interface TabAutocompleteOptions {
  disable: boolean
  maxPromptTokens: number
  debounceDelay: number
  modelTimeout: number
  maxSuffixPercentage: number
  prefixPercentage: number
  maxSnippetPercentage: number
  transform?: boolean
  multilineCompletions: "always" | "never" | "auto"
  slidingWindowPrefixPercentage: number
  slidingWindowSize: number
  useCache: boolean
  onlyMyCode: boolean
  useRecentlyEdited: boolean
  useRecentlyOpened: boolean
  disableInFiles?: string[]
  useImports?: boolean
  showWhateverWeHaveAtXMs?: number
  // true = enabled, false = disabled, number = enabled with priority
  experimental_includeClipboard: boolean | number
  experimental_includeRecentlyVisitedRanges: boolean | number
  experimental_includeRecentlyEditedRanges: boolean | number
  experimental_enableStaticContextualization: boolean
}
