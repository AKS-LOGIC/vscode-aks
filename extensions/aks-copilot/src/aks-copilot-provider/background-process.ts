import type { aks_copilot_client } from "@aks-copilot/sdk/v2/client"

export async function stopSessionProcesses(
  client: aks_copilot_client | null,
  sessionID: string,
  directory: string,
): Promise<void> {
  if (!client) return
  await client.backgroundProcess
    .stopSession({ sessionID, directory })
    .catch((err: unknown) => console.warn("[aks-copilot New] aks_copilot_provider: Failed to stop background processes:", err))
}
