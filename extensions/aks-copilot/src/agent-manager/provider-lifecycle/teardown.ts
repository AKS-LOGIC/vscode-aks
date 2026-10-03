import type { LifecycleHost } from "./types"
import type { aks_copilot_client } from "@aks-copilot/sdk/v2/client"
import type { ProjectContext } from "../project/context"
import { stopSessionProcesses } from "../../aks-copilot-provider/background-process"
import { getErrorMessage } from "../../aks-copilot-provider-utils"
import { routeProjectSession } from "../project/messages"
import { broken } from "../worktree-reconcile"



/** Remove a worktree's snapshot repository. Teardown must still complete if removal fails. */
export async function removeWorktreeSnapshot(host: LifecycleHost, root: string, dir: string): Promise<boolean> {
  try {
    await host.client().kilocode.removeSnapshot({ directory: root, worktree: dir }, { throwOnError: true })
    return true
  } catch (error) {
    host.log(`Failed to remove worktree snapshots: ${error}`)
    return false
  }
}

/** Re-home sessions to the project root so they stay reachable under Local. Never rejects. */
export async function moveSessionsToRoot(
  client: aks_copilot_client,
  host: LifecycleHost,
  root: string,
  ids: Iterable<string>,
): Promise<void> {
  const results = await Promise.allSettled(
    [...ids].map((sessionID) =>
      client.experimental.controlPlane.moveSession(
        { sessionID, destination: { directory: root }, moveChanges: false },
        { throwOnError: true },
      ),
    ),
  )
  const failed = results.filter((result) => result.status === "rejected")
  for (const result of failed) host.log(`Failed to move a worktree session to Local: ${result.reason}`)
  if (failed.length === 0) return
  host.notify(
    "The worktree was deleted, but some conversations could not be moved to Local. Conversation history is preserved.",
  )
}

/** Delete a worktree and dissociate its sessions. */
export async function deleteLifecycleWorktree(
  ctx: ProjectContext,
  host: LifecycleHost,
  worktreeId: string,
): Promise<null> {
  const state = ctx.peekState()
  if (!state) return null
  const worktree = state.getWorktree(worktreeId)
  if (!worktree) {
    host.log(`Worktree ${worktreeId} not found in state`)
    return null
  }
  const fail = (message: string) => {
    host.post({ type: "error", code: "agentManager.worktreeDeleteFailed", projectId: ctx.id, worktreeId, message })
    return null
  }
  const managed = state.getSessions(worktreeId)
  const retained = new Set(managed.map((session) => session.id))
  let client: aks_copilot_client
  try {
    client = host.client()
    const [status, permissions, questions, sessions] = await Promise.all([
      client.session.status({ directory: worktree.path }, { throwOnError: true }),
      client.permission.list({ directory: worktree.path }, { throwOnError: true }),
      client.question.list({ directory: worktree.path }, { throwOnError: true }),
      client.experimental.session.list(
        { directory: worktree.path, archived: true, roots: false, limit: Number.MAX_SAFE_INTEGER },
        { throwOnError: true },
      ),
    ])
    if (
      status.data === undefined ||
      permissions.data === undefined ||
      questions.data === undefined ||
      sessions.data === undefined
    )
      throw new Error("Deletion safety checks returned no data")
    sessions.data.forEach((session) => retained.add(session.id))
    const active = Object.values(status.data).some((value) => value.type !== "idle")
    if (active || permissions.data.length > 0 || questions.data.length > 0)
      return fail("Cannot delete a worktree while a session is active or waiting for input")
  } catch (error) {
    host.log(`Failed to verify worktree deletion safety: ${error}`)
    return fail("Cannot verify worktree sessions before deletion")
  }
  // Stop pollers before cleanup. State is removed only after PTYs and disk are gone so a failed
  // process cleanup cannot leave a live shell rooted in an untracked worktree.
  try {
    host.skipStats(worktreeId)
    host.stopDiffs(worktree.path, managed)
    await host.removeRun(worktreeId)
  } catch (error) {
    host.unskipStats(worktreeId)
    host.log(`Failed to stop worktree services: ${error}`)
    return fail("Failed to stop worktree services before deletion")
  }
  const cleared = await host.clearRun(worktreeId).catch((error) => {
    host.log(`Failed to stop the Run script: ${error}`)
    return false
  })
  if (!cleared) {
    host.unskipStats(worktreeId)
    return fail("Failed to stop the Run script before deleting the worktree")
  }
  const branch = worktree.branchOwned === false ? undefined : (worktree.originalBranch ?? worktree.branch)
  let releasePtyCleanup: () => void
  try {
    await host.sessions.abort(managed.map((session) => session.id))
    await Promise.all(managed.map((session) => stopSessionProcesses(client, session.id, worktree.path)))
    releasePtyCleanup = await host.acquirePtyCleanup(worktree.path)
  } catch (error) {
    host.log(`Failed to stop worktree processes: ${error}`)
    host.unskipStats(worktreeId)
    return fail(`Failed to stop worktree processes: ${getErrorMessage(error)}`)
  }
  try {
    // The rename is the point of no return. Git bookkeeping (prune, branch delete) finishes under
    // the git lock afterwards so a pool refill in progress cannot block the deletion; the manager
    // flushes it on project dispose.
    await ctx.worktreeManager().detachWorktree(worktree.path, branch)
    // Conversations live in the backend database whatever their location; the move only re-homes
    // them to the project root so they stay reachable under Local. A failed move keeps the
    // history and must not leave a row for a directory that is already gone, which would make
    // the worktree undeletable.
    await moveSessionsToRoot(client, host, ctx.root, retained)
    state.removeWorktree(worktreeId)
    host.removePR(worktreeId)
    host.forgetName(worktreeId)
    for (const sessionID of retained) routeProjectSession(host.sessions, ctx.id, sessionID, ctx.root, ctx.generation)
    host.post({ type: "agentManager.worktreeDeleted", projectId: ctx.id, worktreeId })
    host.push()
    host.log(`Deleted worktree ${worktreeId}${branch ? ` (${branch})` : ""}`)
    // Checkpoint cleanup verifies under its own lock that the worktree directory is absent, so it
    // can run after the row is gone. Failure only leaves checkpoint data behind.
    void removeWorktreeSnapshot(host, ctx.root, worktree.path).then((removed) => {
      if (removed) return
      host.notify(
        "The worktree was deleted, but its checkpoint data could not be removed. Conversation history is preserved.",
      )
    })
  } catch (error) {
    host.unskipStats(worktreeId)
    host.log(`Failed to delete worktree ${worktreeId}: ${error}`)
    return fail(`Failed to delete worktree: ${getErrorMessage(error)}`)
  } finally {
    releasePtyCleanup()
  }
  return null
}

/**
 * Remove a stale worktree entry from state without touching the filesystem.
 *
 * With `keepSessions`, the worktree's conversations are moved to Local instead of being dropped with
 * the row: the directory is unrecoverable, but the history is not, and losing it silently is worse
 * than an extra row under Local.
 */
export async function removeStaleLifecycleWorktree(
  ctx: ProjectContext,
  host: LifecycleHost,
  worktreeId: string,
  keepSessions = false,
): Promise<null> {
  const state = ctx.peekState()
  if (!state) return null
  // Either signal is proof enough: the presence probe saw it disappear, or the health reconcile
  // classified it as something that cannot answer.
  // `unavailable` is not proof of anything, so it must not authorize an entry-dropping removal.
  const unhealthy = ctx.report?.entries.some((entry) => entry.id === worktreeId && broken(entry.health)) === true
  if (!ctx.stale.has(worktreeId) && !unhealthy) {
    host.log(`Ignored stale removal for non-stale worktree ${worktreeId}`)
    return null
  }

  const worktree = state.getWorktree(worktreeId)
  if (!worktree) {
    ctx.stale.delete(worktreeId)
    host.push()
    return null
  }

  await host.removeRun(worktreeId)
  if (!(await host.clearRun(worktreeId))) {
    host.post({ type: "error", message: "Failed to stop the Run script before removing the worktree" })
    return null
  }
  try {
    const releasePtyCleanup = await host.acquirePtyCleanup(worktree.path)
    releasePtyCleanup()
  } catch (error) {
    // Nothing on this path deletes files, so a terminal that cannot be stopped is not a reason to
    // refuse. Refusing was a dead end: for an `unregistered` worktree the directory still exists, so
    // dropping the row is the only action the UI offers, and it failed with a message about terminals
    // — a problem the user cannot act on, reported instead of the one they asked to fix. The terminal
    // keeps running against a directory that is still there; the row is what they asked to remove.
    host.log(`Removing stale worktree ${worktreeId} without backend terminal cleanup: ${error}`)
  }
  host.forgetName(worktreeId)
  const kept = keepSessions ? state.getSessions(worktreeId) : []
  // Detach before removing the row: removeWorktree() deletes the sessions that still point at it.
  for (const session of kept) state.moveSession(session.id, null)
  const orphaned = state.removeWorktree(worktreeId)
  host.stopDiffs(worktree.path, [...orphaned, ...kept])
  for (const session of [...orphaned, ...kept]) host.sessions.clearDirectory(session.id)
  for (const session of kept) routeProjectSession(host.sessions, ctx.id, session.id, ctx.root, ctx.generation)
  ctx.stale.delete(worktreeId)
  host.push()
  const suffix = kept.length > 0 ? `, kept ${kept.length} session(s) under Local` : ""
  host.log(`Removed stale worktree entry ${worktreeId} (${worktree.branch})${suffix}`)
  return null
}

/** Stop a session and remove it from Agent Manager. */
export async function closeLifecycleSession(
  ctx: ProjectContext,
  host: LifecycleHost,
  sessionId: string,
): Promise<null> {
  const state = ctx.peekState()
  const dir = state?.directoryFor(sessionId) ?? host.sessions.directories()?.get(sessionId) ?? ctx.root ?? process.cwd()
  await host.sessions.abort([sessionId])
  host.sessions.forget(sessionId)
  try {
    await stopSessionProcesses(host.client(), sessionId, dir)
  } catch (err) {
    host.log("onCloseSession: client not available:", err)
  }

  state?.removeSession(sessionId)
  host.sessions.clearDirectory(sessionId)
  if (state) host.push()
  host.log(`Closed session ${sessionId}`)
  return null
}