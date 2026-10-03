import type { aks_copilot_connection_service } from "../../services/cli-backend"
import type { BrowserBroker } from "../../services/browser-automation"
import type { GitExecutable } from "../../util/git-executable"
import type { Host } from "../host"
import { AgentManagerProviderBase } from "./base"
import { createBrowserLifecycle } from "../browser-lifecycle"
import { SessionTerminalManager } from "../SessionTerminalManager"
import { createTerminalHost } from "../terminal-host"
import { TerminalRouter } from "../terminal-routing"
import { createRunController, createScriptTerminalRuntime } from "../script-terminal-runtime"
import { WorktreeImporter } from "../worktree-importer"
import { Semaphore } from "../semaphore"
import { GitOps } from "../GitOps"
import { createProjectWiring } from "../project/wiring"
import { initContextState } from "../project/init"
import { routeProjectSession } from "../project/messages"
import { BranchNamingController } from "../branch-naming"
import { createLocalDiff } from "../local-diff"
import { DiffSourceCatalog } from "../../diff/sources/catalog"
import { WorktreeDiffController } from "../worktree-diff-controller"
import { createPollers } from "../project/pollers"
import { createOrchestrationBridge } from "../orchestration-setup"
import { createWorktreeActivity } from "../worktree-activity"
import { readTerminalFont, watchTerminalFont } from "../terminal-font"
import { watchTerminalDestination } from "../terminal-destination"
import { broken } from "../worktree-reconcile"

/** Wires the provider's collaborators and subscriptions. */
export abstract class ProviderInitLayer extends AgentManagerProviderBase {
  protected initialize(
    host: Host,
    connectionService: aks_copilot_connection_service,
    binary: GitExecutable | string = "git",
    browser?: BrowserBroker,
  ): void {
    this.host = host
    this.connectionService = connectionService
    this.browserLifecycle = createBrowserLifecycle({
      browser,
      host: this.host,
      contexts: () => this.contexts,
      post: (message) => this.postToWebview(message),
      openPanel: () => this.openPanel(true),
      log: (...args) => this.log(...args),
    })
    this.outputChannel = host.createOutput("aks_copilot Agent Manager")
    this.terminalManager = new SessionTerminalManager(
      (msg) => this.outputChannel.appendLine(`[SessionTerminal] ${msg}`),
      createTerminalHost(),
    )
    this.terminalRouter = new TerminalRouter({
      getClient: () => this.connectionService.getClient(),
      getClientAsync: () => this.connectionService.getClientAsync(this.getRoot()),
      getServerConfig: () => this.connectionService.getServerConfig() ?? undefined,
      getRoot: () => this.getRoot(),
      getWorktreePath: (id) => this.getStateManager()?.getWorktree(id)?.path,
      getProjectId: () => this.projectScope.current()?.id ?? this.contexts.active()?.id,
      log: (...args) => this.log("[XTerm]", ...args),
      post: (msg) => this.postToWebview(msg),
      getTerminalFont: () => readTerminalFont(),
    })
    this.scripts = createScriptTerminalRuntime({
      connection: this.connectionService,
      output: this.outputChannel,
      post: (message) => this.postToWebview(message),
    })
    this.unsubFont = watchTerminalFont((font) => {
      this.postToWebview({ type: "agentManager.terminal.fontChanged", font })
      this.scripts.manager.snapshot()
    })
    this.unsubDestination = watchTerminalDestination((destination) => {
      this.destination.sync(destination)
      this.postToWebview({ type: "agentManager.terminal.destinationChanged", destination })
    })
    this.run = createRunController({
      manager: this.scripts.manager,
      root: () => this.getRoot(),
      state: () => this.getStateManager(),
      project: (id) => this.projectForScript(id),
      open: (file) => this.host.openDocument(file),
      trusted: () => this.host.isTrusted(),
      post: (message) => this.postRunMessage(message),
      log: (msg) => this.outputChannel.appendLine(`[RunScript] ${msg}`),
      refresh: () => this.pushState(),
    })
    this.importer = new WorktreeImporter({
      manager: () => this.getWorktreeManager(),
      state: () => this.getStateManager(),
      post: (msg) => this.postToWebview(msg),
      push: () => this.pushState(),
      setup: (dir, branch, id) => this.runSetupScriptForWorktree(dir, branch, id),
      session: (dir, branch, id) => this.createSessionInWorktree(dir, branch, id),
      acquirePtyCleanup: (directory) => this.acquirePtyCleanup(directory),
      register: (sid, dir) => this.registerWorktreeSession(sid, dir),
      ready: (sid, result, id) => this.notifyWorktreeReady(sid, result, id),
      log: (...args) => this.log(...args),
    })
    const semaphore = new Semaphore(3)
    this.gitOps = new GitOps({ log: (...args) => this.log(...args), semaphore, binary })
    const wiring = createProjectWiring({
      host: this.host,
      git: this.gitOps,
      log: (...args) => this.log(...args),
      output: (msg) => this.outputChannel.appendLine(msg),
      activate: (ctx) => this.activateProject(ctx),
      expand: (ctx) => this.initExpanded(ctx),
      ready: (ctx, opts) => initContextState(ctx, (...args) => this.log(...args), opts),
      push: () => this.pushProjects(),
      pushState: (ctx) => this.pushState(ctx),
      changed: () => this.onWorkspaceChanged(),
      removed: (id) => this.browserLifecycle.closeProject(id),
      selected: (target) => this.postToWebview({ type: "agentManager.selectionActivated", target }),
      post: (message) => this.postToWebview(message),
      routeSession: (pid, sid, dir, gen) => routeProjectSession(this.panel?.sessions, pid, sid, dir, gen),
    })
    this.registry = wiring.registry
    this.contexts = wiring.contexts
    this.settings = wiring.settings
    this.projects = wiring.messages
    this.unsubProjects = () => wiring.dispose()
    this.naming = new BranchNamingController({
      state: () => this.getStateManager(),
      manager: () => this.getWorktreeManager(),
      client: (dir) => this.connectionService.getClientAsync(dir),
      settings: () => this.host.autoBranchNaming(),
      push: () => this.pushState(),
      log: (msg) => this.log(msg),
    })
    const local = createLocalDiff(this.gitOps, (...args) => this.log(...args))
    this.diffCatalog = new DiffSourceCatalog(this.connectionService, local)
    this.diffs = new WorktreeDiffController({
      getState: () => this.getStateManager(),
      getRoot: () => this.getRoot(),
      getStateReady: () => this.stateReady,
      catalog: this.diffCatalog,
      git: this.gitOps,
      localDiffFile: local.file,
      post: (msg) => this.postToWebview(msg),
      log: (...args) => this.log(...args),
      projectId: () => this.context?.id,
    })
    const pollers = createPollers({
      dirtyFiles: () => this.host.dirtyFiles(),
      git: this.gitOps,
      semaphore,
      state: () => this.state,
      root: () => this.getRoot(),
      activeId: () => this.contexts.active()?.id,
      hot: () => {
        const ids = new Set<string>()
        const target = this.state?.getActiveTarget()
        if (target?.kind === "worktree") ids.add(target.worktreeId)
        if (target?.kind === "session") {
          const id = this.state?.getSession(target.sessionId)?.worktreeId
          if (id) ids.add(id)
        }
        for (const status of this.run.state().runStatuses) {
          if (status.state === "running" || status.state === "stopping") ids.add(status.worktreeId)
        }
        for (const sid of this.busySessions) {
          const owner = this.contexts.byLiveSession(sid)
          const id = owner?.peekState()?.getSession(sid)?.worktreeId ?? this.state?.getSession(sid)?.worktreeId
          if (id) ids.add(id)
        }
        return ids
      },
      isUnhealthy: (id) => this.context?.report?.entries.some((e) => e.id === id && broken(e.health)) === true,
      visible: () => this.panel?.visible ?? false,
      post: (msg) => this.postToWebview(msg),
      cache: (msg) => {
        if (msg.type === "agentManager.worktreeStats") this.cachedWorktreeStats = msg
        if (msg.type === "agentManager.localStats") this.cachedLocalStats = msg
      },
      presence: (presence) => this.onWorktreePresence(presence),
      openExternal: (u) => this.host.openExternal(u),
      log: (...args) => this.log(...args),
      mergeMethods: this.host,
    })
    this.statsPoller = pollers.stats
    this.prBridge = pollers.pr
    this.projectPollers = pollers.projects
    this.orchestration = createOrchestrationBridge({
      connectionService: this.connectionService,
      contexts: this.contexts,
      projectScope: this.projectScope,
      getRoot: () => this.getRoot(),
      getState: () => this.state,
      getStateReady: () => this.stateReady,
      initStateReady: () => (this.stateReady = this.initializeState()),
      getStats: () => this.statsPoller.snapshot(),
      getPrs: () => this.prBridge.snapshot(),
      pushState: (ctx) => this.pushState(ctx),
      hasPanelSession: (id) => this.panelSessions.has(id),
      routeSession: (id, dir) => this.panel?.sessions.setSessionDirectory(id, dir),
      closeSession: (id) => this.onCloseSession(id),
      postSessionClosed: (id, projectId) =>
        this.postToWebview({ type: "agentManager.sessionClosed", sessionId: id, projectId }),
      log: (...args) => this.log(...args),
    })
    this.unsubTool = this.connectionService.onEventFiltered(
      (event) => (event as { type?: string }).type === "aks-copilot.agent_manager.start",
      (event, directory) => this.onToolEvent(event, directory),
    )
    this.activity = createWorktreeActivity({
      connection: this.connectionService,
      paths: () =>
        [...this.contexts.values()].flatMap((ctx) => ctx.peekState()?.getWorktrees() ?? []).map((wt) => wt.path),
      post: (active) => this.postToWebview({ type: "agentManager.worktreeActivity", active }),
      status: (event) => this.onSessionStatus(event),
      lifecycle: (event) => this.onSessionLifecycle(event),
      log: (err) => this.log("Failed to load worktree activity:", err),
    })
  }
}
