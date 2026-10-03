import type { aks_copilot_client, Session } from "@aks-copilot/sdk/v2/client"
import { sanitizeBranchName, versionedName } from "./branch-name"
import type { CreateWorktreeResult } from "./WorktreeManager"
import type { WorktreeStateManager } from "./WorktreeStateManager"
import type { PanelContext } from "./host"
import { PLATFORM, SNAPSHOT_INITIALIZATION } from "./constants"
import { sameDirectory } from "../aks-copilot-provider-utils"
import { attribute } from "./prompt-attribution"
import { beginBoot, prepareSession, type CreationBoot } from "./provider-lifecycle"
import { Timing } from "./creation-timing"
import { plan } from "./creation-plan"
import type { ToolTask, ToolRequest, ToolSource, WorktreeCreated, ToolDeps } from "./tool-start/types"
import { text, clean, label, branch, versionedLabel } from "./tool-start/naming"
import { record, model, task, parseToolRequest } from "./tool-start/parse"
import { prompt, locate, local, worktree } from "./tool-start/session"
export { prompt, locate, local, worktree } from "./tool-start/session"
export { record, model, task, parseToolRequest } from "./tool-start/parse"
export { text, clean, label, branch, versionedLabel } from "./tool-start/naming"
export type { ToolTask, ToolRequest, ToolSource, WorktreeCreated, ToolDeps } from "./tool-start/types"
import { LABEL_MAX, PREFIX } from "./tool-start/types"
export { LABEL_MAX, PREFIX } from "./tool-start/types"

export async function startFromTool(deps: ToolDeps, req: ToolRequest): Promise<void> {
  if (req.worktreeID != null && !parseToolRequest(req)) {
    deps.error("Invalid Agent Manager worktree target. Use mode local without versions true or branchName.")
    return
  }
  if (deps.claimRequest && !deps.claimRequest(req.requestID)) {
    deps.log(`Agent Manager tool skipped duplicate request ${req.requestID}`)
    return
  }

  deps.openPanel(true)
  await deps.getPanel()?.waitForReady()
  await deps.waitReady("startFromTool")
  const client = deps.getClient()
  const total = req.tasks.length
  const versions = req.mode === "worktree" && req.versions === true && total > 1
  const groupId = versions ? `grp-${Date.now()}` : undefined
  const state = { ok: 0 }
  const source = { sessionID: req.sessionID, sandboxInheritanceToken: req.sandboxInheritanceToken }

  deps.post({
    type: "agentManager.multiVersionProgress",
    projectId: req.projectId,
    status: "creating",
    total,
    completed: 0,
    groupId,
  })
  for (let i = 0; i < req.tasks.length; i++) {
    const task = req.tasks[i]!
    try {
      const done =
        req.mode === "local"
          ? await local(deps, client, task, req.directory, source, req.worktreeID)
          : await worktree(deps, client, task, i, total, groupId, versions, source)
      if (done) state.ok++
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      deps.log("Agent Manager tool task failed", msg)
      deps.post({ type: "error", message: `Agent Manager tool task failed: ${msg}` })
    }
    deps.post({
      type: "agentManager.multiVersionProgress",
      projectId: req.projectId,
      status: "creating",
      total,
      completed: state.ok,
      groupId,
    })
  }

  deps.post({
    type: "agentManager.multiVersionProgress",
    projectId: req.projectId,
    status: "done",
    total,
    completed: state.ok,
    groupId,
  })
  if (state.ok === 0) deps.error(`Failed to start any Agent Manager sessions for request ${req.requestID}.`)
  deps.log(`Agent Manager tool request ${req.requestID} complete: ${state.ok}/${total}`)
}
