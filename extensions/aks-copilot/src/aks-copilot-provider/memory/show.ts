import * as vscode from "vscode"
import { retry } from "../../services/cli-backend/retry"
import { getErrorMessage } from "../../aks-copilot-provider-utils"
import {
  NO_PROJECT,
  STORED_LIMIT,
  count,
  memory,
  stored,
  type aks_copilot_provider_memory_input,
} from "./helpers"

/**
 * Show the memory quick-pick (status or full view). Extracted from the memory
 * provider class; takes the input/cache seams explicitly.
 */
export async function showMemoryUi(
  input: aks_copilot_provider_memory_input,
  cache: (dir: string, msg: unknown) => void,
  sessionID: string | undefined,
  mode: "status" | "show",
): Promise<void> {
  const client = input.client()
  if (!client) {
    input.post({ type: "memoryLoaded", sessionID, error: "Not connected to CLI backend" })
    return
  }

  const api = memory(client)
  if (!api) {
    input.post({ type: "memoryLoaded", sessionID, error: "Memory unavailable in CLI backend" })
    return
  }

  try {
    const directory = input.dir(sessionID ?? input.session()?.id)
    if (!directory) {
      input.post({ type: "memoryLoaded", sessionID, error: NO_PROJECT })
      return
    }
    const [{ data: show }, { data: status }] = await Promise.all([
      retry(() => api.show({ directory }, { throwOnError: true })),
      retry(() => api.status({ directory }, { throwOnError: true })),
    ])
    const msg = { type: "memoryLoaded", sessionID, status }
    cache(directory, msg)
    input.post(msg)
    const items = stored(show.items)
    if (mode === "show" && items.length === 0) {
      void vscode.window.showInformationMessage(
        "This project doesn't have any memory yet. It will start showing after you use aks_copilot.",
      )
      return
    }
    const entries: vscode.QuickPickItem[] = [
      {
        label: `${status.state.enabled ? "Enabled" : "Disabled"} · ${status.state.scope}`,
        description: status.state.autoConsolidate ? "Auto-save on" : "Auto-save off",
      },
      { label: "Storage", detail: status.root },
      {
        label: "Sources",
        description: `project.md ${count(show.sources.project)} · environment.md ${count(show.sources.environment)} · corrections.md ${count(show.sources.corrections)}`,
      },
      {
        label: "Index",
        description: `${status.index.estimatedTokens.toLocaleString()} estimated tokens`,
      },
    ]
    if (mode === "show") {
      const shown = items.slice(0, STORED_LIMIT)
      entries.push(
        {
          label: "Stored memory",
          description:
            shown.length < items.length ? `${shown.length} of ${items.length} shown` : `${shown.length} shown`,
        },
        ...shown.map((label) => ({ label })),
      )
    }
    void vscode.window.showQuickPick(entries, {
      title: mode === "show" ? "Memory" : "Memory status",
      placeHolder: mode === "show" ? "Stored project memory" : "Project memory status",
      matchOnDescription: true,
      matchOnDetail: true,
    })
  } catch (err) {
    console.error("[aks-copilot New] aks_copilot_provider: Failed to show memory:", err)
    input.post({ type: "memoryLoaded", sessionID, error: getErrorMessage(err) || "Failed to show memory" })
  }
}
