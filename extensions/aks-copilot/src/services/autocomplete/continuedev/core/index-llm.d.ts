import type { ChatMessage, MockMessage, PromptLog, PromptTemplate } from "./index-chat"
import type { CompletionOptions, ModelCapability, TabAutocompleteOptions } from "./index-completion"
import type { ContextProviderName } from "./index-ide"
import type { Chunk } from "./index-misc"

export type ModelRole = "chat" | "edit" | "autocomplete" | "apply" | "repoMapFileSelection"
export type PromptTemplates = Record<string, any>

export interface IFimProvider {
  streamFim(prefix: string, suffix: string, signal: AbortSignal): AsyncGenerator<string>
}

type RequiredLLMOptions = "uniqueId" | "contextLength" | "completionOptions"

export interface ILLM extends Omit<LLMOptions, RequiredLLMOptions>, Required<Pick<LLMOptions, RequiredLLMOptions>> {
  get providerName(): string
  get underlyingProviderName(): string

  autocompleteOptions?: Partial<TabAutocompleteOptions>

  lastRequestId?: string

  streamComplete(
    prompt: string,
    signal: AbortSignal,
    options?: LLMFullCompletionOptions,
  ): AsyncGenerator<string, PromptLog>

  streamFim(
    prefix: string,
    suffix: string,
    signal: AbortSignal,
    options?: LLMFullCompletionOptions,
  ): AsyncGenerator<string, PromptLog>

  chat(messages: ChatMessage[], signal: AbortSignal, options?: LLMFullCompletionOptions): Promise<ChatMessage>

  rerank(query: string, chunks: Chunk[]): Promise<number[]>

  countTokens(text: string): number

  supportsFim(): boolean
}

export type ContextProviderType = "normal" | "query" | "submenu"
export type ContextIndexingType = "chunk" | "embeddings" | "fullTextSearch" | "codeSnippets"

export interface ContextProviderDescription {
  title: ContextProviderName
  displayTitle: string
  description: string
  renderInlineAs?: string
  type: ContextProviderType
  dependsOnIndexing?: ContextIndexingType[]
}

export type FetchFunction = (url: string | URL, init?: any) => Promise<any>

export interface LLMFullCompletionOptions extends BaseCompletionOptions {
  log?: boolean
}

export interface LLMInteractionBase {
  interactionId: string
  timestamp: number
}

export interface LLMInteractionStartChat extends LLMInteractionBase {
  kind: "startChat"
  messages: ChatMessage[]
  options: CompletionOptions
  provider: string
}

export interface LLMInteractionStartComplete extends LLMInteractionBase {
  kind: "startComplete"
  prompt: string
  options: CompletionOptions
  provider: string
}

export interface LLMInteractionStartFim extends LLMInteractionBase {
  kind: "startFim"
  prefix: string
  suffix: string
  options: CompletionOptions
  provider: string
}

export interface LLMInteractionChunk extends LLMInteractionBase {
  kind: "chunk"
  chunk: string
}

export interface LLMInteractionMessage extends LLMInteractionBase {
  kind: "message"
  message: ChatMessage
}

export interface LLMInteractionEnd extends LLMInteractionBase {
  promptTokens: number
  generatedTokens: number
  usage: Usage | undefined
}

export interface LLMInteractionSuccess extends LLMInteractionEnd {
  kind: "success"
}

export interface LLMInteractionCancel extends LLMInteractionEnd {
  kind: "cancel"
}

export interface LLMInteractionError extends LLMInteractionEnd {
  kind: "error"
  name: string
  message: string
}

export type LLMInteractionItem =
  | LLMInteractionStartChat
  | LLMInteractionStartComplete
  | LLMInteractionStartFim
  | LLMInteractionChunk
  | LLMInteractionMessage
  | LLMInteractionSuccess
  | LLMInteractionCancel
  | LLMInteractionError

// When we log a LLM interaction, we want to add the interactionId and timestamp
// in the logger code, so we need a type that omits these members from *each*
// member of the union. This can be done by using the distributive behavior of
// conditional types in Typescript.
//
// www.typescriptlang.org/docs/handbook/2/conditional-types.html#distributive-conditional-types
// https://stackoverflow.com/questions/57103834/typescript-omit-a-property-from-all-interfaces-in-a-union-but-keep-the-union-s
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never

export type LLMInteractionItemDetails = DistributiveOmit<LLMInteractionItem, "interactionId" | "timestamp">

export interface ILLMInteractionLog {
  logItem(item: LLMInteractionItemDetails): void
}

export interface ILLMLogger {
  createInteractionLog(): ILLMInteractionLog
}

export interface LLMOptions {
  model: string
  title?: string
  uniqueId?: string
  autocompleteOptions?: Partial<TabAutocompleteOptions>
  contextLength?: number
  maxStopWords?: number
  completionOptions?: CompletionOptions
  chatStreams?: MockMessage[][]
  apiKey?: string
  apiBase?: string
  useLegacyCompletionsEndpoint?: boolean
  capabilities?: ModelCapability
  env?: Record<string, string | number | boolean | undefined>
  promptTemplates?: Partial<Record<keyof PromptTemplates, PromptTemplate>>
  fimProvider?: IFimProvider // to call a aks-copilot provider definition
}

type RequireAtLeastOne<T, Keys extends keyof T = keyof T> = Pick<T, Exclude<keyof T, Keys>> &
  {
    [K in Keys]-?: Required<Pick<T, K>> & Partial<Pick<T, Exclude<Keys, K>>>
  }[Keys]

export interface CustomLLMWithOptionals {
  options: LLMOptions
  streamCompletion?: (
    prompt: string,
    signal: AbortSignal,
    options: CompletionOptions,
    fetch: (input: string | URL, init?: RequestInit) => Promise<Response>,
  ) => AsyncGenerator<string>
  streamChat?: (
    messages: ChatMessage[],
    signal: AbortSignal,
    options: CompletionOptions,
    fetch: (input: string | URL, init?: RequestInit) => Promise<Response>,
  ) => AsyncGenerator<ChatMessage | string>
}

/**
 * The LLM interface requires you to specify either `streamCompletion` or `streamChat` (or both).
 */
export type CustomLLM = RequireAtLeastOne<CustomLLMWithOptionals, "streamCompletion" | "streamChat">

export type ConfigMergeType = "merge" | "overwrite"
