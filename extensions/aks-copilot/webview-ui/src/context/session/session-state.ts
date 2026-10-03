/**
 * Core session runtime state: signals, stores, and collections shared by every
 * other session module. Derived accessors and submission bookkeeping live in
 * `session-state-accessors.ts`.
 */
import { createSignal } from "solid-js"
import { createStore, produce } from "solid-js/store"
import type {
  AgentInfo,
  Message,
  McpStatusEntry,
  ModelSelection,
  ModelUsageMap,
  Part,
  PermissionRequest,
  QuestionRequest,
  SessionCloseReason,
  SessionInfo,
  SessionModelUsage,
  SessionStatusInfo,
  SkillInfo,
  SuggestionRequest,
  TodoItem,
  ToolPart,
} from "../../types/messages"
import type { Timing } from "../session-timing"
import { createSessionPaging } from "../session-paging"
import { PartStash } from "../part-stash"
import { createAbortState } from "../abort-state"
import { createCloudPrune } from "../session-cloud-prune"
import { emptyPageState, type MessagePageState } from "../session-utils"
import type { SessionRuntime, SessionRuntimeDeps } from "./runtime"

export const MESSAGE_PAGE_LIMIT = 80

export interface SessionStore {
  sessions: Record<string, SessionInfo>
  messages: Record<string, Message[]>
  parts: Record<string, Part[]>
  toolParts: Record<string, ToolPart[]>
  todos: Record<string, TodoItem[]>
  modelSelections: Record<string, ModelSelection | null>
  sessionOverrides: Record<string, ModelSelection>
  agentSelections: Record<string, string>
  variantSelections: Record<string, string>
  recentModels: ModelSelection[]
  favoriteModels: ModelSelection[]
  modelUsageHistory: ModelUsageMap
  modelUsage: Record<string, { requestID: string; data?: SessionModelUsage }>
}

interface CloseState {
  reason: SessionCloseReason
  parentID?: string
  eventID?: string
  seen?: boolean
}

export function createSessionState(rt: SessionRuntime, deps: SessionRuntimeDeps) {
  const { post, isConnected } = deps

  const [currentSessionID, setCurrentSessionID] = createSignal<string | undefined>()
  const [scrollBottomID, setScrollBottomID] = createSignal<string>()
  const [agentProjectId, setAgentProjectId] = createSignal<string | undefined>()
  const [draftSessionID, setDraftSessionID] = createSignal<string | undefined>()
  const [userClearedSession, setUserClearedSession] = createSignal(false)

  const [statusMap, setStatusMap] = createStore<Record<string, SessionStatusInfo>>({})
  const [closeMap, setCloseMap] = createStore<Record<string, CloseState | undefined>>({})
  const [timingMap, setTimingMap] = createStore<Record<string, Timing>>({})
  const [submissionMap, setSubmissionMap] = createStore<Record<string, number>>({})
  const pendingSubmissions = new Map<string, string>()
  const removedSessions = new Set<string>()
  const terminalPermissions = new Map<string, undefined>()
  const aborts = createAbortState()

  const [loading, setLoading] = createSignal(false)
  const [loaded, setLoaded] = createSignal<Set<string>>(new Set())
  const paging = createSessionPaging(post, isConnected)
  const [pages, setPages] = createStore<Record<string, MessagePageState>>({})

  const stash = new PartStash()

  const [permissions, setPermissions] = createSignal<PermissionRequest[]>([])
  const [respondingPermissions, setRespondingPermissions] = createSignal<Set<string>>(new Set())
  const [questions, setQuestions] = createSignal<QuestionRequest[]>([])
  const [questionErrors, setQuestionErrors] = createSignal<Set<string>>(new Set())
  const [suggestions, setSuggestions] = createSignal<SuggestionRequest[]>([])
  const [suggestionErrors, setSuggestionErrors] = createSignal<Set<string>>(new Set())
  const [respondingSuggestions, setRespondingSuggestions] = createSignal<Set<string>>(new Set())

  const [userSetAgents, setUserSetAgents] = createSignal<Record<string, boolean>>({})
  const [preferredSelection, setPreferredSelection] = createSignal<ModelSelection & { variant?: string }>()
  const [preferencesReady, setPreferencesReady] = createSignal(false)

  const [agents, setAgents] = createSignal<AgentInfo[]>([])
  const [allAgents, setAllAgents] = createSignal<AgentInfo[]>([])
  const [defaultAgent, setDefaultAgent] = createSignal("code")
  const [pendingKiloModel, setPendingKiloModel] = createSignal<{
    modelID?: string
    agent?: string
    after: number
  } | null>(null)
  const [catalog, setCatalog] = createSignal(0)
  const [skills, setSkills] = createSignal<SkillInfo[]>([])
  const [mcpStatus, setMcpStatus] = createSignal<Record<string, McpStatusEntry>>({})
  const [mcpLoading, setMcpLoading] = createSignal<string | null>(null)
  const [pendingAgentSelection, setPendingAgentSelection] = createSignal<string | null>(null)

  const [cloudPreviewId, setCloudPreviewId] = createSignal<string | null>(null)
  const [hiddenErrors, setHiddenErrors] = createSignal<Set<string>>(new Set())
  const [dismissals, setDismissals] = createStore<Record<string, ReadonlySet<string>>>({})
  const dismissedBackgroundJobs = (id: string): ReadonlySet<string> => dismissals[id] ?? new Set<string>()
  const dismissBackgroundJobs = (id: string, ids: string[]) => {
    if (!ids.length) return
    setDismissals(id, (current) => new Set([...(current ?? []), ...ids]))
  }

  const [worktreeStats, setWorktreeStats] = createSignal<
    { files: number; additions: number; deletions: number } | undefined
  >()

  const pendingOptimistic = new Map<string, Set<string>>()
  const optimisticParts = new Map<string, Set<string>>()
  const freshSessions = new Set<string>()

  const [store, setStore] = createStore<SessionStore>({
    sessions: {},
    messages: {},
    parts: {},
    toolParts: {},
    todos: {},
    modelSelections: {},
    sessionOverrides: {},
    agentSelections: {},
    variantSelections: {},
    recentModels: [],
    favoriteModels: [],
    modelUsageHistory: {},
    modelUsage: {},
  })
  const [modelUsageReady, setModelUsageReady] = createSignal(false)

  const { pendingCloudPrune, prune: pruneCloudOrphans } = createCloudPrune((m) => setStore("parts", produce(m)), stash)

  return {
    currentSessionID,
    setCurrentSessionID,
    scrollBottomID,
    setScrollBottomID,
    agentProjectId,
    setAgentProjectId,
    draftSessionID,
    setDraftSessionID,
    userClearedSession,
    setUserClearedSession,
    statusMap,
    setStatusMap,
    closeMap,
    setCloseMap,
    timingMap,
    setTimingMap,
    submissionMap,
    setSubmissionMap,
    pendingSubmissions,
    removedSessions,
    terminalPermissions,
    aborts,
    loading,
    setLoading,
    loaded,
    setLoaded,
    paging,
    pages,
    setPages,
    stash,
    permissions,
    setPermissions,
    respondingPermissions,
    setRespondingPermissions,
    questions,
    setQuestions,
    questionErrors,
    setQuestionErrors,
    suggestions,
    setSuggestions,
    suggestionErrors,
    setSuggestionErrors,
    respondingSuggestions,
    setRespondingSuggestions,
    userSetAgents,
    setUserSetAgents,
    preferredSelection,
    setPreferredSelection,
    preferencesReady,
    setPreferencesReady,
    agents,
    setAgents,
    allAgents,
    setAllAgents,
    defaultAgent,
    setDefaultAgent,
    pendingKiloModel,
    setPendingKiloModel,
    catalog,
    setCatalog,
    skills,
    setSkills,
    mcpStatus,
    setMcpStatus,
    mcpLoading,
    setMcpLoading,
    pendingAgentSelection,
    setPendingAgentSelection,
    cloudPreviewId,
    setCloudPreviewId,
    hiddenErrors,
    setHiddenErrors,
    dismissals,
    setDismissals,
    dismissedBackgroundJobs,
    dismissBackgroundJobs,
    worktreeStats,
    setWorktreeStats,
    pendingOptimistic,
    optimisticParts,
    freshSessions,
    store,
    setStore,
    modelUsageReady,
    setModelUsageReady,
    pendingCloudPrune,
    pruneCloudOrphans,
    emptyPageState,
    MESSAGE_PAGE_LIMIT,
  }
}
