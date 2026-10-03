import { runWorktreeSetupScript } from "../setup-script-task"
import { copyEnvFiles } from "../env-copy"
import { plan, type Start } from "../creation-plan"
import type { Session } from "@aks-copilot/sdk/v2/client"
import { Timing } from "../creation-timing"
import type { CreationBoot, LifecycleHost } from "./types"
import type { ProjectContext } from "../project/context"
import { initContextState } from "../project/init"
import { removeWorktreeSnapshot } from "./teardown"
import { PLATFORM } from "../constants"
import { recordPromotionHandoff } from "../promotion-handoff"
import { getErrorMessage } from "../../aks-copilot-provider-utils"



export async function runLifecycleSetup(
  input: Parameters<typeof runWorktreeSetupScript>[0],
  env: Parameters<typeof runWorktreeSetupScript>[1],
  output: (message: string) => void,
  early?: () => Promise<void>,
): Promise<void> {
  await copyEnvFiles(env.repoPath, env.worktreePath, (msg) => output(`[EnvCopy] ${msg}`))
  if (!input.service?.hasScript()) await early?.()
  try {
    await runWorktreeSetupScript(input, env)
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error)
    output(`[AgentManager] Setup script error: ${msg}`)
    input.post({
      type: "agentManager.worktreeSetup",
      status: "error",
      message: `Setup script failed: ${msg}`,
      projectId: input.projectId,
      branch: input.branch,
      worktreeId: input.worktreeId,
    })
  }
}

/** Setup calls the optional early step only after copying .env files. */
export async function prepareSession(
  start: Start,
  setup: (early?: () => Promise<void>) => Promise<void>,
  create: () => Promise<Session | null>,
) {
  const result = Promise.withResolvers<{ session: Session | null; ready: Promise<void>; done: Promise<void> }>()
  const ready = Promise.withResolvers<void>()
  const pending = { created: false }
  const provision = async () => {
    if (pending.created) return
    pending.created = true
    const session = await create()
    ready.resolve()
    result.resolve({ session, ready: ready.promise, done })
  }
  const done = Promise.resolve()
    .then(() => setup(start === "immediate" ? provision : undefined))
    .then(provision)
  // The caller owns completion, including failures after the early result.
  void done.catch(result.reject)
  return result.promise
}

/**
 * Start a directory boot without blocking its caller. The error is retained and
 * rethrown when `metadata` is awaited, so a setup failure before that point
 * cannot leave an unhandled rejection.
 */
export function beginBoot(start: () => Promise<Record<string, unknown>>, timing?: Timing): CreationBoot {
  const at = timing?.now() ?? performance.now()
  const pending = (async () => start())()
  void pending.catch(() => undefined)
  return { at, metadata: () => pending }
}

/** Create a new worktree with an auto-created first session. */
export async function createLifecycleWorktree(
  ctx: ProjectContext,
  host: LifecycleHost,
  opts: { baseBranch?: string; branchName?: string },
): Promise<{ session: Session; ready: Promise<void> } | null> {
  const timing = Timing.start(`create ${opts.branchName ?? "worktree"}`, host.log)

  await initContextState(ctx, host.log)
  timing.mark("context")

  const created = await host.createOnDisk({ baseBranch: opts.baseBranch, branchName: opts.branchName })
  timing.mark("create")
  if (!created) {
    timing.end()
    return null
  }

  const prepared = await prepareSession(
    plan({ setupScript: host.hasScript() }),
    async (early) => {
      await host.runSetup(created.result.path, created.result.branch, created.worktree.id, early)
      timing.mark("setup")
    },
    () => {
      const boot = beginBoot(() => host.metadata(host.client(), created.result.path), timing)
      return host.createSession(created.result.path, created.result.branch, created.worktree.id, boot, timing)
    },
  )
  const { session, ready } = prepared
  await prepared.done
  if (!session) {
    let releasePtyCleanup: () => void
    try {
      releasePtyCleanup = await host.acquirePtyCleanup(created.result.path)
    } catch (error) {
      host.log("Failed to remove worktree PTYs:", error)
      timing.mark("cleanup")
      timing.end()
      return null
    }
    try {
      await ctx.worktreeManager().removeWorktree(created.result.path, created.result.branch)
      await removeWorktreeSnapshot(host, ctx.root, created.result.path)
      ctx.peekState()?.removeWorktree(created.worktree.id)
      host.push()
    } catch (error) {
      host.log("Failed to remove worktree after session creation failed:", error)
    } finally {
      releasePtyCleanup()
    }
    timing.mark("cleanup")
    timing.end()
    return null
  }

  const state = ctx.peekState()!
  state.addSession(session.id, created.worktree.id)
  if (!opts.branchName && host.autoName().enabled) state.armAutoName(created.worktree.id, session.id)
  host.register(session.id, created.result.path)
  timing.mark("state")
  // Push state before registerSession so the webview's sessionCreated handler
  // sees the worktree mapping and routes the session to the worktree tab.
  host.notifyReady(session.id, created.result, created.worktree.id)
  host.sessions.register(session)
  timing.mark("ready")
  const span = timing.end()
  host.capture("Agent Manager Session Started", {
    source: PLATFORM,
    sessionId: session.id,
    worktreeId: created.worktree.id,
    branch: created.result.branch,
    durationMs: span.total,
    ...span.phases,
  })
  host.log(`Created worktree ${created.worktree.id} with session ${session.id}`)
  return { session, ready }
}

/** Promote a session: create a worktree and move the session into it. */
export async function promoteLifecycleSession(
  ctx: ProjectContext,
  host: LifecycleHost,
  sessionId: string,
): Promise<null> {
  await initContextState(ctx, host.log)
  const created = await host.createOnDisk({})
  if (!created) return null

  // Run setup script for new worktree (blocks until complete, shows in overlay)
  await host.runSetup(created.result.path, created.result.branch, created.worktree.id)

  const state = ctx.peekState()!
  if (!state.getSession(sessionId)) {
    state.addSession(sessionId, created.worktree.id)
  } else {
    state.moveSession(sessionId, created.worktree.id)
  }

  host.register(sessionId, created.result.path)
  try {
    await recordPromotionHandoff({
      client: host.client(),
      sessionId,
      directory: created.result.path,
      branch: created.result.branch,
    })
  } catch (err) {
    host.log("Failed to record worktree promotion handoff:", getErrorMessage(err))
  }
  host.notifyReady(sessionId, created.result, created.worktree.id)
  host.log(`Promoted session ${sessionId} to worktree ${created.worktree.id}`)
  return null
}