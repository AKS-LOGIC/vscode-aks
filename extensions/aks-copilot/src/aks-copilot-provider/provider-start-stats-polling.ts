import { aks_copilot_provider_multi_project_setting } from "./provider-multi-project-setting"
import type { Session, SessionStatus } from "./provider-external-types"
import { sessionToWebview, sameDirectory } from "../aks-copilot-provider-utils"
import { GitOps } from "../agent-manager/GitOps"
import { GitStatsPoller, type LocalStats } from "../agent-manager/GitStatsPoller"
import { retry } from "../services/cli-backend/retry"
import { hasGit } from "./git-status"
import { type Activity } from "../../webview-ui/src/utils/session-activity"

export class aks_copilot_provider_start_stats_polling extends aks_copilot_provider_multi_project_setting {
  protected startStatsPolling(): void {
    if (this.opts.disableStatsPolling) return
    this.statsPoller?.stop()
    this.statsGitOps?.dispose()
    const git = new GitOps({ log: () => {} })
    this.statsGitOps = git
    this.statsPoller = new GitStatsPoller({
      getWorktrees: () => [],
      getWorkspaceRoot: () => this.cachedGitDirectory ?? this.getWorkspaceDirectory(this.currentSession?.id),
      git,
      onStats: () => {},
      onLocalStats: (stats: LocalStats) => {
        const msg = {
          type: "worktreeStatsLoaded" as const,
          files: stats.files,
          additions: stats.additions,
          deletions: stats.deletions,
        }
        this.cachedStats = msg
        this.postMessage(msg)
      },
      log: () => {},
      hiddenIntervalMs: 60000,
    })
    this.setStatsVisible(this.statsVisible)
  }

  /**
   * Dispose of the provider and clean up subscriptions.
   * Does NOT kill the server — that's the connection service's job.
   */

  public async refreshGitStatus(directory = this.getWorkspaceDirectory(), sessionID?: string): Promise<void> {
    const client = this.client
    if (!client) return
    const active = !sessionID || sessionID === this.contextSessionID
    const revision = active ? ++this.gitStatusRevision : undefined
    const repo = await hasGit(client, directory)
    const root = await this.resolveGitRoot(directory)
    const found = repo || root !== undefined
    const target = root ?? directory
    if (found && sessionID && !this.sessionGitDirectories.has(sessionID)) {
      this.sessionGitDirectories.set(sessionID, target)
    }
    if (sessionID && sessionID !== this.contextSessionID) return
    if (revision === undefined || revision !== this.gitStatusRevision) return
    const changed = !this.cachedGitDirectory || !sameDirectory(this.cachedGitDirectory, target)
    if (changed) {
      this.cachedStats = null
      this.statsPoller?.stop()
      this.statsPoller = null
      this.statsGitOps?.dispose()
      this.statsGitOps = null
    }
    this.cachedGitDirectory = target
    this.cachedGitRepo = found
    this.postMessage({ type: "gitStatus", repo: found })
    if (found) {
      if (!this.statsPoller) this.startStatsPolling()
      return
    }
    this.statsPoller?.stop()
    this.statsGitOps?.dispose()
    this.statsPoller = null
    this.statsGitOps = null
  }


  protected begin(dir: string): number {
    const key = [...this.requests.keys()].find((entry) => sameDirectory(entry, dir)) ?? dir
    const request = (this.requests.get(key) ?? 0) + 1
    this.requests.set(key, request)
    return request
  }


  protected latest(dir: string, request: number): boolean {
    return [...this.requests].some(([entry, value]) => value === request && sameDirectory(entry, dir))
  }


  protected owned(sessionID: string, directory?: string): boolean {
    if (!directory || directory === "global") return false
    const route = this.routeSessionDirectory(sessionID)
    if (route === null) return false
    const owner =
      route ??
      this.owners.get(sessionID)?.dir ??
      (this.trackedSessionIds.has(sessionID) ? this.sessionDirectories.get(sessionID) : undefined)
    return owner !== undefined && sameDirectory(owner, directory)
  }

  // Activity events pass the directory gate for sessions this panel owns, so an inactive project's
  // sidebar row keeps a current state. The tracked-session check still applies to these events.

  protected stale(sessionID: string, dir: string, epoch: number): boolean {
    const entries = this.epochs.get(sessionID)
    if (!entries) return false
    return [...entries].some(([entry, value]) => value > epoch && (!entry || sameDirectory(entry, dir)))
  }


  protected mark(sessionID: string, dir?: string): void {
    const entries = this.epochs.get(sessionID) ?? new Map<string, number>()
    const key = dir ? ([...entries.keys()].find((entry) => entry && sameDirectory(entry, dir)) ?? dir) : ""
    entries.set(key, ++this.epoch)
    this.epochs.set(sessionID, entries)
  }


  protected accept(sessionID: string, status: SessionStatus, dir: string, epoch: number): boolean {
    if (this.stale(sessionID, dir, epoch)) return false
    const owner = this.owners.get(sessionID)?.dir ?? this.getWorkspaceDirectory(sessionID)
    if (status.type === "idle" && !sameDirectory(owner, dir)) return false
    this.mark(sessionID, dir)
    this.aborts.observe(sessionID, status.type, dir)
    return true
  }


  protected publish(sessionID: string, status: SessionStatus): void {
    const previous = this.sessionStatusMap.get(sessionID)
    if ((previous === undefined || previous === "idle") && status.type !== "idle") this.costs.rearm(sessionID)
    this.sessionStatusMap.set(sessionID, status.type)
    // Offline sessions reconnect and continue, so keep the owner until the session is idle.
    if (status.type === "idle" && !this.syncedChildSessions.has(sessionID)) {
      this.owners.delete(sessionID)
    }
    this.streams.flush(sessionID)
    this.postMessage({
      type: "sessionStatus",
      sessionID,
      status: status.type,
      ...(status.type === "retry" ? { attempt: status.attempt, message: status.message, next: status.next } : {}),
      ...(status.type === "offline" ? { message: status.message } : {}),
    })
  }


  protected sync(sessionID: string, dir: string, signal?: AbortSignal, refresh?: number): void {
    const client = this.client
    if (!client) return
    const epoch = this.epoch
    const request = this.begin(dir)
    void client.session
      .status({ directory: dir })
      .then((result) => {
        if (!result.data || signal?.aborted || !this.latest(dir, request)) return
        if (refresh !== undefined && this.refreshes.get(sessionID) !== refresh) return
        for (const [sid, status] of Object.entries(result.data) as [string, SessionStatus][]) {
          if ((!this.trackedSessionIds.has(sid) && !this.owned(sid, dir)) || !this.accept(sid, status, dir, epoch))
            continue
          this.publish(sid, status)
        }
        for (const [sid, current] of this.sessionStatusMap) {
          if (result.data[sid] || current === "idle" || (!this.trackedSessionIds.has(sid) && !this.owned(sid, dir)))
            continue
          const status = { type: "idle" as const }
          if (this.accept(sid, status, dir, epoch)) this.publish(sid, status)
        }
      })
      .catch((error: unknown) => console.error("[aks-copilot New] aks_copilot_provider: Failed to fetch session statuses:", error))
  }


  protected async refreshSessionDetails(
    sessionID: string,
    dir: string,
    signal?: AbortSignal,
  ): Promise<Session | undefined> {
    if (!this.client) return
    void this.refreshGitStatus(this.sessionGitDirectories.get(sessionID) ?? dir, sessionID)
    const revision = this.revisions.get(sessionID)
    const refresh = (this.refreshes.get(sessionID) ?? 0) + 1
    this.refreshes.set(sessionID, refresh)
    const details = this.client.session
      .get({ sessionID, directory: dir })
      .then((r) => {
        if (!r.data || signal?.aborted || this.contextSessionID !== sessionID) return
        if (this.refreshes.get(sessionID) !== refresh) {
          if (this.revisions.get(sessionID) !== revision) this.refreshSessionDetails(sessionID, dir, signal)
          return
        }
        if (this.revisions.get(sessionID) !== revision) {
          this.refreshSessionDetails(sessionID, dir, signal)
          return
        }
        this.setCurrentSession(r.data)
        this.contextSessionID = r.data.id
        this.postMessage({ type: "sessionUpdated", session: this.sessionToWebview(r.data) })
        return r.data
      })
      .catch((e: unknown) => {
        console.warn("[aks-copilot New] aks_copilot_provider: getSession failed (non-critical):", e)
        return undefined
      })
    this.postMessage({ type: "workspaceDirectoryChanged", directory: this.getWorkspaceDirectory(sessionID) })
    this.sync(sessionID, dir, signal, refresh)
    return details
  }


  protected isCurrentProjectDirectory(directory: string): boolean {
    if (!this.opts.projectQualifier?.()) return true
    const dirs = [this.getRootDirectory(), ...(this.opts.worktreeDirectories?.() ?? [])]
    return dirs.some((dir) => sameDirectory(dir, directory))
  }

}
