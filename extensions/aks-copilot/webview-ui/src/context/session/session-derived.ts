/**
 * Derived accessors and computed values for the session context (messages,
 * visibility, cost/context usage, status text).
 */
import { createMemo } from "solid-js"
import {
  buildCostBreakdown,
  buildFamilyCosts,
  buildFamilyLabelsFromTools,
  buildFamilyParentsFromTools,
  calcContextUsage,
  computeStatus,
  emptyPageState,
} from "../session-utils"
import { activeUserMessageID, visibleMessages as filterVisibleMessages } from "../session-queue"
import type { ContextUsage, Message, SessionInfo, SessionModelUsage, SessionStatusInfo, TodoItem } from "../../types/messages"
import type { SessionRuntime, SessionRuntimeDeps } from "./runtime"

export function createSessionDerived(
  rt: SessionRuntime,
  deps: SessionRuntimeDeps & { provider: any; t: (key: string) => string },
) {
  const { provider, t } = deps
  const {
    store,
    stash,
    currentSessionID,
    draftSessionID,
    pages,
    statusMap,
  } = rt

  // Computed values
  const currentSession = () => {
    const id = currentSessionID()
    return id ? store.sessions[id] : undefined
  }

  const pageState = () => {
    const id = currentSessionID() ?? draftSessionID()
    return id ? (pages[id] ?? emptyPageState) : emptyPageState
  }

  const loadingOlderMessages = () => pageState().loadingOlder
  const hasOlderMessages = () => pageState().hasMore
  const messageMutation = () => pageState().lastMutation

  const messages = () => {
    const id = currentSessionID() ?? draftSessionID()
    return id ? store.messages[id] || [] : []
  }

  // Keep off-screen history in the non-reactive stash, but track live parts so
  // newly streamed messages invalidate the transcript.
  const getParts = (messageID: string) => stash.read(messageID, store.parts)

  const getSessionToolParts = (sessionID: string) => store.toolParts[sessionID] ?? []

  const getSessionToolCount = (sessionID: string) => store.toolParts[sessionID]?.length ?? 0

  const allMessages = () => store.messages

  const allParts = () => store.parts

  const allStatusMap = () => statusMap as Record<string, SessionStatusInfo>

  const userMessages = createMemo(() => messages().filter((m: Message) => m.role === "user"))

  function visible(sessionID: string) {
    return filterVisibleMessages(
      store.messages[sessionID] ?? [],
      store.sessions[sessionID]?.revert ?? undefined,
      (msg: Message) => getParts(msg.id),
    )
  }

  const revert = createMemo(() => {
    const id = currentSessionID()
    // revert can be null (cleared by unrevert) or undefined (never set) — treat both as "no revert"
    return id ? (store.sessions[id]?.revert ?? undefined) : undefined
  })

  const visibleMessages = createMemo(() => {
    const id = currentSessionID() ?? draftSessionID()
    return id ? visible(id) : []
  })

  const revertedCount = createMemo(() => {
    const boundary = revert()?.messageID
    if (!boundary) return 0
    return userMessages().filter((m: Message) => m.id >= boundary).length
  })

  const summary = createMemo(() => {
    const id = currentSessionID()
    return id ? (store.sessions[id]?.summary ?? undefined) : undefined
  })

  const todos = () => {
    const id = currentSessionID()
    return id ? store.todos[id] || [] : []
  }

  const sessions = createMemo(() =>
    Object.values(store.sessions)
      .filter((s: SessionInfo) => !s.id.startsWith("cloud:"))
      .sort((a: SessionInfo, b: SessionInfo) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
  )

  /**
   * Per-session **own cost** — reads `store.messages` for per-session
   * propagated totals and task metadata as a fallback for parent links.
   */
  const familyCosts = createMemo<Map<string, number>>(() => {
    const id = currentSessionID()
    if (!id) return new Map()
    const family = rt.visibleFamily(id)
    const msgs: Record<string, Message[]> = {}
    for (const sid of family) msgs[sid] = visible(sid)
    const parents = buildFamilyParentsFromTools(family, (sid: string) => rt.visibleToolParts(sid, msgs[sid] ?? []))
    return buildFamilyCosts(family, msgs, store.sessions, parents)
  })

  /** Child session labels — only reads store.parts (not message costs). */
  const familyLabels = createMemo<Map<string, string>>(() => {
    const id = currentSessionID()
    if (!id) return new Map()
    const family = rt.visibleFamily(id)
    const msgs: Record<string, Message[]> = {}
    for (const sid of family) msgs[sid] = visible(sid)
    return buildFamilyLabelsFromTools(family, (sid: string) => rt.visibleToolParts(sid, msgs[sid] ?? []))
  })

  /** Combined cost breakdown with labels. */
  const costBreakdown = createMemo<Array<{ label: string; cost: number }>>(() => {
    const id = currentSessionID()
    const costs = familyCosts()
    if (!id || costs.size === 0) return []
    return buildCostBreakdown(id, costs, familyLabels(), t("context.stats.thisSession"))
  })

  // Status text derived from current turn's assistant message parts
  const statusText = createMemo<string | undefined>(() => {
    if (rt.status() === "idle") return undefined
    const thinking = t("ui.sessionTurn.status.thinking")
    const fallback = t("ui.sessionTurn.status.consideringNextSteps")
    const id = currentSessionID()
    const msgs = messages()
    const activeID = activeUserMessageID(msgs, rt.statusInfo(), (msg: Message) => getParts(msg.id), rt.submitting())
    const activeIdx = activeID
      ? msgs.findIndex((msg: Message) => msg.id === activeID)
      : msgs.findLastIndex((m: Message) => m.role === "user")
    if (activeIdx < 0) return thinking

    for (let i = msgs.length - 1; i > activeIdx; i--) {
      if (msgs[i].role !== "assistant") continue
      const parts = getParts(msgs[i].id)
      if (parts.length === 0) return thinking
      const raw = computeStatus(parts[parts.length - 1], t) ?? fallback
      // When delegating to a subagent and that subagent is blocked on a prompt,
      // replace the generic "Delegating work" label with a more informative one.
      if (raw === t("ui.sessionTurn.status.delegating")) {
        const scoped = rt.scopedPermissions(id)
        if (scoped.length > 0) return t("ui.sessionTurn.status.delegatingWaitingPermission")
        const scopedQ = rt.scopedQuestions(id)
        if (scopedQ.length > 0) return t("ui.sessionTurn.status.delegatingWaitingQuestion")
      }
      return raw
    }
    return thinking
  })

  const modelUsage = createMemo<SessionModelUsage | undefined>(() => {
    const id = currentSessionID()
    return id ? store.modelUsage[id]?.data : undefined
  })

  const contextUsage = createMemo<ContextUsage | undefined>(() => {
    const msgs = visibleMessages()
    for (let i = msgs.length - 1; i >= 0; i--) {
      const m = msgs[i]
      if (m.role !== "assistant" || !m.tokens) continue
      const usage = calcContextUsage(m.tokens, undefined)
      if (usage.tokens === 0) continue
      const sel = rt.selected()
      const model = sel ? provider.findModel(sel) : undefined
      const limit = model?.limit?.context ?? model?.contextLength
      return calcContextUsage(m.tokens, limit)
    }
    return undefined
  })

  return {
    currentSession,
    pageState,
    loadingOlderMessages,
    hasOlderMessages,
    messageMutation,
    messages,
    getParts,
    getSessionToolParts,
    getSessionToolCount,
    allMessages,
    allParts,
    allStatusMap,
    userMessages,
    visible,
    revert,
    visibleMessages,
    revertedCount,
    summary,
    todos,
    sessions,
    familyCosts,
    familyLabels,
    costBreakdown,
    statusText,
    modelUsage,
    contextUsage,
  }
}
