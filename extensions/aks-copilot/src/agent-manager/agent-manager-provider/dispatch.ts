import { resolveLocalDiffTarget } from "../../diff/shared/target"
import { handleBaseUpdate } from "../base-update"
import { pushFixes } from "../../aks-copilot-provider/push-fixes-settings"
import { remoteRef } from "../WorktreeStateManager"
import { handleProjectMessage } from "../project/messages"
import { initContextState } from "../project/init"
import type { ProjectContext } from "../project/context"
import type { AgentManagerInMessage } from "../types"
import { PanelLayer } from "./panel"

/** Top-level message routing and project scoping. */
export abstract class DispatchLayer extends PanelLayer {
  protected async onMessage(msg: Record<string, unknown>): Promise<Record<string, unknown> | null> {
    if (this.prBridge.handleMessage(msg)) return null
    if (msg.type === "requestFileSearch" && typeof msg.sessionID !== "string" && this.activeSessionId) {
      return { ...msg, sessionID: this.activeSessionId }
    }
    msg = await this.contextMessage(msg)
    const m = msg as unknown as AgentManagerInMessage
    if (await handleProjectMessage(m, this.projects)) return null
    const ctx = this.messageProject(m)
    if (!ctx) {
      this.log(`dropping ${m.type}: message targets an unknown project`)
      return null
    }
    return this.projectScope.run(ctx, () => this.dispatchMessage(m, msg, ctx))
  }

  protected async dispatchMessage(
    m: AgentManagerInMessage,
    msg: Record<string, unknown>,
    ctx: ProjectContext,
  ): Promise<Record<string, unknown> | null> {
    if (this.shouldWaitForState(m)) {
      const result = await initContextState(ctx, (...args) => this.log(...args))
      if (!result.current || !result.ok) {
        this.log(`dropping ${m.type}: project ${ctx.id} not ready (current=${result.current}, ok=${result.ok})`)
        return null
      }
    }
    this.onBranchPrompt(m)
    if (m.type === "agentManager.updateFromBase") return handleBaseUpdate(m, ctx, this.lifecycleHost, pushFixes())

    const worktree = await this.onWorktreeMessage(m)
    if (worktree !== undefined) return worktree
    const session = this.onSessionMessage(m, msg)
    if (session !== undefined) return session
    if (this.browserLifecycle.handle(m)) return null
    const ui = this.onUiMessage(m, msg)
    if (ui !== undefined) return ui
    const state = this.onStateMessage(m)
    if (state !== undefined) return state
    const imports = this.onImportMessage(m)
    if (imports !== undefined) return imports
    const diff = this.onDiffMessage(m)
    if (diff !== undefined) return diff
    const bridge = this.onBridgeMessage(m)
    if (bridge !== undefined) return bridge
    if (this.scripts.manager.intercept(m)) return null
    if (this.terminalRouter.handle(m)) return null

    return msg
  }

  protected onBranchPrompt(m: AgentManagerInMessage): void {
    if (m.type !== "sendMessage" && m.type !== "sendCommand") return
    const sessionID = m.sessionID ?? m.draftID ?? this.activeSessionId
    if (!sessionID) return
    const text = m.type === "sendMessage" ? m.text.trim() : `/${m.command} ${m.arguments}`.trim()
    if (!text) return
    this.naming.prompt({ sessionID, text, providerID: m.providerID, modelID: m.modelID })
  }

  protected async contextMessage(msg: Record<string, unknown>): Promise<Record<string, unknown>> {
    if (msg.type !== "requestGitChangesContext") return msg
    const ctx = typeof msg.agentManagerContext === "string" ? msg.agentManagerContext : undefined
    const target = ctx ? await this.contextTarget(ctx) : undefined
    const sid = typeof msg.sessionID === "string" ? msg.sessionID : this.activeSessionId
    const next = sid && typeof msg.sessionID !== "string" ? { ...msg, sessionID: sid } : msg
    if (target) return { ...next, ...target }
    if (!sid) return next

    const state = this.getStateManager()
    const session = state?.getSession(sid)
    const worktree = session?.worktreeId ? state?.getWorktree(session.worktreeId) : undefined
    if (!worktree) return next
    return { ...next, contextDirectory: worktree.path, gitChangesBase: remoteRef(worktree) }
  }

  protected async contextTarget(ctx: string): Promise<Record<string, unknown> | undefined> {
    if (ctx === "local") {
      const root = this.getRoot()
      if (!root) return undefined
      const target = await resolveLocalDiffTarget(this.gitOps, (...args) => this.log(...args), root)
      if (!target) return { contextDirectory: root }
      return { contextDirectory: target.directory, gitChangesBase: target.baseBranch }
    }

    const worktree = this.getStateManager()?.getWorktree(ctx)
    if (!worktree) return undefined
    return { contextDirectory: worktree.path, gitChangesBase: remoteRef(worktree) }
  }
}
