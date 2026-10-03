import { hasIndexingPlugin } from "@aks-copilot/indexing/detect"
import type { aks_copilot_client } from "@aks-copilot/sdk/v2"
import * as vscode from "vscode"

type PluginSpec = string | [string, Record<string, unknown>]

type ConfigLike = {
  plugin?: readonly PluginSpec[] | null
}

export type Features = {
  indexing: boolean
  sandboxControls: boolean
  backgroundSubagents: boolean
  speechToText: boolean
}

export function configFeatures(
  config?: ConfigLike | null,
  backgroundSubagents = false,
  remote = !!vscode.env.remoteName,
): Features {
  return {
    indexing: hasIndexingPlugin(config?.plugin ?? []),
    // The bubblewrap sandbox feature was removed (its seccomp helper had no
    // source in the tree), so its controls are never shown.
    sandboxControls: false,
    backgroundSubagents,
    speechToText: !remote,
  }
}

export async function serverFeatures(client: Pick<aks_copilot_client, "experimental">, dir: string) {
  if (!client.experimental?.capabilities?.get) return false
  try {
    const { data } = await client.experimental.capabilities.get({ directory: dir }, { throwOnError: true })
    return data?.backgroundSubagents === true
  } catch (error) {
    console.warn("[aks-copilot New] Failed to fetch server capabilities:", error)
    return false
  }
}
