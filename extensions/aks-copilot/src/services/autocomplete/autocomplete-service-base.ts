import * as vscode from "vscode"
import type { aks_copilot_connection_service } from "../cli-backend"
import type { AutocompleteCodeActionProvider } from "./AutocompleteCodeActionProvider"
import type { AutocompleteStatusBar } from "./AutocompleteStatusBar"
import type { AutocompleteInlineCompletionProvider } from "./classic-auto-complete/AutocompleteInlineCompletionProvider"
import type { NextEditInlineCompletionProvider } from "./next-edit/NextEditInlineCompletionProvider"
import type { NextEditSuggestionManager } from "./next-edit/NextEditSuggestionManager"
import type { AutocompleteServiceSettings } from "./autocomplete-service-support"

/** Singleton holder shared between the base and the entry class statics. */
export const managerSingleton: { current: unknown } = { current: null }

export class AutocompleteServiceManagerBase {
  protected connectionService!: aks_copilot_connection_service
  protected context!: vscode.ExtensionContext
  protected settings: AutocompleteServiceSettings | null = null
  protected routeKey: string | null = null

  protected taskId: string | null = null

  protected statusBar: AutocompleteStatusBar | null = null
  protected sessionCost = 0
  protected completionCount = 0
  protected sessionStartTime = Date.now()

  protected snoozeTimer: NodeJS.Timeout | null = null

  public codeActionProvider!: AutocompleteCodeActionProvider
  public inlineCompletionProvider!: AutocompleteInlineCompletionProvider
  public nextEditProvider!: NextEditInlineCompletionProvider
  public nextEditSuggestionManager!: NextEditSuggestionManager
  protected inlineCompletionProviderDisposable: vscode.Disposable | null = null
  protected notebookCompletionProviderDisposable: vscode.Disposable | null = null
  protected inlineCompletionProviderKind: "classic" | "next-edit" | null = null
  protected unsubscribeState: (() => void) | null = null
  protected unsubscribeEvent: (() => void) | null = null
  protected config!: vscode.Disposable
  protected ignoreControllerSync: { validateAccess(fsPath: string): boolean } | null = null

  protected updateStatusBar(): void {
    throw new Error("not implemented")
  }

  isSnoozed(): boolean {
    throw new Error("not implemented")
  }
}
