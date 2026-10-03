/**
 * WorktreeStateManager - Centralized persistent state for agent manager worktrees and sessions.
 *
 * Persists to `.kilo/agent-manager.json`. Decouples worktrees from sessions
 * (many sessions per worktree) and provides CRUD operations for both.
 *
 * Data model:
 * - Worktree: a git worktree with branch, path, parentBranch (bare), remote
 * - ManagedSession: a server session ID associated with a worktree (or null for local)
 */

import * as path from "path"
import * as fs from "fs"
import { pathKey } from "./project/paths"
import type { SidebarTarget } from "./project/route"

import { KILO_DIR, migrateAgentManagerData, type MigrationResult } from "./constants"
import type { Worktree, Section, ManagedSession, StateFile, StateLoadStatus, StateLoadResult } from "./worktree-state-manager/types"
import { STATE_FILE, CLOSED_LIMIT, counter, generateId } from "./worktree-state-manager/shared"
import { StateCore } from "./worktree-state-manager/core"
import { StateStore } from "./worktree-state-manager/store"
export { STATE_FILE, CLOSED_LIMIT, counter, generateId } from "./worktree-state-manager/shared"
export type { Worktree, Section, ManagedSession, StateFile, StateLoadStatus, StateLoadResult } from "./worktree-state-manager/types"
import { validTarget, remoteRef } from "./worktree-state-manager/types"
export { validTarget, remoteRef } from "./worktree-state-manager/types"

export class WorktreeStateManager extends StateStore {

  constructor(root: string, log: (msg: string) => void) { super();
    this.root = root
    this.file = path.join(root, KILO_DIR, STATE_FILE)
    this.log = log
  }

  // ---------------------------------------------------------------------------
  // Mutations
  // ---------------------------------------------------------------------------

  addWorktree(params: {
    branch: string
    path: string
    parentBranch: string
    remote?: string
    groupId?: string
    label?: string
    branchOwned?: boolean
  }): Worktree {
    const id = generateId("wt")
    const wt: Worktree = {
      id,
      branch: params.branch,
      path: params.path,
      parentBranch: params.parentBranch,
      createdAt: new Date().toISOString(),
    }
    if (params.remote) wt.remote = params.remote
    if (params.groupId) wt.groupId = params.groupId
    if (params.label) wt.label = params.label
    if (params.branchOwned !== undefined) wt.branchOwned = params.branchOwned
    this.worktrees.set(id, wt)
    this.setNormalizedWorktreeOrder(this.worktreeOrder)
    this.log(
      `Added worktree ${id}: ${params.branch}${params.label ? ` (label=${params.label})` : ""}${params.groupId ? ` (group=${params.groupId})` : ""}`,
    )
    void this.save()
    return wt
  }

  restoreWorktree(params: {
    branch: string
    path: string
    parentBranch: string
    remote?: string
    createdAt: string
  }): Worktree {
    const existing = this.findWorktreeByPath(params.path)
    if (existing) return existing
    const id = generateId("wt")
    const wt: Worktree = {
      id,
      branch: params.branch,
      path: params.path,
      parentBranch: params.parentBranch,
      createdAt: params.createdAt,
    }
    if (params.remote) wt.remote = params.remote
    this.worktrees.set(id, wt)
    this.setNormalizedWorktreeOrder(this.worktreeOrder)
    this.log(`Restored worktree ${id}: ${params.branch} (${params.path})`)
    void this.save()
    return wt
  }

  updateWorktreeBranch(id: string, branch: string): boolean {
    const wt = this.worktrees.get(id)
    if (!wt || wt.branch === branch) return false
    if (!wt.originalBranch && wt.branchOwned !== false) wt.originalBranch = wt.branch
    this.log(`Updated worktree ${id} branch: ${wt.branch} → ${branch}`)
    wt.branch = branch
    wt.autoNameSessionId = undefined
    wt.autoNamePromptCount = undefined
    void this.save()
    return true
  }

  armAutoName(id: string, sessionId: string): void {
    const wt = this.worktrees.get(id)
    if (!wt || wt.branchOwned !== true) return
    wt.autoNameSessionId = sessionId
    wt.autoNamePromptCount = 0
    void this.save()
  }

  clearAutoName(id: string): void {
    const wt = this.worktrees.get(id)
    if (!wt?.autoNameSessionId) return
    wt.autoNameSessionId = undefined
    wt.autoNamePromptCount = undefined
    void this.save()
  }

  /** Increment the prompt counter for an armed worktree and return the new
   *  count, or undefined when the worktree is no longer armed. */
  incrementAutoNameCount(id: string): number | undefined {
    const wt = this.worktrees.get(id)
    if (!wt?.autoNameSessionId) return undefined
    wt.autoNamePromptCount = (wt.autoNamePromptCount ?? 0) + 1
    void this.save()
    return wt.autoNamePromptCount
  }

  renameOwnedBranch(id: string, current: string, branch: string): boolean {
    const wt = this.worktrees.get(id)
    if (!wt || wt.branch !== current || wt.branchOwned !== true) return false
    wt.branch = branch
    wt.originalBranch = undefined
    wt.autoNameSessionId = undefined
    wt.autoNamePromptCount = undefined
    this.log(`Automatically renamed worktree ${id} branch: ${current} → ${branch}`)
    void this.save()
    return true
  }

  updateWorktreeLabel(id: string, label: string): void {
    const wt = this.worktrees.get(id)
    if (!wt) return
    wt.label = label || undefined
    this.log(`Updated worktree ${id} label to "${label}"`)
    void this.save()
  }

  updateWorktreePR(id: string, prNumber?: number, prUrl?: string, prState?: string): void {
    const wt = this.worktrees.get(id)
    if (!wt) return
    if (wt.prNumber === prNumber && wt.prUrl === prUrl && wt.prState === prState) return
    wt.prNumber = prNumber
    wt.prUrl = prUrl
    wt.prState = prState
    void this.save()
  }

  removeWorktree(id: string): ManagedSession[] {
    const removed = this.worktrees.delete(id)
    if (!removed) return []

    // Collect and remove all sessions belonging to this worktree
    const orphaned: ManagedSession[] = []
    for (const s of this.sessions.values()) {
      if (s.worktreeId === id) {
        orphaned.push({ ...s })
        this.sessions.delete(s.id)
      }
    }

    for (const [session, worktree] of this.closed) {
      if (worktree === id) this.closed.delete(session)
    }

    // Clean up tab order for this worktree
    delete this.tabOrder[id]
    delete this.pinnedTabs[id]

    this.setNormalizedWorktreeOrder(this.worktreeOrder.filter((item) => item !== id))

    this.log(`Removed worktree ${id}, removed ${orphaned.length} sessions`)
    void this.save()
    return orphaned
  }

  addSession(sessionId: string, worktreeId: string | null): ManagedSession {
    this.closed.delete(sessionId)
    const session: ManagedSession = { id: sessionId, worktreeId, createdAt: new Date().toISOString() }
    this.sessions.set(sessionId, session)
    const worktree = worktreeId ? this.worktrees.get(worktreeId) : undefined
    if (worktree?.autoNameSessionId && worktreeId && this.getSessions(worktreeId).length > 1) {
      worktree.autoNameSessionId = undefined
      worktree.autoNamePromptCount = undefined
    }
    this.log(`Added session ${sessionId} to worktree ${worktreeId ?? "local"}`)
    void this.save()
    return session
  }

  /** Move an existing session to a worktree (or back to local when null). */
  moveSession(sessionId: string, worktreeId: string | null): void {
    const session = this.sessions.get(sessionId)
    if (!session) return
    const previous = session.worktreeId ? this.worktrees.get(session.worktreeId) : undefined
    if (previous?.autoNameSessionId === sessionId) {
      previous.autoNameSessionId = undefined
      previous.autoNamePromptCount = undefined
    }
    session.worktreeId = worktreeId
    const worktree = worktreeId ? this.worktrees.get(worktreeId) : undefined
    if (worktree?.autoNameSessionId) {
      worktree.autoNameSessionId = undefined
      worktree.autoNamePromptCount = undefined
    }
    this.log(`Moved session ${sessionId} to ${worktreeId ?? "local"}`)
    void this.save()
  }

  closeSession(id: string, worktreeId: string | null): void {
    this.closed.delete(id)
    this.closed.set(id, worktreeId)
    if (this.closed.size > CLOSED_LIMIT) this.closed.delete(this.closed.keys().next().value!)
    void this.save()
  }

  removeSession(id: string): void {
    this.sessions.delete(id)

    // Remove this session from any tab order arrays
    for (const [key, order] of Object.entries(this.tabOrder)) {
      const idx = order.indexOf(id)
      if (idx !== -1) {
        order.splice(idx, 1)
        if (order.length === 0) delete this.tabOrder[key]
      }
    }

    for (const [key, pinned] of Object.entries(this.pinnedTabs)) {
      const idx = pinned.indexOf(id)
      if (idx !== -1) {
        pinned.splice(idx, 1)
        if (pinned.length === 0) delete this.pinnedTabs[key]
      }
    }

    void this.save()
  }

  addSection(name: string, color: string | null, worktreeIds?: string[]): Section {
    this.setNormalizedWorktreeOrder(this.worktreeOrder)
    const id = generateId("sec")
    const order = this.worktreeOrder.filter((item) => {
      if (this.sections.has(item)) return true
      const wt = this.worktrees.get(item)
      return !!wt && !wt.sectionId
    }).length
    const sec: Section = { id, name, color, order, collapsed: false }
    this.sections.set(id, sec)
    this.worktreeOrder.push(id)
    if (worktreeIds) {
      for (const wtId of worktreeIds) {
        const wt = this.worktrees.get(wtId)
        if (wt) wt.sectionId = id
      }
    }
    this.setNormalizedWorktreeOrder(this.worktreeOrder)
    this.log(`Added section ${id}: "${name}"`)
    void this.save()
    return sec
  }

  renameSection(id: string, name: string): void {
    const sec = this.sections.get(id)
    if (!sec || !name) return
    sec.name = name
    this.log(`Renamed section ${id} to "${name}"`)
    void this.save()
  }

  setSectionColor(id: string, color: string | null): void {
    const sec = this.sections.get(id)
    if (!sec) return
    sec.color = color
    void this.save()
  }

  toggleSection(id: string): void {
    const sec = this.sections.get(id)
    if (!sec) return
    sec.collapsed = !sec.collapsed
    void this.save()
  }

  deleteSection(id: string): void {
    if (!this.sections.delete(id)) return
    // Ungroup all worktrees in this section — do NOT delete them
    for (const wt of this.worktrees.values()) {
      if (wt.sectionId === id) wt.sectionId = undefined
    }
    this.setNormalizedWorktreeOrder(this.worktreeOrder.filter((item) => item !== id))
    this.log(`Deleted section ${id}, ungrouped its worktrees`)
    void this.save()
  }

  moveSection(id: string, dir: -1 | 1): void {
    const repaired = this.setNormalizedWorktreeOrder(this.worktreeOrder)
    const top = this.worktreeOrder.filter((item) => {
      if (this.sections.has(item)) return true
      const wt = this.worktrees.get(item)
      return !!wt && !wt.sectionId
    })
    const idx = top.indexOf(id)
    const next = idx + dir
    if (idx === -1 || next < 0 || next >= top.length) {
      if (repaired) void this.save()
      return
    }
    const target = top[next]!
    const result = [...this.worktreeOrder]
    const fi = result.indexOf(id)
    if (fi === -1 || result.indexOf(target) === -1) {
      if (repaired) void this.save()
      return
    }
    result.splice(fi, 1)
    const insertAt = result.indexOf(target) + (dir === 1 ? 1 : 0)
    result.splice(insertAt, 0, id)
    this.setNormalizedWorktreeOrder(result)
    void this.save()
  }

  moveToSection(worktreeIds: string[], sectionId: string | null): void {
    // Expand to include all multi-version siblings (same groupId)
    const expanded = new Set(worktreeIds)
    for (const wtId of worktreeIds) {
      const wt = this.worktrees.get(wtId)
      if (!wt?.groupId) continue
      for (const sibling of this.worktrees.values()) {
        if (sibling.groupId === wt.groupId) expanded.add(sibling.id)
      }
    }
    for (const wtId of expanded) {
      const wt = this.worktrees.get(wtId)
      if (!wt) continue
      wt.sectionId = sectionId ?? undefined
    }
    this.setNormalizedWorktreeOrder(this.worktreeOrder)
    void this.save()
  }
}
