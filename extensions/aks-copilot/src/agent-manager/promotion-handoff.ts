import type { aks_copilot_client } from "@aks-copilot/sdk/v2/client"

export interface PromoteHandoffInput {
  client: aks_copilot_client
  sessionId: string
  directory: string
  branch: string
}

export function handoffText(input: Omit<PromoteHandoffInput, "client" | "sessionId">): string {
  return [
    "<system-reminder>",
    "This session was moved to a git worktree.",
    `Use this as the current working directory: ${input.directory}`,
    `The worktree branch is: ${input.branch}`,
    "</system-reminder>",
  ].join("\n")
}

export async function recordPromotionHandoff(input: PromoteHandoffInput): Promise<void> {
  const payload = {
    sessionID: input.sessionId,
    directory: input.directory,
    noReply: true,
    parts: [
      {
        type: "text",
        text: handoffText(input),
        synthetic: true,
      },
    ],
  } as Parameters<aks_copilot_client["session"]["promptAsync"]>[0]

  await input.client.session.promptAsync(payload, { throwOnError: true })
}
