import type { aks_copilot_client } from "@aks-copilot/sdk/v2"
import * as vscode from "vscode"

type PluginSpec = string | [string, Record<string, unknown>]

type ConfigLike = {
  plugin?: readonly PluginSpec[] | null
}

/** The engine's indexing plugin, in either package form. */
const INDEXING_PLUGINS = new Set(["kilo-indexing", "@kilocode/kilo-indexing"])

function hasIndexingPlugin(plugins: readonly PluginSpec[]): boolean {
  return plugins.some((spec) => {
    const name = typeof spec === "string" ? spec : spec[0]
    return typeof name === "string" && INDEXING_PLUGINS.has(name.replace(/@[^/]+$/, ""))
  })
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
