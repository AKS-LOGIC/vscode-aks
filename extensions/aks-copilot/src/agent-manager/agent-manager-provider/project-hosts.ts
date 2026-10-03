import { lifecycleSessions, type LifecycleHost } from "../provider-lifecycle"
import type { MultiVersionHost } from "../provider-multi-version"
import { clearScriptTerminals } from "../script-terminal-runtime"
import { sandboxSessionMetadata } from "../../shared/sandbox-session"
import { hydrateExpanded } from "../project/hydrate"
import { reactivateProject } from "../project/init"
import type { ProjectContext } from "../project/context"
import { StatePushLayer } from "./state-push"

/** Project activation, workspace-change handling and host-object construction. */
export abstract class ProjectHostsLayer extends StatePushLayer {
  protected get lifecycleHost(): LifecycleHost {
    return {
      createOnDisk: (opts) => this.createWorktreeOnDisk(opts),
      hasScript: () => this.getSetupScriptService()?.hasScript() ?? false,
      runSetup: (dir, branch, id, early) => this.runSetupScriptForWorktree(dir, branch, id, early),
      createSession: (dir, branch, id, boot, timing) =>
        this.createSessionInWorktree(dir, branch, id, undefined, boot, timing),
      notifyReady: (sid, result, id) => this.notifyWorktreeReady(sid, result, id),
      sessions: lifecycleSessions(this.panel, this.browserLifecycle, this.panelSessions),
      push: () => this.pushState(),
      register: (sid, dir) => this.registerWorktreeSession(sid, dir),
      skipStats: (id) => this.statsPoller.skipWorktree(id),
      unskipStats: (id) => this.statsPoller.unskipWorktree(id),
      removePR: (id) => this.prBridge.remove(id),
      removeRun: (id) => this.run.remove(id),
      clearRun: (id) => clearScriptTerminals(this.scripts.manager, id, this.context?.id),
      forgetName: (id) => this.naming.forget(id),
      stopDiffs: (path, orphaned) => {
        if (this.diffs.shouldStopForWorktree(path, orphaned)) this.diffs.stop()
      },
      capture: (event, props) => this.host.capture(event, props),
      autoName: () => this.host.autoBranchNaming(),
      client: () => this.connectionService.getClient(),
      acquirePtyCleanup: (directory) => this.acquirePtyCleanup(directory),
      metadata: (client, dir) => sandboxSessionMetadata(),
      post: (msg) => this.postToWebview(msg),
      notify: (message) => this.host.showError(message),
      log: (...args) => this.log(...args),
    }
  }

  protected get multiVersionHost(): MultiVersionHost {
    return {
      ...this.lifecycleHost,
      discard: (id, dir, branch, sessionId) => this.discardWorktree(id, dir, branch, sessionId),
      promptName: (input) => this.naming.prompt(input),
      error: (message) => this.host.showError(message),
    }
  }

  protected activateProject(ctx: ProjectContext): void {
    if (this.contexts.active()?.id !== ctx.id) return
    this.statsPoller.stop()
    this.prBridge.reset()
    this.activeSessionId = undefined
    this.busySessions.clear()
    this.cachedWorktreeStats = this.cachedLocalStats = undefined
    void this.sendRepoInfo()
    if (!reactivateProject(ctx, this.panel?.sessions, (c) => this.pushState(c)))
      this.stateReady = this.initializeState()
    else {
      this.panel?.sessions.refreshSessions()
      this.projectPollers.sync(this.contexts)
    }
    this.panel?.sessions.refreshGitStatus?.()
  }

  protected onWorkspaceChanged(): void {
    if (this.contexts.syncPinned()) {
      void this.browserLifecycle.closeAll()
      this.activeSessionId = undefined
      this.stateReady = this.initializeState()
      void this.sendRepoInfo()
    }
    this.pushProjects()
  }

  protected pushProjects(): void {
    const projects = this.contexts.snapshots()
    void this.activity.sync()
    this.postToWebview({
      type: "agentManager.projects",
      multiProject: this.host.multiProject(),
      projects,
    })
    if (this.panel)
      hydrateExpanded(projects, {
        expand: (id) => this.contexts.expand(id),
        push: (ctx) => this.pushState(ctx),
        init: (ctx) => this.initExpanded(ctx),
      })
    this.projectPollers.sync(this.contexts)
    this.projectPollers.replay()
  }
}
