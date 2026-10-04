import { Show, type Component } from "solid-js"
import type {
  LocalGitStats,
  ManagedSessionState,
  PRStatus,
  RunStatus,
  SectionState,
  WorktreeGitStats,
  WorktreeState,
} from "../src/types/messages"
import type { LanguageContextValue } from "../src/context/language"
import type { SidebarSearchItem } from "./sidebar-search"
import { LOCAL } from "./navigate"
import { useVSCode } from "../src/context/vscode"
import { useDialog } from "@aks-copilot/ui/context/dialog"
import { OrphanNotice } from "./orphans/OrphanNotice"
import { OrphanDialog } from "./orphans/OrphanDialog"
import type { OrphanDirectory } from "./project/store"
import { SidebarSectionHeader } from "./SidebarSectionHeader"
import { WorktreeSectionActions } from "./WorktreeSectionActions"
import { StatsSkeleton, WorktreeSkeleton } from "./Skeleton"
import type { SidebarSearchMenuRef } from "./SidebarSearchMenu"
import { LocalActivity } from "../src/components/shared/ActivityIcon"
import { label, type Activity } from "../../src/shared/session-activity"
import { WorktreeList } from "./SidebarBody/worktree-list"

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent)

/** Everything the legacy single-project sidebar body reads from the app. */
export interface SidebarBodyProps {
  t: LanguageContextValue["t"]
  projectId?: string
  selection: () => string | null
  currentSessionID: () => string | undefined
  selectLocal: () => void
  selectWorktree: (id: string) => void
  onOpenComments?: (id: string) => void
  onOpenPR?: (id: string) => void
  activityFor: (id: string | null) => Activity
  repoBranch: () => string | undefined
  localStats: () => LocalGitStats | undefined
  search: { items: () => SidebarSearchItem[]; current: () => SidebarSearchItem | undefined }
  bindings: () => Record<string, string>
  defaultBranch: () => string
  isGitRepo: () => boolean
  loaded: () => boolean
  worktreesLoaded: () => boolean
  sessionsLoaded: () => boolean
  onSearchRef: (ref: SidebarSearchMenuRef | undefined) => void
  onSearchSelect: (item: SidebarSearchItem) => void
  onCreateWorktree: () => void
  onNewWorktree: () => void
  onNewSection: () => void
  onShortcuts: () => void
  onHistory: () => void
  sections: () => SectionState[]
  sortedWorktrees: () => WorktreeState[]
  sidebarOrder: () => { id: string }[]
  sidebarWorktreeOrder: () => string[]
  setSidebarWorktreeOrder: (fn: (prev: string[]) => string[]) => void
  draggingWorktree: () => string | undefined
  setDraggingWorktree: (id: string | undefined) => void
  moveToSection: (ids: string[], sectionId: string | null) => void
  moveSection: (id: string, dir: -1 | 1) => void
  renamingSection: () => string | null
  setRenamingSection: (id: string | null) => void
  managedSessions: () => ManagedSessionState[]
  worktreeLabel: (wt: WorktreeState) => string
  worktreeSubtitle: (wt: WorktreeState) => string | undefined
  pendingDelete: () => string | null
  busy: (id: string) => boolean
  blocked: (id: string) => boolean
  isStaleWorktree: (id: string) => boolean
  /** Why an unhealthy worktree is unhealthy, when known. */
  worktreeHealth?: (id: string) => "absent-restorable" | "absent-gone" | "unregistered" | "unavailable" | undefined
  /** Leftover folders under `.kilo/worktrees/` that no worktree claims. */
  orphanDirectories?: () => OrphanDirectory[]
  /** Restore a deleted worktree folder from its branch. */
  onRestoreWorktree?: (id: string) => void
  /** Drop the entry but move its sessions to Local. */
  onRemoveStaleKeepSessions?: (id: string) => void
  shortcutMap: () => Map<string, number>
  worktreeStats: () => Record<string, WorktreeGitStats>
  prStatuses: () => Record<string, PRStatus | null>
  runStatuses: () => Record<string, RunStatus>
  cancelPendingDelete: () => void
  handleDeleteWorktree: (id: string, e: MouseEvent) => void
  confirmRemoveStaleWorktree: (id: string) => void
  track: (event: string, source: string, action: () => void) => () => void
}

/** Legacy single-project sidebar body: local repo, worktrees, unassigned sessions. */
export const SidebarBody: Component<SidebarBodyProps> = (props) => {
  const vscode = useVSCode()
  const dialog = useDialog()
  const openOrphanDialog = () =>
    dialog.show(() => (
      <OrphanDialog
        orphans={props.orphanDirectories?.() ?? []}
        onReveal={(path) => vscode.postMessage({ type: "agentManager.revealPath", path })}
        onDelete={(paths) => {
          vscode.postMessage({ type: "agentManager.cleanOrphanDirectories", paths })
          dialog.close()
        }}
        onClose={() => dialog.close()}
      />
    ))
  const localState = () => props.activityFor(null)

  return (
    <>
      {/* Local repo item */}
      <button
        class={`am-local-item ${props.selection() === LOCAL ? "am-local-item-active" : ""}`}
        data-sidebar-id="local"
        onClick={() => props.selectLocal()}
      >
        <LocalActivity state={localState()} label={props.t(label(localState()))} />
        <div class="am-local-text">
          <span class="am-local-label">{props.t("agentManager.local")}</span>
          <Show when={props.repoBranch()}>
            <span class="am-local-branch">{props.repoBranch()}</span>
          </Show>
        </div>
        <div class="am-wt-actions-cell">
          <Show when={props.localStats() === undefined}>
            <StatsSkeleton />
          </Show>
          <Show
            when={
              props.localStats() &&
              (props.localStats()!.files > 0 ||
                props.localStats()!.additions > 0 ||
                props.localStats()!.deletions > 0 ||
                props.localStats()!.ahead > 0 ||
                props.localStats()!.behind > 0)
            }
          >
            <div class="am-worktree-stats">
              <Show
                when={props.localStats()!.additions > 0 || props.localStats()!.deletions > 0}
                fallback={
                  <Show when={props.localStats()!.files > 0}>
                    <span class="am-stat-files">{props.localStats()!.files}f</span>
                  </Show>
                }
              >
                <div class="am-worktree-stats-row">
                  <Show when={props.localStats()!.additions > 0}>
                    <span class="am-stat-additions">+{props.localStats()!.additions}</span>
                  </Show>
                  <Show when={props.localStats()!.deletions > 0}>
                    <span class="am-stat-deletions">
                      {"−"}
                      {props.localStats()!.deletions}
                    </span>
                  </Show>
                </div>
              </Show>
              <Show when={props.localStats()!.ahead > 0 || props.localStats()!.behind > 0}>
                <div class="am-worktree-stats-row">
                  <Show when={props.localStats()!.ahead > 0}>
                    <span class="am-worktree-commits">
                      {"↑"}
                      {props.localStats()!.ahead}
                    </span>
                  </Show>
                  <Show when={props.localStats()!.behind > 0}>
                    <span class="am-worktree-behind">
                      {"↓"}
                      {props.localStats()!.behind}
                    </span>
                  </Show>
                </div>
              </Show>
            </div>
          </Show>
          <div class="am-wt-hover-actions">
            <span class="am-shortcut-badge">{isMac ? "⌘" : "Ctrl+"}1</span>
          </div>
        </div>
      </button>

      {/* WORKTREES section */}
      <div class="am-section am-section-grow">
        <SidebarSectionHeader
          class="am-section-header"
          label={<span class="am-section-label">{props.t("agentManager.section.worktrees")}</span>}
          actions={
            <WorktreeSectionActions
              items={props.search.items}
              current={props.search.current}
              bindings={props.bindings()}
              branch={props.defaultBranch()}
              git={props.isGitRepo()}
              loaded={props.loaded()}
              t={props.t}
              onRef={(value) => props.onSearchRef(value)}
              onSelect={props.onSearchSelect}
              onCreate={props.onCreateWorktree}
              onNew={props.onNewWorktree}
              onSection={props.onNewSection}
              onShortcuts={props.onShortcuts}
              onHistory={props.onHistory}
              onSettings={() =>
                vscode.postMessage({ type: "openSettingsPanel", tab: "agentManager", projectId: props.projectId })
              }
            />
          }
        />
        <div class="am-worktree-list">
          <OrphanNotice orphans={props.orphanDirectories?.() ?? []} onResolve={openOrphanDialog} />
          <Show when={props.worktreesLoaded() && props.sessionsLoaded()} fallback={<WorktreeSkeleton />}>
            <WorktreeList {...props} />
          </Show>
        </div>
      </div>
    </>
  )
}
