import type { aks_copilot_client } from "@aks-copilot/sdk/v2/client"

export async function hasGit(client: aks_copilot_client, directory: string): Promise<boolean> {
  return Promise.resolve()
    .then(() => client.project.current({ directory }))
    .then((r) => r.data?.vcs === "git")
    .catch(() => false)
}
