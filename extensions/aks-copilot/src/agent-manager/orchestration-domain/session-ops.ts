import type { Target, Located } from "./types"
import { OrchestrationError } from "./types"
import { sameManagedDirectory, missing, directory, truncate } from "./shared"
import * as fs from "fs"
import type { aks_copilot_client } from "@aks-copilot/sdk/v2/client"
import type { ManagedSession, WorktreeStateManager } from "../WorktreeStateManager"
import { SNAPSHOT_INITIALIZATION } from "../constants"



// Verify the target session and return its authoritative directory plus display name, so error
// messages can echo exact IDs back to the caller. Reply routes may provide a verified directory.
export async function locate(input: Target): Promise<Located> {
  const managed = input.state.getSession(input.sessionID) ?? input.managed
  if (managed && managed.id !== input.sessionID)
    throw new OrchestrationError("unknown_session", "The session is not managed by this Agent Manager workspace")
  const dir = input.directory ?? (managed ? directory(input.root, input.state, managed) : undefined)
  if (!managed && !input.directory)
    throw new OrchestrationError("unknown_session", "The session is not managed by this Agent Manager workspace")
  if (
    !dir ||
    !(await fs.promises.access(dir).then(
      () => true,
      () => false,
    ))
  ) {
    throw new OrchestrationError("stale_session", "The managed session directory is no longer available")
  }
  const response = await input.client.session.get({ sessionID: input.sessionID, directory: dir })
  if (response.error || !response.data) {
    if (missing(response.error)) throw new OrchestrationError("stale_session", "The managed session no longer exists")
    throw new OrchestrationError("host_error", "The managed session could not be verified")
  }
  if (!(await sameManagedDirectory(response.data.directory, dir))) {
    throw new OrchestrationError("cross_workspace", "The managed session belongs to a different workspace directory")
  }
  return { dir, name: response.data.title.trim() || input.sessionID }
}

export async function blocked(input: Target, dir: string, name: string, questions?: "dismiss"): Promise<string | undefined> {
  const [perms, qs] = await Promise.all([
    input.client.permission.list({ directory: dir }),
    input.client.question.list({ directory: dir }),
  ])
  if (perms.error || qs.error)
    throw new OrchestrationError("host_error", "The managed session blockers could not be read")
  const mine = (qs.data ?? []).filter((value) => value.sessionID === input.sessionID)
  const first = questions === "dismiss" ? undefined : mine.at(0)
  if (first) {
    const detail = mine
      .map((value) => {
        const list = value.questions
          .map((info, index) => {
            const labels = info.options.slice(0, 8).map((option) => option.label)
            return `${index + 1}. "${truncate(info.question, 200)}"${labels.length ? ` (options: ${labels.join(", ")})` : ""}`
          })
          .join("; ")
        return `questionID "${value.id}": ${list}`
      })
      .join(" | ")
    const count = first.questions.length
    const more = mine.length > 1 ? ` Pending request IDs: ${mine.map((value) => value.id).join(", ")}.` : ""
    return `The managed session ${input.sessionID} ("${name}") is waiting for input. Pending question requests: ${detail}. Call agent_manager with action "answer", sessionID "${input.sessionID}", questionID "${first.id}", and one label array per question in that request (${count} total), in order, before prompting.${more}`
  }
  if ((perms.data ?? []).some((value) => value.sessionID === input.sessionID)) {
    return `The managed session ${input.sessionID} ("${name}") has a pending permission request; resolve it in Agent Manager before prompting`
  }
  return undefined
}

export async function prompt(input: {
  client: aks_copilot_client
  root: string
  state: WorktreeStateManager
  sessionID: string
  text: string
  messageID: string
  signal?: AbortSignal
  managed?: ManagedSession
  directory?: string
  questions?: "dismiss"
  model?: { providerID: string; modelID: string }
  variant?: string
  agent?: string
  metadata?: Record<string, unknown>
}): Promise<void> {
  if (input.signal?.aborted) return
  const target = await locate(input)
  const blocker = await blocked(input, target.dir, target.name, input.questions)
  if (blocker) throw new OrchestrationError("unavailable_session", blocker)
  if (input.signal?.aborted) return
  await input.client.session.promptAsync(
    {
      sessionID: input.sessionID,
      directory: target.dir,
      messageID: `msg_agent_manager_${input.messageID}`,
      parts: [{ type: "text", text: input.text, ...(input.metadata ? { metadata: input.metadata } : {}) }],
      model: input.model,
      variant: input.variant,
      agent: input.agent,
      snapshotInitialization: SNAPSHOT_INITIALIZATION,
    },
    { throwOnError: true },
  )
}

export async function answer(input: {
  client: aks_copilot_client
  root: string
  state: WorktreeStateManager
  sessionID: string
  questionID?: string
  answers: string[][]
  managed?: ManagedSession
}): Promise<{ questionID: string }> {
  const dir = (await locate(input)).dir
  const listed = await input.client.question.list({ directory: dir })
  if (listed.error) throw new OrchestrationError("host_error", "The managed session questions could not be read")
  const mine = (listed.data ?? []).filter((value) => value.sessionID === input.sessionID)
  if (mine.length === 0) {
    // The caller may have mixed up lookalike session IDs. Point at the sessions that
    // actually hold pending questions so one retry with the right ID resolves it.
    const others = (listed.data ?? []).map((value) => `${value.sessionID} (question ${value.id})`)
    const hint = others.length ? ` Sessions with pending questions: ${others.join(", ")}.` : ""
    throw new OrchestrationError("unavailable_session", `The managed session has no pending question to answer.${hint}`)
  }
  let target = mine[0]
  if (input.questionID) {
    const found = mine.find((value) => value.id === input.questionID)
    if (!found)
      throw new OrchestrationError(
        "unavailable_session",
        `The session has no pending question ${input.questionID}; pending: ${mine.map((value) => value.id).join(", ")}`,
      )
    target = found
  } else if (mine.length > 1) {
    throw new OrchestrationError(
      "unavailable_session",
      `Several questions are pending: ${mine.map((value) => value.id).join(", ")}. Name one with questionID.`,
    )
  }
  if (input.answers.length !== target.questions.length) {
    throw new OrchestrationError(
      "unavailable_session",
      `Question ${target.id} expects one answer array per question (${target.questions.length}), received ${input.answers.length}`,
    )
  }
  await input.client.question.reply(
    { requestID: target.id, answers: input.answers, directory: dir },
    { throwOnError: true },
  )
  return { questionID: target.id }
}

export function move(input: {
  state: WorktreeStateManager
  sessionID: string
  sectionID: string | null
  managed?: ManagedSession
}): void {
  const session = input.state.getSession(input.sessionID) ?? input.managed
  if (!session || session.id !== input.sessionID)
    throw new OrchestrationError("unknown_session", "The session is not managed by this Agent Manager workspace")
  if (!session.worktreeId) {
    if (input.sectionID === null) return
    throw new OrchestrationError(
      "unavailable_session",
      "Only sessions attached to a worktree can be assigned to a section",
    )
  }
  if (input.sectionID !== null && !input.state.getSection(input.sectionID)) {
    throw new OrchestrationError("unknown_section", "The target section is not managed by this Agent Manager workspace")
  }
  input.state.moveToSection([session.worktreeId], input.sectionID)
}