import type { aks_copilot_client, Session } from "@aks-copilot/sdk/v2/client"
import { getErrorMessage } from "../aks-copilot-provider-utils"
import type { AgentManagerOutMessage } from "./types"
import { PLATFORM } from "./constants"
import { initContextState } from "./project/init"
import type { ProjectContext } from "./project/context"
import type { ManagedSession } from "./WorktreeStateManager"
import type { CreateWorktreeResult, WorktreeManager } from "./WorktreeManager"
import type { CreateWorktreeOnDiskOptions, CreateWorktreeOnDiskResult } from "./worktree-create"
import { recordPromotionHandoff } from "./promotion-handoff"
import { stopSessionProcesses } from "../aks-copilot-provider/background-process"
import { routeProjectSession } from "./project/messages"
import { Timing } from "./creation-timing"
import { plan, type Start } from "./creation-plan"
import { copyEnvFiles } from "./env-copy"
import { runWorktreeSetupScript } from "./setup-script-task"
import { broken } from "./worktree-reconcile"
import type { PanelContext } from "./host"
import type { CreationBoot, LifecycleHost } from "./provider-lifecycle/types"
import { removeWorktreeSnapshot, moveSessionsToRoot, deleteLifecycleWorktree, removeStaleLifecycleWorktree, closeLifecycleSession } from "./provider-lifecycle/teardown"
import { runLifecycleSetup, prepareSession, beginBoot, createLifecycleWorktree, promoteLifecycleSession } from "./provider-lifecycle/creation"
export { runLifecycleSetup, prepareSession, beginBoot, createLifecycleWorktree, promoteLifecycleSession } from "./provider-lifecycle/creation"
export { removeWorktreeSnapshot, moveSessionsToRoot, deleteLifecycleWorktree, removeStaleLifecycleWorktree, closeLifecycleSession } from "./provider-lifecycle/teardown"
export type { CreationBoot, LifecycleHost } from "./provider-lifecycle/types"
import { lifecycleSessions } from "./provider-lifecycle/types"
export { lifecycleSessions } from "./provider-lifecycle/types"

/** Add a new or existing session to an existing worktree. */
export async function addSessionToLifecycleWorktree(
  ctx: ProjectContext,
  host: LifecycleHost,
  worktreeId: string,
  sessionId?: string,
): Promise<null> {
  let client: aks_copilot_client
  try {
    client = host.client()
  } catch (err) {
    host.log("onAddSessionToWorktree: client not available:", err)
    host.post({ type: "error", message: "Not connected to CLI backend" })
    return null
  }

  const state = ctx.peekState()
  if (!state) return null

  const worktree = state.getWorktree(worktreeId)
  if (!worktree) {
    host.log(`Worktree ${worktreeId} not found`)
    return null
  }

  if (sessionId) {
    if (state.getSession(sessionId)) state.moveSession(sessionId, worktreeId)
    else state.addSession(sessionId, worktreeId)
    host.register(sessionId, worktree.path)
    host.push()
    host.post({ type: "agentManager.sessionAdded", sessionId, worktreeId })
    host.capture("Agent Manager Session Started", {
      source: PLATFORM,
      sessionId,
      worktreeId,
      existing: true,
    })
    host.log(`Added existing session ${sessionId} to worktree ${worktreeId}`)
    return null
  }

  let session: Session
  try {
    const metadata = await host.metadata(client, worktree.path)
    const { data } = await client.session.create(
      { directory: worktree.path, platform: PLATFORM, metadata },
      { throwOnError: true },
    )
    session = data
  } catch (error) {
    const err = getErrorMessage(error)
    host.post({ type: "error", message: `Failed to create session: ${err}` })
    host.capture("Agent Manager Session Error", {
      source: PLATFORM,
      error: err,
      context: "addSessionToWorktree",
      worktreeId,
    })
    return null
  }

  state.addSession(session.id, worktreeId)
  host.register(session.id, worktree.path)
  host.push()
  host.post({ type: "agentManager.sessionAdded", sessionId: session.id, worktreeId })
  host.sessions.register(session)

  host.capture("Agent Manager Session Started", {
    source: PLATFORM,
    sessionId: session.id,
    worktreeId,
  })
  host.log(`Added session ${session.id} to worktree ${worktreeId}`)
  return null
}

export type { WorktreeManager }
