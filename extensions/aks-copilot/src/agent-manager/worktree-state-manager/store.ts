import type { SidebarTarget } from "../project/route"
import type { ManagedSession, StateFile, StateLoadResult } from "./types"
import { migrateAgentManagerData, type MigrationResult } from "../constants"
import * as fs from "fs"
import * as path from "path"
import { validTarget } from "./types"
import { StateCore } from "./core"


export abstract class StateStore extends StateCore {

  protected tabOrder: Record<string, string[]> = {}
  protected pinnedTabs: Record<string, string[]> = {}
  protected activeTarget: SidebarTarget | undefined
  protected collapsed = true
  protected sidebar = false
  protected reviewDiffStyle: "unified" | "split" = "unified"
  protected defaultBase: string | undefined
  protected migrated = false

  protected  root!: string
  protected  log!: (msg: string) => void
  protected  file!: string
  protected loadFailed = false
  protected saving: Promise<void> | undefined
  protected dirty = false
  protected failed = false
  protected constructor() { super() }



  // ---------------------------------------------------------------------------
  // Tab order
  // ---------------------------------------------------------------------------

  getTabOrder(): Record<string, string[]> {
    return this.tabOrder
  }

  setTabOrder(key: string, order: string[]): void {
    this.tabOrder[key] = order
    void this.save()
  }

  // ---------------------------------------------------------------------------
  // Pinned tabs
  // ---------------------------------------------------------------------------

  getPinnedTabs(): Record<string, string[]> {
    return this.pinnedTabs
  }

  /** Pinned session ids for one context, in pin order. An empty list clears the key. */
  setPinnedTabs(key: string, ids: string[]): void {
    if (ids.length === 0) {
      delete this.pinnedTabs[key]
      void this.save()
      return
    }
    this.pinnedTabs[key] = ids
    void this.save()
  }

  /** Last selected sidebar target (Local/worktree/session) for seamless restore. */
  getActiveTarget(): SidebarTarget | undefined {
    return this.activeTarget
  }

  setActiveTarget(target: SidebarTarget | undefined): void {
    const cur = this.activeTarget
    const same =
      cur?.kind === target?.kind &&
      cur?.projectId === target?.projectId &&
      (cur?.kind !== "worktree" || target?.kind !== "worktree" || cur.worktreeId === target.worktreeId) &&
      (cur?.kind !== "session" || target?.kind !== "session" || cur.sessionId === target.sessionId)
    if (same) return
    this.activeTarget = target
    void this.save()
  }

  // ---------------------------------------------------------------------------
  // Worktree order
  // ---------------------------------------------------------------------------

  getWorktreeOrder(): string[] {
    return this.worktreeOrder
  }

  setWorktreeOrder(order: string[]): void {
    this.setNormalizedWorktreeOrder(order)
    void this.save()
  }

  // ---------------------------------------------------------------------------
  // Sessions collapsed
  // ---------------------------------------------------------------------------

  getSessionsCollapsed(): boolean {
    return this.collapsed
  }

  setSessionsCollapsed(value: boolean): void {
    this.collapsed = value
    void this.save()
  }

  // ---------------------------------------------------------------------------
  // Sidebar collapsed
  // ---------------------------------------------------------------------------

  getSidebarCollapsed(): boolean {
    return this.sidebar
  }

  setSidebarCollapsed(value: boolean): void {
    this.sidebar = value
    void this.save()
  }

  // ---------------------------------------------------------------------------
  // Review diff style
  // ---------------------------------------------------------------------------

  getReviewDiffStyle(): "unified" | "split" {
    return this.reviewDiffStyle
  }

  setReviewDiffStyle(value: "unified" | "split"): void {
    this.reviewDiffStyle = value
    void this.save()
  }

  // ---------------------------------------------------------------------------
  // Default base branch
  // ---------------------------------------------------------------------------

  getDefaultBaseBranch(): string | undefined {
    return this.defaultBase
  }

  setDefaultBaseBranch(value: string | undefined): void {
    this.defaultBase = value
    void this.save()
  }

  // ---------------------------------------------------------------------------
  // Persistence
  // ---------------------------------------------------------------------------

  async load(): Promise<StateLoadResult> {
    // Migrate Agent Manager data from .aks-copilot → .kilo before first read
    let migration: MigrationResult = { refsFixed: 0 }
    if (!this.migrated) {
      this.migrated = true
      migration = await migrateAgentManagerData(this.root, this.log)
    }
    try {
      const content = await fs.promises.readFile(this.file, "utf-8")
      this.apply(content)
      this.loadFailed = false
      return { ...migration, status: "loaded" }
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      if (code === "ENOENT") {
        this.loadFailed = false
        return { ...migration, status: "missing" }
      }
      if (code !== "ENOENT") {
        this.log(`Failed to load state: ${error}`)
        this.loadFailed = true
      }
    }
    return { ...migration, status: "failed" }
  }

  async prepareRecovery(): Promise<boolean> {
    if (!this.loadFailed) return true
    const stamp = new Date().toISOString().replace(/[:.]/g, "-")
    const backup = `${this.file}.corrupt-${stamp}`
    try {
      await fs.promises.rename(this.file, backup)
      this.loadFailed = false
      this.log(`Backed up unreadable state to ${backup}`)
      return true
    } catch (error) {
      this.log(`Failed to back up unreadable state: ${error}`)
      return false
    }
  }

  protected apply(content: string): void {
    const data = JSON.parse(content) as StateFile
    this.worktrees.clear()
    this.sessions.clear()
    this.closed.clear()
    this.sections.clear()
    this.tabOrder = {}
    this.pinnedTabs = {}
    this.worktreeOrder = []
    this.reviewDiffStyle = "unified"

    for (const [id, wt] of Object.entries(data.worktrees ?? {})) {
      // Rewrite stale .aks-copilot paths while preserving the separator style already stored.
      const fixed =
        wt.path?.replace(/([/\\])\.aks-copilot([/\\])/g, (_match, leadingSep, trailingSep) => {
          return `${leadingSep}.kilo${trailingSep}`
        }) ?? wt.path
      this.worktrees.set(id, { id, ...wt, path: fixed })
    }
    let pruned = 0
    for (const [id, s] of Object.entries(data.sessions ?? {})) {
      const ref = s.worktreeId
      const session: ManagedSession = { id, worktreeId: s.worktreeId, createdAt: s.createdAt }
      if (ref === null) {
        this.sessions.set(id, session)
        continue
      }
      // Skip orphaned sessions referencing a deleted worktree.
      if (!ref || !this.worktrees.has(ref)) {
        pruned++
        continue
      }
      this.sessions.set(id, session)
    }
    this.restoreClosed(data.closedSessions)
    for (const [id, sec] of Object.entries(data.sections ?? {})) {
      this.sections.set(id, { id, ...sec })
    }
    if (data.tabOrder) {
      this.tabOrder = data.tabOrder
    }
    if (data.pinnedTabs) {
      this.pinnedTabs = data.pinnedTabs
    }
    if (data.worktreeOrder) {
      this.worktreeOrder = data.worktreeOrder
    }
    const repaired = this.setNormalizedWorktreeOrder(this.worktreeOrder)
    // State files from before this preference was explicit used the expanded layout.
    this.collapsed = data.sessionsCollapsed ?? false
    this.sidebar = data.sidebarCollapsed ?? false
    if (data.reviewDiffStyle === "split") {
      this.reviewDiffStyle = "split"
    }
    this.defaultBase = data.defaultBaseBranch
    this.activeTarget = validTarget(data.activeTarget)
    this.log(`Loaded state: ${this.worktrees.size} worktrees, ${this.sessions.size} sessions`)
    if (pruned > 0 || repaired) {
      if (pruned > 0) this.log(`Pruned ${pruned} orphaned sessions`)
      void this.save()
    }
  }

  protected restoreClosed(value: StateFile["closedSessions"]): void {
    if (!value || typeof value !== "object" || Array.isArray(value)) return
    for (const [id, ref] of Object.entries(value)) {
      if (ref === null || (typeof ref === "string" && this.worktrees.has(ref))) this.closed.set(id, ref)
    }
  }

  /*
   * `validate(root)` used to live here: it removed every worktree row whose directory was missing
   * and deleted the session mappings with it. That silently discarded conversation history for
   * worktrees a user could still restore from their branch, and it never ran — nothing in src/
   * called it. Worktree health now lives in worktree-reconcile.ts, which classifies rows instead of
   * deleting them and only drops a row when the directory, the branch, and the sessions are all
   * gone.
   */

  /** Wait for any in-flight save to complete without triggering a new one. */
  async flush(): Promise<void> {
    const active = this.saving
    if (active) await active
    if (this.dirty) await this.save()
  }

  async save(): Promise<void> {
    if (this.loadFailed) {
      this.log("Skipping save because state failed to load")
      return
    }

    this.dirty = true
    this.failed = false
    while (this.dirty && !this.failed) {
      await (this.saving ?? this.startSave())
    }
  }

  protected startSave(): Promise<void> {
    const run = this.drain().finally(() => {
      if (this.saving === run) this.saving = undefined
    })
    this.saving = run
    return run
  }

  protected async drain(): Promise<void> {
    while (this.dirty) {
      this.dirty = false
      try {
        await this.writeToDisk()
      } catch (error) {
        this.dirty = true
        this.failed = true
        this.log(`Failed to save state: ${error}`)
        return
      }
    }
  }

  protected async writeToDisk(): Promise<void> {
    const data: StateFile = { worktrees: {}, sessions: {} }
    for (const [id, wt] of this.worktrees) {
      const { id: _, ...rest } = wt
      data.worktrees[id] = rest
    }
    for (const [id, s] of this.sessions) {
      const { id: _, ...rest } = s
      data.sessions[id] = rest
    }
    if (this.closed.size > 0) data.closedSessions = Object.fromEntries(this.closed)
    if (this.sections.size > 0) {
      data.sections = {}
      for (const [id, sec] of this.sections) {
        const { id: _, ...rest } = sec
        data.sections[id] = rest
      }
    }
    if (Object.keys(this.tabOrder).length > 0) {
      data.tabOrder = this.tabOrder
    }
    if (Object.keys(this.pinnedTabs).length > 0) {
      data.pinnedTabs = this.pinnedTabs
    }
    if (this.worktreeOrder.length > 0) {
      data.worktreeOrder = this.worktreeOrder
    }
    data.sessionsCollapsed = this.collapsed
    if (this.sidebar) {
      data.sidebarCollapsed = true
    }
    if (this.reviewDiffStyle === "split") {
      data.reviewDiffStyle = "split"
    }
    if (this.defaultBase) {
      data.defaultBaseBranch = this.defaultBase
    }
    if (this.activeTarget) {
      data.activeTarget = this.activeTarget
    }

    const tmp = `${this.file}.${process.pid}.${Date.now()}.tmp`
    try {
      const dir = path.dirname(this.file)
      if (!fs.existsSync(dir)) await fs.promises.mkdir(dir, { recursive: true })
      const content = JSON.stringify(data, null, 2)
      await fs.promises.writeFile(tmp, content, "utf-8")
      await fs.promises.rename(tmp, this.file)
    } catch (error) {
      await fs.promises.rm(tmp, { force: true }).catch((err) => this.log(`Failed to remove temp state file: ${err}`))
      const code = (error as NodeJS.ErrnoException).code
      if (code === "ENOENT") {
        this.log("State directory was removed, skipping save")
        return
      }
      throw error
    }
  }}
