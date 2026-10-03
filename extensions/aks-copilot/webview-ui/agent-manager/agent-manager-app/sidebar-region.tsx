/** @jsxImportSource solid-js */
import { ProjectList } from "../ProjectList"
import { ResizeHandle } from "@aks-copilot/ui/resize-handle"
import { Show, type Component } from "solid-js"
import { SidebarBody } from "../SidebarBody"
import type { Ctx } from "./context"

export const SidebarRegion: Component<{ ctx: Ctx }> = (props) => {
  const $ctx = props.ctx
  return (
    <div
      class="am-sidebar"
      classList={{ "am-sidebar-collapsed": $ctx.sidebarCollapsed(), "am-show-shortcuts": $ctx.held() }}
      style={{ width: $ctx.sidebarCollapsed() ? "0px" : `${$ctx.sidebarWidth()}px` }}
      inert={$ctx.sidebarCollapsed() || undefined}
    >
      <ResizeHandle
        direction="horizontal"
        size={$ctx.sidebarWidth()}
        min={$ctx.MIN_SIDEBAR_WIDTH}
        max={9999}
        onResize={(width) => {
          $ctx.pendingSidebarWidth = Math.min(width, window.innerWidth * $ctx.MAX_SIDEBAR_WIDTH_RATIO)
          if ($ctx.sidebarRaf === undefined) {
            $ctx.sidebarRaf = requestAnimationFrame(() => {
              $ctx.sidebarRaf = undefined
              $ctx.setSidebarWidth($ctx.pendingSidebarWidth!)
            })
          }
        }}
      />
      <Show when={$ctx.multiProject()}>
        <ProjectList
          projects={$ctx.projectList()}
          states={$ctx.projectStates()}
          store={(id) => $ctx.registry.ensure(id)}
          busy={(projectId, id) => $ctx.registry.ensure(projectId).busy().has(id)}
          blocked={(projectId, id) => $ctx.activity.blocked(id, projectId)}
          stats={$ctx.projectLive.stats()}
          local={$ctx.projectLive.local()}
          prs={$ctx.projectLive.prs()}
          sessions={$ctx.projectSessionsLive()}
          selectedProject={$ctx.activeProjectId()}
          selection={$ctx.selection() ?? undefined}
          currentSessionID={$ctx.session.currentSessionID}
          mode={$ctx.mode}
          defaultBase={$ctx.defaultBase}
          onCreate={$ctx.creation.schedule}
          onSelect={$ctx.activateSelection}
          onOpenComments={(projectId, worktreeId) => $ctx.comments.open({ projectId, worktreeId })}
          onOpenPR={(projectId, worktreeId) => $ctx.comments.open({ projectId, worktreeId })}
          bindings={$ctx.kb()}
          t={$ctx.t}
          onSearchRef={(ref) => ($ctx.sidebarSearchMenu = ref)}
          onShortcuts={$ctx.handleShowKeyboardShortcuts}
          onHistory={$ctx.openHistory}
          shortcutMap={$ctx.projectShortcutMap}
          activityFor={$ctx.activity.project}
          sessionActivity={$ctx.session.activityFor}
        />
      </Show>
      <Show when={!$ctx.multiProject()}>
        <SidebarBody
          t={$ctx.t}
          selection={$ctx.selection}
          currentSessionID={$ctx.session.currentSessionID}
          selectLocal={$ctx.selectLocal}
          selectWorktree={$ctx.selectWorktree}
          onOpenComments={(worktreeId) => $ctx.comments.open({ projectId: $ctx.activeProjectId(), worktreeId })}
          onOpenPR={(worktreeId) => $ctx.comments.open({ projectId: $ctx.activeProjectId(), worktreeId })}
          activityFor={(id) => (id === null ? $ctx.activity.local() : $ctx.activity.agent(id))}
          repoBranch={$ctx.repoBranch}
          localStats={$ctx.localStats}
          search={{ items: $ctx.sidebarSearch.items, current: $ctx.sidebarSearch.current }}
          bindings={$ctx.kb}
          defaultBranch={$ctx.repoDefaultBranch}
          isGitRepo={$ctx.isGitRepo}
          loaded={$ctx.loaded}
          worktreesLoaded={$ctx.worktreesLoaded}
          sessionsLoaded={$ctx.sessionsLoaded}
          onSearchRef={(ref) => ($ctx.sidebarSearchMenu = ref)}
          onSearchSelect={$ctx.focusSidebarSearchItem}
          onCreateWorktree={$ctx.createWorktree}
          onNewWorktree={$ctx.showNewWorktreeDialog}
          onNewSection={$ctx.newSection}
          onShortcuts={$ctx.metrics.click("keyboard_shortcuts", "worktrees_header", $ctx.handleShowKeyboardShortcuts)}
          onHistory={() => $ctx.openHistory()}
          projectId={$ctx.activeProjectId()}
          sections={$ctx.sections}
          sortedWorktrees={$ctx.sortedWorktrees}
          sidebarOrder={$ctx.sidebarOrder}
          sidebarWorktreeOrder={$ctx.sidebarWorktreeOrder}
          setSidebarWorktreeOrder={$ctx.setSidebarWorktreeOrder}
          draggingWorktree={$ctx.draggingWorktree}
          setDraggingWorktree={$ctx.setDraggingWorktree}
          moveToSection={$ctx.moveToSection}
          moveSection={$ctx.moveSection}
          renamingSection={$ctx.renamingSection}
          setRenamingSection={$ctx.setRenamingSection}
          managedSessions={$ctx.managedSessions}
          worktreeLabel={$ctx.worktreeLabel}
          worktreeSubtitle={$ctx.worktreeSubtitle}
          pendingDelete={$ctx.pendingDelete}
          busy={(id) => $ctx.busyWorktrees().has(id)}
          blocked={$ctx.activity.blocked}
          isStaleWorktree={(id) => $ctx.staleWorktreeIds().has(id)}
          worktreeHealth={(id) => $ctx.registry.active().worktreeHealth()[id]}
          orphanDirectories={() => $ctx.registry.active().orphanDirectories()}
          onRestoreWorktree={(id) => $ctx.vscode.postMessage({ type: "agentManager.restoreWorktree", worktreeId: id })}
          onRemoveStaleKeepSessions={(id) =>
            $ctx.vscode.postMessage({ type: "agentManager.removeStaleWorktree", worktreeId: id, keepSessions: true })
          }
          shortcutMap={$ctx.shortcutMap}
          worktreeStats={$ctx.worktreeStats}
          prStatuses={$ctx.prStatuses}
          runStatuses={$ctx.runStatuses}
          cancelPendingDelete={$ctx.cancelPendingDelete}
          handleDeleteWorktree={$ctx.handleDeleteWorktree}
          confirmRemoveStaleWorktree={$ctx.confirmRemoveStaleWorktree}
          track={$ctx.metrics.click}
        />
      </Show>
    </div>
  )
}
