import * as vscode from "vscode"
import {
  extractPrefixSuffix,
  AutocompleteSuggestionContext,
  contextToAutocompleteInput,
  AutocompleteContextProvider,
  FillInAtCursorSuggestion,
  AutocompletePrompt,
  MatchingSuggestionResult,
  CostTrackingCallback,
  LLMRetrievalResult,
  PendingRequest,
  AutocompleteContext,
  LastSuggestionInfo,
} from "../../types"
import {
  findMatchingSuggestion as _findMatchingSuggestion,
  applyFirstLineOnly as _applyFirstLineOnly,
  MatchingSuggestionWithFillIn as _MatchingSuggestionWithFillIn,
} from "../inline-utils"
import { FimPromptBuilder } from "../FillInTheMiddle"
import type { aks_copilot_connection_service } from "../../../cli-backend"
import { ContextRetrievalService } from "../../continuedev/core/autocomplete/context/ContextRetrievalService"
import { VsCodeIde } from "../../continuedev/core/vscode-test-harness/src/VSCodeIde"
import { RecentlyVisitedRangesService } from "../../continuedev/core/vscode-test-harness/src/autocomplete/RecentlyVisitedRangesService"
import { RecentlyEditedTracker } from "../../continuedev/core/vscode-test-harness/src/autocomplete/recentlyEdited"
import type { AutocompleteServiceSettings } from "../../AutocompleteServiceManager"
import { FileIgnoreController } from "../../shims/FileIgnoreController"
import { AutocompleteTelemetry } from "../AutocompleteTelemetry"
import { notebookUri } from "../../continuedev/core/autocomplete/notebook"
import { ErrorBackoff } from "../ErrorBackoff"

export type Ctor<T = {}> = new (...a: any[]) => T

const MAX_SUGGESTIONS_HISTORY = 20

export function accessible(controller: FileIgnoreController, document: vscode.TextDocument): boolean {
  const uri = notebookUri(document.uri)
  return controller.validateAccess(uri?.fsPath ?? document.fileName)
}

/**
 * Minimum debounce delay in milliseconds.
 * The adaptive debounce delay will never go below this value, even when
 * average latencies are very fast.
 */
const MIN_DEBOUNCE_DELAY_MS = 150

/**
 * Initial debounce delay in milliseconds.
 * This value is used as the starting debounce delay before enough latency samples
 * are collected. Once LATENCY_SAMPLE_SIZE samples are collected, the debounce delay
 * is dynamically adjusted to the average of recent request latencies.
 */
const INITIAL_DEBOUNCE_DELAY_MS = 300

/**
 * Maximum debounce delay in milliseconds.
 * This caps the adaptive debounce delay to prevent excessive waiting times
 * even when latencies are high.
 */
const MAX_DEBOUNCE_DELAY_MS = 1000

/**
 * Number of latency samples to collect before using adaptive debounce delay.
 * Once this many samples are collected, the debounce delay becomes the average
 * of the stored latencies, updated after each request.
 */
const LATENCY_SAMPLE_SIZE = 10

export { MAX_SUGGESTIONS_HISTORY, LATENCY_SAMPLE_SIZE }

export type { CostTrackingCallback, AutocompletePrompt, MatchingSuggestionResult, LLMRetrievalResult }

export type MatchingSuggestionWithFillIn = _MatchingSuggestionWithFillIn

export function findMatchingSuggestion(
  scope: string,
  prefix: string,
  suffix: string,
  suggestionsHistory: FillInAtCursorSuggestion[],
): MatchingSuggestionWithFillIn | null {
  return _findMatchingSuggestion(scope, prefix, suffix, suggestionsHistory)
}

export function applyFirstLineOnly(
  result: MatchingSuggestionWithFillIn | null,
  prefix: string,
): MatchingSuggestionWithFillIn | null {
  return _applyFirstLineOnly(result, prefix)
}

/**
 * Command ID for tracking inline completion acceptance.
 * This command is executed after the user accepts an inline completion.
 */
export const INLINE_COMPLETION_ACCEPTED_COMMAND = "aks-copilot.autocomplete.inline-completion.accepted"

export function stringToInlineCompletions(text: string, position: vscode.Position): vscode.InlineCompletionItem[] {
  if (text === "") {
    return []
  }

  const item = new vscode.InlineCompletionItem(text, new vscode.Range(position, position), {
    command: INLINE_COMPLETION_ACCEPTED_COMMAND,
    title: "Autocomplete Accepted",
  })
  return [item]
}

export class AutocompleteInlineCompletionProviderBase {
  public suggestionsHistory: FillInAtCursorSuggestion[] = []
  /** Tracks all pending/in-flight requests */
  protected pendingRequests: PendingRequest[] = []
  protected fimPromptBuilder: FimPromptBuilder
  protected contextProvider: AutocompleteContextProvider
  protected connectionService: aks_copilot_connection_service
  protected costTrackingCallback: CostTrackingCallback
  protected getSettings: () => AutocompleteServiceSettings | null
  public readonly recentlyVisitedRangesService: RecentlyVisitedRangesService
  protected recentlyEditedTracker: RecentlyEditedTracker
  protected debounceTimer: NodeJS.Timeout | null = null
  /** The pending request associated with the current debounce timer (if any) */
  protected debouncedPendingRequest: PendingRequest | null = null
  protected isFirstCall: boolean = true
  public readonly ignoreController: Promise<FileIgnoreController>
  /** Abort controllers for in-flight FIM requests, scoped by file/notebook context. */
  protected fimAbortControllers = new Map<string, AbortController>()
  protected acceptedCommand: vscode.Disposable | null = null
  protected contextService: ContextRetrievalService | null = null
  protected debounceDelayMs: number = INITIAL_DEBOUNCE_DELAY_MS
  protected latencyHistory: number[] = []
  protected telemetry: AutocompleteTelemetry | null
  /** Information about the last suggestion shown to the user */
  protected lastSuggestion: LastSuggestionInfo | null = null
  /** Circuit breaker / exponential backoff for API errors */
  public readonly backoff = new ErrorBackoff()
  /** Optional callback fired once when a fatal (non-retriable) error is first detected */
  protected onFatalError: ((status: number | null) => void) | null = null
  /** Whether the fatal error notification has already been fired (avoid repeating) */
  protected fatalNotified = false

  constructor(
    context: vscode.ExtensionContext,
    modelId: string,
    connectionService: aks_copilot_connection_service,
    costTrackingCallback: CostTrackingCallback,
    getSettings: () => AutocompleteServiceSettings | null,
    workspacePath: string,
    telemetry: AutocompleteTelemetry | null = null,
    onFatalError?: (status: number | null) => void,
  ) {
    this.telemetry = telemetry
    this.connectionService = connectionService
    this.costTrackingCallback = costTrackingCallback
    this.getSettings = getSettings
    this.onFatalError = onFatalError ?? null

    this.ignoreController = (async () => {
      const ignoreController = new FileIgnoreController(workspacePath)
      await ignoreController.initialize()
      return ignoreController
    })()

    const ide = new VsCodeIde(context)
    this.contextService = new ContextRetrievalService(ide)
    this.contextProvider = {
      ide,
      contextService: this.contextService,
      modelId,
      ignoreController: this.ignoreController,
    }
    this.fimPromptBuilder = new FimPromptBuilder(this.contextProvider)

    this.recentlyVisitedRangesService = new RecentlyVisitedRangesService(ide)
    this.recentlyEditedTracker = new RecentlyEditedTracker(ide)

    this.acceptedCommand = vscode.commands.registerCommand(INLINE_COMPLETION_ACCEPTED_COMMAND, () => {
      this.telemetry?.captureAcceptSuggestion(this.lastSuggestion?.length)
      vscode.commands.executeCommand("setContext", "aks-copilot.new.autocomplete.hasSuggestions", false)
    })
  }
}

export interface AutocompleteInlineCompletionProviderBase {
  provideInlineCompletionItems(
    document: vscode.TextDocument,
    position: vscode.Position,
    context: vscode.InlineCompletionContext,
    token: vscode.CancellationToken,
  ): Promise<vscode.InlineCompletionItem[] | vscode.InlineCompletionList>
  provideInlineCompletionItems_Internal(
    document: vscode.TextDocument,
    position: vscode.Position,
    context: vscode.InlineCompletionContext,
    token: vscode.CancellationToken,
  ): Promise<vscode.InlineCompletionItem[] | vscode.InlineCompletionList>
  getPrompt(
    document: vscode.TextDocument,
    position: vscode.Position,
  ): Promise<{ prompt: AutocompletePrompt; prefix: string; suffix: string }>
  setModel(modelId: string): void
  processSuggestion(
    suggestionText: string,
    scope: string,
    prefix: string,
    suffix: string,
    telemetryContext: AutocompleteContext,
    languageId?: string,
  ): FillInAtCursorSuggestion
  updateSuggestions(fillInAtCursor: FillInAtCursorSuggestion): void
  recordLatency(latencyMs: number): void
  resetBackoff(): void
  dispose(): void
  disposeIgnoreController(): Promise<void>
  removePendingRequest(request: PendingRequest): void
  settleDebouncedPendingRequest(): void
  debouncedFetchAndCacheSuggestion(
    scope: string,
    prompt: AutocompletePrompt,
    prefix: string,
    suffix: string,
    languageId: string,
  ): Promise<void>
  fetchAndCacheSuggestion(
    scope: string,
    prompt: AutocompletePrompt,
    prefix: string,
    suffix: string,
    languageId: string,
  ): Promise<void>
  hasBalance(): Promise<boolean>
}
