import type { Worktree, Section, ManagedSession } from "./types"
import { pathKey } from "../project/paths"
import * as path from "path"


export abstract class StateCore {

  protected worktrees = new Map<string, Worktree>()
  protected sessions = new Map<string, ManagedSession>()
  protected closed = new Map<string, string | null>()
  protected sections = new Map<string, Section>()
  protected worktreeOrder: string[] = []
  protected constructor() {}



  // ---------------------------------------------------------------------------
  // Queries
  // ---------------------------------------------------------------------------

  getWorktrees(): Worktree[] {
    return [...this.worktrees.values()]
  }

  getWorktree(id: string): Worktree | undefined {
    return this.worktrees.get(id)
  }

  /**
   * Find worktree by its filesystem path.
   *
   * Compares with `pathKey`, so a symlinked parent (`/tmp` -> `/protected/tmp` on macOS) or a case
   * variant still finds the row. A lexical compare misses both, and every caller uses the answer to
   * decide which worktree a session, a terminal, or a tool call belongs to.
   */
  findWorktreeByPath(wtPath: string): Worktree | undefined {
    const target = pathKey(wtPath)
    for (const wt of this.worktrees.values()) {
      if (pathKey(wt.path) === target) return wt
    }
    return undefined
  }

  getSessions(worktreeId?: string): ManagedSession[] {
    const all = [...this.sessions.values()]
    if (worktreeId === undefined) return all
    return all.filter((s) => s.worktreeId === worktreeId)
  }

  getSession(id: string): ManagedSession | undefined {
    return this.sessions.get(id)
  }

  isSessionClosed(id: string): boolean {
    return this.closed.has(id)
  }

  /** Returns the worktree directory for a session, or undefined for local sessions. */
  directoryFor(sessionId: string): string | undefined {
    const session = this.sessions.get(sessionId)
    if (!session?.worktreeId) return undefined
    return this.worktrees.get(session.worktreeId)?.path
  }

  /** Returns all session IDs that belong to any worktree. */
  worktreeSessionIds(): Set<string> {
    const ids = new Set<string>()
    for (const s of this.sessions.values()) {
      if (s.worktreeId) ids.add(s.id)
    }
    return ids
  }

  protected ordered(order: string[]): string[] {
    const idx = new Map(order.map((id, i) => [id, i] as const))
    return [...this.worktrees.values()]
      .filter((wt) => !wt.sectionId)
      .sort((a, b) => (idx.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (idx.get(b.id) ?? Number.MAX_SAFE_INTEGER))
      .map((wt) => wt.id)
  }

  protected setNormalizedWorktreeOrder(order: string[]): boolean {
    const valid = new Set<string>()
    for (const sec of this.sections.values()) valid.add(sec.id)
    for (const wt of this.worktrees.values()) valid.add(wt.id)

    const result: string[] = []
    const seen = new Set<string>()
    const add = (id: string) => {
      if (!valid.has(id) || seen.has(id)) return
      result.push(id)
      seen.add(id)
    }

    for (const id of order) add(id)
    for (const sec of [...this.sections.values()].sort((a, b) => a.order - b.order)) add(sec.id)
    for (const wt of this.worktrees.values()) add(wt.id)

    const normalized = [
      ...this.ordered(result),
      ...result.filter((id) => this.sections.has(id)),
      ...result.filter((id) => this.worktrees.get(id)?.sectionId),
    ]

    const changed =
      normalized.length !== this.worktreeOrder.length || normalized.some((id, idx) => id !== this.worktreeOrder[idx])
    this.worktreeOrder = normalized
    return this.syncSectionOrder() || changed
  }

  protected syncSectionOrder(): boolean {
    const top = this.worktreeOrder.filter((id) => {
      if (this.sections.has(id)) return true
      return false
    })
    const index = new Map(top.map((id, idx) => [id, idx] as const))
    const changes = [...this.sections.values()].map((sec) => {
      const order = index.get(sec.id)
      if (order === undefined || sec.order === order) return false
      sec.order = order
      return true
    })
    return changes.some(Boolean)
  }

  // ---------------------------------------------------------------------------
  // Sections
  // ---------------------------------------------------------------------------

  getSections(): Section[] {
    return [...this.sections.values()].sort((a, b) => a.order - b.order)
  }

  getSection(id: string): Section | undefined {
    return this.sections.get(id)
  }

  /** Return IDs of worktrees assigned to the given section. */
  getWorktreesInSection(id: string): string[] {
    const result: string[] = []
    for (const wt of this.worktrees.values()) {
      if (wt.sectionId === id) result.push(wt.id)
    }
    return result
  }}
