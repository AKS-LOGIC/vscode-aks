import type { Activity, FilterState, SessionSummary, WorktreeSummary, Overview, OverviewInput } from "./types"
import type { ManagedSession, Worktree } from "../WorktreeStateManager"
import { sameManagedDirectory, missing, directory, git, ordered, matches, pullRequest } from "./shared"
import type { SessionStatus } from "@aks-copilot/sdk/v2/client"



export async function live(input: OverviewInput, sessions: ManagedSession[]) {
  const dirs = [
    ...new Set(sessions.map((session) => directory(input.root, input.state, session)).filter(Boolean)),
  ] as string[]
  const statuses = new Map<string, Activity>()
  const permissions = new Set<string>()
  const questions = new Set<string>()
  const unavailable = new Set<string>()

  await Promise.all(
    dirs.map(async (dir) => {
      const [status, perms, qs] = await Promise.all([
        input.client.session.status({ directory: dir }),
        input.client.permission.list({ directory: dir }),
        input.client.question.list({ directory: dir }),
      ])
      if (status.error || perms.error || qs.error) unavailable.add(dir)
      for (const [id, value] of Object.entries(status.data ?? {}) as Array<[string, SessionStatus]>) {
        statuses.set(id, value.type)
      }
      for (const value of perms.data ?? []) permissions.add(value.sessionID)
      for (const value of qs.data ?? []) questions.add(value.sessionID)
    }),
  )
  return { permissions, questions, statuses, unavailable }
}

export async function names(input: OverviewInput, sessions: ManagedSession[]) {
  const stale = new Set<string>()
  await Promise.all(
    sessions.map(async (session) => {
      if (input.titles.has(session.id)) return
      const dir = directory(input.root, input.state, session)
      if (!dir) {
        stale.add(session.id)
        return
      }
      const response = await input.client.session.get({ sessionID: session.id, directory: dir })
      if (response.error || !response.data) {
        if (missing(response.error)) stale.add(session.id)
        return
      }
      if (!(await sameManagedDirectory(response.data.directory, dir))) {
        stale.add(session.id)
        return
      }
      input.titles.set(session.id, response.data.title.trim() || session.id)
    }),
  )
  return stale
}

export function sessionSummaries(
  input: OverviewInput,
  sessions: ManagedSession[],
  state: Awaited<ReturnType<typeof live>>,
  stale: Set<string>,
  filters: Set<FilterState> | undefined,
) {
  const summaries = new Map<string, SessionSummary>()
  for (const session of sessions) {
    const dir = directory(input.root, input.state, session)
    const attention = [
      ...(state.permissions.has(session.id) ? (["permission"] as const) : []),
      ...(state.questions.has(session.id) ? (["question"] as const) : []),
    ]
    const cached = input.titles.get(session.id)?.trim()
    const summary: SessionSummary = {
      id: session.id,
      name: (cached || session.id).slice(0, 500),
      activity:
        !dir || stale.has(session.id) || state.unavailable.has(dir)
          ? "offline"
          : (state.statuses.get(session.id) ?? "idle"),
      ...(attention.length ? { attention: [...attention] } : {}),
    }
    if (matches(summary, filters)) summaries.set(session.id, summary)
  }
  return summaries
}

export function worktreeSummaries(
  input: OverviewInput,
  sessions: Map<string, SessionSummary>,
  filters: Set<FilterState> | undefined,
) {
  const stats = new Map(input.stats.worktrees.map((value) => [value.worktreeId, value]))
  const result = new Map<string, WorktreeSummary>()
  for (const worktree of input.state.getWorktrees()) {
    const list = ordered(input.state.getSessions(worktree.id), input.state.getTabOrder()[worktree.id])
      .map((session) => sessions.get(session.id))
      .filter((session): session is SessionSummary => !!session)
    if (filters?.size && list.length === 0) continue
    const changes = stats.get(worktree.id)
    const pull = pullRequest(worktree, input.prs.get(worktree.id))
    result.set(worktree.id, {
      id: worktree.id,
      name: (worktree.label || list[0]?.name || worktree.branch).slice(0, 500),
      branch: worktree.branch.slice(0, 500),
      ...(list.length === 1 ? { session: list[0] } : {}),
      ...(list.length > 1 ? { sessions: list } : {}),
      ...(changes ? { git: git(changes) } : {}),
      ...(pull ? { pullRequest: pull } : {}),
    })
  }
  return result
}

export function grouped(
  input: OverviewInput,
  sessions: ManagedSession[],
  summaries: Map<string, SessionSummary>,
  worktrees: Map<string, WorktreeSummary>,
): Overview {
  const selected = input.filter?.sectionIDs?.length ? new Set(input.filter.sectionIDs) : undefined
  const order = new Map(input.state.getWorktreeOrder().map((id, index) => [id, index]))
  const worktreeOrder = (a: Worktree, b: Worktree) =>
    (order.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (order.get(b.id) ?? Number.MAX_SAFE_INTEGER)
  const sections = input.state
    .getSections()
    .filter((section) => !selected || selected.has(section.id))
    .map((section) => ({
      id: section.id,
      name: section.name.slice(0, 500),
      worktrees: input.state
        .getWorktrees()
        .filter((worktree) => worktree.sectionId === section.id && worktrees.has(worktree.id))
        .sort(worktreeOrder)
        .map((worktree) => worktrees.get(worktree.id)!),
    }))
  const ungrouped = selected
    ? []
    : input.state
        .getWorktrees()
        .filter((worktree) => !worktree.sectionId && worktrees.has(worktree.id))
        .sort(worktreeOrder)
        .map((worktree) => worktrees.get(worktree.id)!)
  const locals = selected
    ? []
    : ordered(
        sessions.filter((session) => !session.worktreeId),
        input.state.getTabOrder().local,
      )
        .map((session) => summaries.get(session.id))
        .filter((session): session is SessionSummary => !!session)
  const local =
    selected || (locals.length === 0 && !input.stats.local)
      ? undefined
      : {
          sessions: locals,
          ...(input.stats.local?.branch ? { branch: input.stats.local.branch } : {}),
          ...(input.stats.local ? { git: git(input.stats.local) } : {}),
        }
  return { sections, ungrouped, ...(local ? { local } : {}) }
}

export async function overview(input: OverviewInput): Promise<Overview> {
  const sessions = input.state.getSessions()
  const [state, stale] = await Promise.all([live(input, sessions), names(input, sessions)])
  const filters = input.filter?.states?.length ? new Set(input.filter.states) : undefined
  const summaries = sessionSummaries(input, sessions, state, stale, filters)
  return grouped(input, sessions, summaries, worktreeSummaries(input, summaries, filters))
}