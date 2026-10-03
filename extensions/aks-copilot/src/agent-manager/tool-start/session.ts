import type { aks_copilot_client } from "@aks-copilot/sdk/v2/client"
import { model, task } from "./parse"
import type { ToolTask, ToolSource, ToolDeps } from "./types"
import { text, clean, label, branch, versionedLabel } from "./naming"
import { attribute } from "../prompt-attribution"
import { PLATFORM, SNAPSHOT_INITIALIZATION } from "../constants"
import type { WorktreeStateManager } from "../WorktreeStateManager"
import { sameDirectory } from "../../aks-copilot-provider-utils"
import { versionedName } from "../branch-name"
import { Timing } from "../creation-timing"
import { beginBoot, prepareSession } from "../provider-lifecycle"
import { plan } from "../creation-plan"



export async function prompt(client: aks_copilot_client, sid: string, dir: string, task: ToolTask, source?: ToolSource) {
  const body = text(task)
  if (!body) return
  await client.session.promptAsync(
    {
      sessionID: sid,
      directory: dir,
      parts: [{ type: "text", text: attribute(body, source?.sessionID) }],
      model: task.model,
      variant: task.variant,
      snapshotInitialization: SNAPSHOT_INITIALIZATION,
    },
    { throwOnError: true },
  )
}

export function locate(state: WorktreeStateManager, root: string, dir: string, wid: string) {
  if (!sameDirectory(dir, root) && !state.findWorktreeByPath(dir)) {
    throw new Error(`Unknown caller directory for managed worktree target: ${dir}`)
  }
  const wt = state.getWorktree(wid)
  if (!wt) throw new Error(`Unknown managed worktree in the caller's project: ${wid}`)
  return wt
}

export async function local(
  deps: ToolDeps,
  client: aks_copilot_client,
  task: ToolTask,
  directory?: string,
  source?: ToolSource,
  wid?: string,
) {
  const root = deps.getRoot()
  const state = deps.getState()
  if (!root || !state) return false

  const dir = clean(directory) ?? root
  const match = sameDirectory(dir, root)
  const wt = wid ? locate(state, root, dir, wid) : match ? undefined : state.findWorktreeByPath(dir)
  if (!match && !wt) {
    deps.log("Agent Manager tool local request ignored unknown directory", dir)
    deps.post({
      type: "error",
      message: `Agent Manager tool cannot start a local session for unknown directory: ${dir}`,
    })
    return false
  }
  const target = wt?.path ?? root
  const metadata = await deps.sessionMetadata(client, target)
  const { data } = await client.session.create(
    {
      directory: target,
      platform: PLATFORM,
      metadata,
      ...(source?.sandboxInheritanceToken ? { sandboxInheritanceToken: source.sandboxInheritanceToken } : {}),
    },
    { throwOnError: true },
  )
  const session = data
  state.addSession(session.id, wt?.id ?? null)
  if (wt) deps.registerWorktreeSession(session.id, wt.path)
  deps.push()
  deps.getPanel()?.sessions.registerSession(session)
  if (wt) deps.post({ type: "agentManager.sessionAdded", sessionId: session.id, worktreeId: wt.id })
  await prompt(client, session.id, target, task, source)
  deps.capture("Agent Manager Session Started", {
    source: PLATFORM,
    sessionId: session.id,
    tool: true,
    mode: "local",
    worktreeId: wt?.id,
  })
  return true
}

export async function worktree(
  deps: ToolDeps,
  client: aks_copilot_client,
  task: ToolTask,
  index: number,
  total: number,
  groupId?: string,
  versions?: boolean,
  source?: ToolSource,
) {
  const baseBranch = task.branchName ?? branch(task.name)
  const baseLabel = label(task.name) ?? label(task.branchName) ?? label(task.prompt)
  const version = versionedName(baseBranch, versions ? index : 0, versions ? total : 1)
  const timing = Timing.start(`create ${version.branch ?? "worktree"}`, deps.log)
  const created = await deps.createWorktree({
    groupId,
    branchName: version.branch,
    name: version.branch,
    label: versionedLabel(baseLabel, versions ? index : 0, versions ? total : 1),
  })
  timing.mark("create")
  if (!created) {
    timing.end()
    return false
  }

  const prepared = await prepareSession(
    plan({ setupScript: deps.hasScript() }),
    async (early) => {
      await deps.setup(created.result.path, created.result.branch, created.worktree.id, early)
      timing.mark("setup")
    },
    () => {
      const boot = beginBoot(() => deps.sessionMetadata(client, created.result.path), timing)
      return deps.createSessionInWorktree(
        created.result.path,
        created.result.branch,
        created.worktree.id,
        source,
        boot,
        timing,
      )
    },
  )
  const { session, ready } = prepared
  if (!session) {
    await prepared.done
    await deps.cleanupWorktree(created.worktree.id, created.result.path)
    timing.mark("cleanup")
    timing.end()
    return false
  }

  const state = deps.getState()
  if (!state) {
    await prepared.done
    await deps.cleanupWorktree(created.worktree.id, created.result.path)
    timing.mark("cleanup")
    timing.end()
    return false
  }
  state.addSession(session.id, created.worktree.id)
  deps.registerWorktreeSession(session.id, created.result.path)
  timing.mark("state")
  deps.notifyReady(session.id, created.result, created.worktree.id)
  deps.getPanel()?.sessions.registerSession(session)
  timing.mark("ready")
  await ready
  try {
    await prompt(client, session.id, created.result.path, task, source)
  } finally {
    await prepared.done
  }
  const span = timing.end()
  deps.capture("Agent Manager Session Started", {
    source: PLATFORM,
    sessionId: session.id,
    worktreeId: created.worktree.id,
    branch: created.result.branch,
    tool: true,
    durationMs: span.total,
    ...span.phases,
  })
  return true
}