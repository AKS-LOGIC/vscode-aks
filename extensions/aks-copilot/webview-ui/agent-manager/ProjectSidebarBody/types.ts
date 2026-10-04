import type {
  AgentManagerStateMessage,
  AgentProjectSnapshot,
  LocalGitStats,
  PRStatus,
  ProjectSessionInfo,
  WorktreeGitStats,
} from "../../src/types/messages"
import type { LanguageContextValue } from "../../src/context/language"
import type { Activity } from "../../../src/shared/session-activity"
import type { ProjectStore } from "../project/store"

export interface Props {
  project: AgentProjectSnapshot
  state?: AgentManagerStateMessage
  store?: ProjectStore
  busy: (id: string) => boolean
  blocked: (id: string) => boolean
  activityFor: (worktreeId: string | null) => Activity
  stats?: Record<string, WorktreeGitStats>
  local?: LocalGitStats
  prs?: Record<string, PRStatus | null>
  sessions?: ProjectSessionInfo[]
  selectedProject?: string
  selection?: string
  currentSessionID?: () => string | undefined
  bindings: Record<string, string>
  t: LanguageContextValue["t"]
  onSelectLocal: (projectId: string) => void
  onSelectWorktree: (projectId: string, worktreeId: string) => void
  onOpenComments?: (projectId: string, worktreeId: string) => void
  onOpenPR?: (projectId: string, worktreeId: string) => void
  onCreateSection: (worktreeIds?: string[]) => void
  renamingSection: () => string | undefined
  onRenameEnd: () => void
  shortcutMap?: () => Map<string, number>
}
