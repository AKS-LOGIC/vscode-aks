import * as vscode from "vscode"
import { getAutocompleteModel } from "../../shared/autocomplete-models"

const CONFIG_SECTION = "aks-copilot.new.autocomplete"

export { fimModel as notebookModel } from "./fim"

export function selector(kind: "classic" | "next-edit"): vscode.DocumentSelector {
  return kind === "classic" ? [{ scheme: "file" }, { scheme: "vscode-notebook-cell" }] : [{ scheme: "file" }]
}

export interface AutocompleteServiceSettings {
  enableAutoTrigger?: boolean
  enableSmartInlineTaskKeybinding?: boolean
  enableChatAutocomplete?: boolean
  provider?: string
  model?: string
  snoozeUntil?: number
}

export function readSettings(): AutocompleteServiceSettings {
  const config = vscode.workspace.getConfiguration(CONFIG_SECTION)
  const info = getAutocompleteModel(config.get<string>("provider"), config.get<string>("model"))
  return {
    enableAutoTrigger: config.get<boolean>("enableAutoTrigger") ?? true,
    enableSmartInlineTaskKeybinding: config.get<boolean>("enableSmartInlineTaskKeybinding") ?? true,
    enableChatAutocomplete: config.get<boolean>("enableChatAutocomplete") ?? true,
    provider: info.providerID,
    model: info.modelID,
    snoozeUntil: config.get<number>("snoozeUntil"),
  }
}

export async function writeSettings(patch: Partial<AutocompleteServiceSettings>): Promise<void> {
  const config = vscode.workspace.getConfiguration(CONFIG_SECTION)
  for (const [key, value] of Object.entries(patch)) {
    await config.update(key, value, vscode.ConfigurationTarget.Global)
  }
}
