import type { WorktreeState, WorktreeGitStats, SectionState, RunStatus, PRStatus } from "../../src/types/messages"
import type { Activity } from "../../../src/shared/session-activity"

export type WorktreeHealth = "absent-restorable" | "absent-gone" | "unregistered" | "unavailable"
export type Translate = (key: string, params?: Record<string, string | number>) => string

export interface WorktreeItemProps {
  preview?: boolean
  worktree: WorktreeState
  /** Stable composite ID used by multi-project sidebar bodies. */
  sidebarId?: string
  /** Display label (resolved from label, first session title, or branch). */
  label: string
  /** Branch name shown as subtitle when it differs from the label. */
  subtitle?: string
  active: boolean
  pendingDelete: boolean
  completed?: boolean
  onCompletionEnd?: () => void
  busy: boolean
  activity: Activity
  blocked?: boolean
  /**
   * The worktree has a problem the user can act on. Drives the stale styling and hides actions that
   * need a live directory, so an indeterminate `unavailable` health must not set it — see
   * {@link actionable}.
   */
  stale: boolean
  /**
   * Why this worktree is unhealthy, when the health reconcile knows. Refines the generic "stale"
   * badge into something actionable, and decides which recovery actions are offered.
   */
  health?: WorktreeHealth
  /** Re-create the worktree folder from its surviving branch. */
  onRestore?: () => void
  /** Drop the entry but keep its sessions, moving them to Local. */
  onRemoveKeepSessions?: () => void
  /** 1-indexed shortcut number shown as ⌘2, ⌘3, etc. Pass 0, >9, or undefined to hide. */
  shortcut?: number
  stats?: WorktreeGitStats
  /** Navigation hint text shown in the hover card (e.g. "⌘⌥↑"). */
  navHint?: string
  /** Number of sessions attached to this worktree. */
  sessions: number
  /** Whether this worktree is part of a multi-version group. */
  grouped: boolean
  /** Whether this is the first item in a group. */
  groupStart: boolean
  /** Whether this is the last item in a group. */
  groupEnd: boolean
  /** Group size (only used when groupStart is true). */
  groupSize: number
  /** Whether renaming is active on this item. */
  renaming: boolean
  /** Current rename input value. */
  renameValue: string
  /** Keybinding string for the close/delete action. */
  closeKeybind: string
  /** Keybinding string for the open-in-vscode action. */
  openKeybind: string
  /** PR status for this worktree's branch, or null if no PR. */
  pr?: PRStatus
  runStatus?: RunStatus
  /** Callback when the PR badge is clicked. */
  onOpenPR?: () => void
  onOpenComments?: () => void
  /** Available sections for the "Move to Section" submenu. */
  sections?: SectionState[]
  /** ID of the section this worktree currently belongs to (for disabling current item). */
  currentSectionId?: string
  /** Move this worktree to a section (or null for ungrouped). */
  onMoveToSection?: (sectionId: string | null) => void
  /** Move this worktree to a new section. */
  onMoveToNewSection?: () => void

  onClick: () => void
  onDelete: (e: MouseEvent) => void
  onCancelDelete?: () => void
  onStartRename: (current: string) => void
  onRenameInput: (value: string) => void
  onCommitRename: () => void
  onCancelRename: () => void
  onRemoveStale: () => void
  onCopyPath: () => void
  onOpen: () => void
  onUpdateBase?: () => void
}
