/** @jsxImportSource solid-js */
import { LOCAL } from "../navigate"
import { createModeRouter } from "../mode-router"
import { createProjectRegistry, type PersistedProjectTabs } from "../project/registry"
import { createSidebarCollapse } from "../sidebar-collapse"
import { createSignal, onCleanup, type Setter } from "solid-js"
import { defaultBase as projectDefaultBase } from "../project/default-base"
import { defaultBindings } from "../keybind-defaults"
import { tracker } from "../telemetry"
import { type AgentManagerSidebarTarget, type AgentManagerStateMessage, type AgentProjectSnapshot, type ManagedSessionState, type SectionState, type WorktreeState } from "../../src/types/messages"
import { type SetupState } from "../project/progress"
import { type SidebarSelection } from "./context"
import { type WorktreeBusyState } from "../project/store"
import { useBaseUpdate } from "../update-from-base"
import { useDialog } from "@aks-copilot/ui/context/dialog"
import { useLanguage } from "../../src/context/language"
import { usePendingCreate } from "../pending-create"
import { useSession } from "../../src/context/session"
import { useVSCode } from "../../src/context/vscode"
import type { Ctx } from "./context"

export function setupCoreState ($ctx: Ctx) {
  const { t } = useLanguage()
  $ctx.t = t
  const session = useSession()
  $ctx.session = session
  const vscode = useVSCode()
  $ctx.vscode = vscode
  const dialog = useDialog()
  $ctx.dialog = dialog
  const updateBase = useBaseUpdate(session)
  const update = () =>
    updateBase(
      selection(),
      activeProjectId(),
      managedSessions().find((item) => item.worktreeId === selection() && item.id === session.currentSessionID())?.id,
    )
  $ctx.update = update
  const mode = createModeRouter()
  $ctx.mode = mode
  $ctx.sidebarSearchMenu = undefined
  const [kb, setKb] = createSignal<Record<string, string>>(defaultBindings)
  $ctx.kb = kb
  $ctx.setKb = setKb
  const [setup, setSetup] = createSignal<SetupState>({ active: false, message: "" })
  $ctx.setup = setup
  $ctx.setSetup = setSetup
  const worktrees = () => registry.active().worktrees()
  $ctx.worktrees = worktrees
  const setWorktrees = (v: Parameters<Setter<WorktreeState[]>>[0]) => registry.active().setWorktrees(v)
  const managedSessions = () => registry.active().managedSessions()
  $ctx.managedSessions = managedSessions
  const setManagedSessions = (v: Parameters<Setter<ManagedSessionState[]>>[0]) =>
    registry.active().setManagedSessions(v)
  const [selection, setSelection] = createSignal<SidebarSelection>(LOCAL)
  $ctx.selection = selection
  $ctx.setSelection = setSelection
  const metrics = tracker(vscode)
  $ctx.metrics = metrics
  const [repoBranch, setRepoBranch] = createSignal<string | undefined>()
  $ctx.repoBranch = repoBranch
  $ctx.setRepoBranch = setRepoBranch
  const busyWorktrees = () => registry.active().busy()
  $ctx.busyWorktrees = busyWorktrees
  const setBusyWorktrees: Setter<Map<string, WorktreeBusyState>> = (v) => registry.active().setBusy(v)
  $ctx.setBusyWorktrees = setBusyWorktrees
  const staleWorktreeIds = () => registry.active().staleWorktreeIds()
  $ctx.staleWorktreeIds = staleWorktreeIds
  const setStaleWorktreeIds: Setter<Set<string>> = (v) => registry.active().setStaleWorktreeIds(v)
  /** True while the ⌘/Ctrl jump modifier is held — reveals the ⌘1-9 badges on all sidebar items. */
  const [held, setHeld] = createSignal(false)
  $ctx.held = held
  $ctx.setHeld = setHeld
  const [worktreesLoaded, setWorktreesLoaded] = createSignal(false)
  $ctx.worktreesLoaded = worktreesLoaded
  $ctx.setWorktreesLoaded = setWorktreesLoaded
  const [sessionsLoaded, setSessionsLoaded] = createSignal(false)
  $ctx.sessionsLoaded = sessionsLoaded
  $ctx.setSessionsLoaded = setSessionsLoaded
  const [isGitRepo, setIsGitRepo] = createSignal(true)
  $ctx.isGitRepo = isGitRepo
  $ctx.setIsGitRepo = setIsGitRepo
  const [repoDetectedBranch, setRepoDetectedBranch] = createSignal<string | undefined>()
  $ctx.setRepoDetectedBranch = setRepoDetectedBranch
  const [projectList, setProjectList] = createSignal<AgentProjectSnapshot[]>([])
  $ctx.projectList = projectList
  $ctx.setProjectList = setProjectList
  const [restricted, setRestricted] = createSignal(false)
  $ctx.restricted = restricted
  $ctx.setRestricted = setRestricted
  const [multiProject, setMultiProject] = createSignal(false)
  $ctx.multiProject = multiProject
  $ctx.setMultiProject = setMultiProject

  const [currentProjectId, setCurrentProjectId] = createSignal<string | undefined>()
  $ctx.currentProjectId = currentProjectId
  $ctx.setCurrentProjectId = setCurrentProjectId
  const [projectStates, setProjectStates] = createSignal<Record<string, AgentManagerStateMessage>>({})
  $ctx.projectStates = projectStates
  $ctx.setProjectStates = setProjectStates
  const activeProjectId = () => projectList().find((p) => p.active)?.id ?? currentProjectId()
  $ctx.activeProjectId = activeProjectId
  const activateSelection = (target: AgentManagerSidebarTarget, restore?: boolean) => {
    $ctx.saveTabMemory()
    $ctx.comments.cancel()
    vscode.postMessage({ type: "agentManager.activateSelection", target, restore })
  }
  $ctx.activateSelection = activateSelection
  const creation = usePendingCreate(activeProjectId, (projectId, worktreeId) =>
    activateSelection({ projectId, kind: "worktree", worktreeId }),
  )
  $ctx.creation = creation
  const isActivePayload = (pid: string | undefined) =>
    projectList().length === 0 || pid === undefined || pid === activeProjectId()
  $ctx.isActivePayload = isActivePayload

  const repoDefaultBranch = () => repoDetectedBranch() ?? "main"
  $ctx.repoDefaultBranch = repoDefaultBranch

  const DEFAULT_SIDEBAR_WIDTH = 260
  const MIN_SIDEBAR_WIDTH = 200
  $ctx.MIN_SIDEBAR_WIDTH = MIN_SIDEBAR_WIDTH
  const MAX_SIDEBAR_WIDTH_RATIO = 0.4
  $ctx.MAX_SIDEBAR_WIDTH_RATIO = MAX_SIDEBAR_WIDTH_RATIO
  const persisted = vscode.getState<
    PersistedProjectTabs & { sidebarWidth?: number; sidePanelWidth?: number; sidebarCollapsed?: boolean }
  >()
  $ctx.persisted = persisted
  const registry = createProjectRegistry({
    persisted: persisted ?? {},
    activeId: () => currentProjectId() ?? "single",
  })
  $ctx.registry = registry
  onCleanup(session.trackScopes(registry.scopes))
  const defaultBase = (id: string) =>
    projectDefaultBase(registry.ensure(id), id === activeProjectId(), repoDetectedBranch())
  $ctx.defaultBase = defaultBase
  const localSessionIDs = () => registry.active().tabs.ids()
  $ctx.localSessionIDs = localSessionIDs
  const setLocalSessionIDs = (next: string[] | ((prev: string[]) => string[])) => registry.active().tabs.set(next)
  $ctx.setLocalSessionIDs = setLocalSessionIDs
  /** Remove a session ID from the local tab (no-op if absent). */
  const evictLocal = (sid: string) =>
    setLocalSessionIDs((prev) => (prev.includes(sid) ? prev.filter((id) => id !== sid) : prev))
  $ctx.evictLocal = evictLocal
  // Local sessions the user closed while a host state push can still list them.
  // Keyed per project so switching projects cannot prune another project's
  // suppression entry. Kept until the host stops tracking the id so a stale push
  // cannot resurrect the tab; see `restoreTrackedTabs` in the state handler.
  const closedLocals = new Map<string, Set<string>>()
  const closedSet = () => {
    const key = currentProjectId() ?? "single"
    const existing = closedLocals.get(key)
    if (existing) return existing
    const set = new Set<string>()
    closedLocals.set(key, set)
    return set
  }
  $ctx.closedSet = closedSet
  const [sidebarWidth, setSidebarWidth] = createSignal(persisted?.sidebarWidth ?? DEFAULT_SIDEBAR_WIDTH)
  $ctx.sidebarWidth = sidebarWidth
  $ctx.setSidebarWidth = setSidebarWidth
  const sidebar = createSidebarCollapse(vscode, { initial: persisted?.sidebarCollapsed })
  $ctx.sidebar = sidebar
  const sidebarCollapsed = sidebar.collapsed
  $ctx.sidebarCollapsed = sidebarCollapsed
  const expandSidebar = sidebar.expand
  $ctx.expandSidebar = expandSidebar
  const toggleSidebar = sidebar.toggle
  $ctx.toggleSidebar = toggleSidebar
  const sections = () => registry.active().sections()
  $ctx.sections = sections
  const setSections = (v: Parameters<Setter<SectionState[]>>[0]) => registry.active().setSections(v)
  $ctx.sidebarRaf = undefined
  $ctx.pendingSidebarWidth = undefined
  const [history, setHistory] = createSignal(false)
  $ctx.history = history
  $ctx.setHistory = setHistory
  const [historyProject, setHistoryProject] = createSignal<string | undefined>()
  $ctx.historyProject = historyProject
  const [historySwitches, setHistorySwitches] = createSignal<string[]>([])
  $ctx.historySwitches = historySwitches
  $ctx.setHistorySwitches = setHistorySwitches
  const closeHistory = () => {
    setHistory(false)
    setHistoryProject(undefined)
    setHistorySwitches([])
  }
  $ctx.closeHistory = closeHistory
  const openHistory = (pid?: string) => {
    $ctx.comments.cancel()
    const scoped = pid !== undefined && multiProject()
    if (scoped && (currentProjectId() !== pid || historySwitches().length > 0))
      setHistorySwitches((prev) => (prev.includes(pid) ? prev : [...prev, pid]))
    setHistoryProject(scoped ? pid : undefined)
    setHistory(true)
    if (scoped) {
      // Activate the target so the session store and pick routing use that project.
      activateSelection({ projectId: pid, kind: "local" })
    }
  }
  $ctx.openHistory = openHistory
}
