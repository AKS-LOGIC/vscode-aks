/** @jsxImportSource solid-js */
import { Button } from "@aks-copilot/ui/button"
import { Dialog } from "@aks-copilot/ui/dialog"
import { Icon } from "@aks-copilot/ui/icon"
import { LOCAL, canOpenRootSession, nextSelectionAfterDelete } from "../navigate"
import { NewWorktreeDialog } from "../NewWorktreeDialog"
import { ShortcutsDialog } from "../ShortcutsDialog"
import { buildShortcutCategories } from "../shortcuts"
import { buildSidebarOrder } from "../section-helpers"
import { createIntro } from "../intro/AgentManagerIntro"
import { historyRowActions as historyRowActionsFactory } from "../history-actions"
import type { Ctx } from "./context"

export function setupWorktreeActions ($ctx: Ctx) {
  const handleShowKeyboardShortcuts = () => {
    const categories = buildShortcutCategories($ctx.kb(), $ctx.t)
    $ctx.dialog.show(() => <ShortcutsDialog title={$ctx.t("agentManager.shortcuts.title")} categories={categories} />)
  }
  $ctx.handleShowKeyboardShortcuts = handleShowKeyboardShortcuts

  const loaded = () => $ctx.worktreesLoaded() && $ctx.sessionsLoaded()
  $ctx.loaded = loaded

  const handleCreateWorktree = () => {
    if (!loaded()) return
    $ctx.expandSidebar()
    $ctx.vscode.postMessage({ type: "agentManager.createWorktree" })
  }
  $ctx.handleCreateWorktree = handleCreateWorktree
  const createWorktree = $ctx.metrics.click("new_worktree", "worktrees", handleCreateWorktree)
  $ctx.createWorktree = createWorktree

  const showNewWorktreeDialog = () => {
    if (!loaded()) return
    $ctx.expandSidebar()
    $ctx.dialog.show(() => (
      <NewWorktreeDialog
        mode={$ctx.mode}
        onClose={() => $ctx.dialog.close()}
        projectId={$ctx.multiProject() ? $ctx.activeProjectId() : undefined}
        projects={$ctx.multiProject() ? $ctx.projectList : undefined}
        activeProjectId={$ctx.activeProjectId()}
        defaultBase={$ctx.defaultBase}
        onCreate={$ctx.creation.schedule}
        worktrees={$ctx.dialogRefs}
      />
    ))
  }
  $ctx.showNewWorktreeDialog = showNewWorktreeDialog

  const selectAfterDelete = (id: string) => {
    if ($ctx.selection() !== id) return
    const ids = new Set($ctx.managedSessions().map((item) => item.worktreeId))
    const order = buildSidebarOrder($ctx.topLevelItems(), $ctx.sortedWorktrees(), $ctx.sections(), $ctx.worktreesInSection, id)
      .filter((item) => item.type === "wt")
      .map((item) => item.id)
    const next = nextSelectionAfterDelete(
      id,
      order,
      (id) => ids.has(id) && !$ctx.busyWorktrees().has(id) && !$ctx.staleWorktreeIds().has(id),
    )
    if (next === LOCAL) return $ctx.selectLocal()
    $ctx.selectWorktree(next)
  }

  const confirmDeleteWorktree = (worktreeId: string) => {
    const wt = $ctx.worktrees().find((w) => w.id === worktreeId)
    const run = $ctx.runStatuses()[worktreeId]?.state
    if (!wt || $ctx.busyWorktrees().has(worktreeId) || $ctx.activity.blocked(worktreeId) || (run && run !== "idle")) return
    // Second press/click: execute the delete
    if ($ctx.pendingDelete() === worktreeId) {
      $ctx.cancelPendingDelete()
      $ctx.forgetContextFocus($ctx.nsKey(worktreeId))
      $ctx.setBusyWorktrees((prev) => new Map([...prev, [wt.id, { reason: "deleting" as const }]]))
      $ctx.vscode.postMessage({ type: "agentManager.deleteWorktree", worktreeId: wt.id })
      selectAfterDelete(wt.id)
      return
    }

    // First press/click: enter pending-delete state
    clearTimeout($ctx.pendingDeleteTimer)
    $ctx.setPendingDelete(worktreeId)
    $ctx.pendingDeleteTimer = setTimeout(() => $ctx.setPendingDelete(null), 2500)
  }
  $ctx.confirmDeleteWorktree = confirmDeleteWorktree

  const confirmRemoveStaleWorktree = (worktreeId: string) => {
    const wt = $ctx.worktrees().find((w) => w.id === worktreeId)
    if (!wt) return

    const remove = () => {
      $ctx.vscode.postMessage({ type: "agentManager.removeStaleWorktree", worktreeId: wt.id })
      selectAfterDelete(wt.id)
      $ctx.dialog.close()
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        remove()
      }
    }

    $ctx.dialog.show(() => (
      <Dialog title={$ctx.t("agentManager.dialog.removeStaleWorktree.title")} fit>
        <div class="am-confirm" onKeyDown={onKeyDown}>
          <div class="am-confirm-message">
            <Icon name="warning" size="small" />
            <span>
              {$ctx.t("agentManager.dialog.removeStaleWorktree.messagePre")}
              <code class="am-confirm-branch">{wt.branch}</code>
              {$ctx.t("agentManager.dialog.removeStaleWorktree.messagePost")}
            </span>
          </div>
          <div class="am-confirm-actions">
            <Button variant="ghost" size="large" onClick={() => $ctx.dialog.close()}>
              {$ctx.t("agentManager.dialog.removeStaleWorktree.cancel")}
            </Button>
            <Button variant="primary" size="large" class="am-confirm-delete" onClick={remove} autofocus>
              {$ctx.t("agentManager.dialog.removeStaleWorktree.confirm")}
            </Button>
          </div>
        </div>
      </Dialog>
    ))
  }
  $ctx.confirmRemoveStaleWorktree = confirmRemoveStaleWorktree

  const handleDeleteWorktree = (worktreeId: string, e: MouseEvent) => {
    e.stopPropagation()
    confirmDeleteWorktree(worktreeId)
  }
  $ctx.handleDeleteWorktree = handleDeleteWorktree

  const promoteSession = (sessionId: string) => {
    if (!loaded()) return
    $ctx.metrics.track("promote_session", "unassigned_session")
    $ctx.vscode.postMessage({ type: "agentManager.promoteSession", sessionId })
  }

  const openLocally = (sid: string) => {
    if (!canOpenRootSession(sid, $ctx.session.sessions())) return
    $ctx.saveTabMemory()
    $ctx.expandSidebar()
    const pending = $ctx.activePendingId()
    $ctx.placeLocal(sid, pending, pending ?? $ctx.session.currentSessionID())
    $ctx.setSelection(LOCAL)
    $ctx.setReviewActive(false)
    $ctx.session.selectSession(sid)
    $ctx.requestChatFocus()
    $ctx.vscode.postMessage({ type: "agentManager.openLocally", sessionId: sid })
  }
  $ctx.openLocally = openLocally

  /** History row menu: start a session in a new worktree or back in the project's local tabs. */
  const historyRowActions = historyRowActionsFactory({
    t: $ctx.t,
    onPromote: (sessionId) => {
      $ctx.metrics.track("promote_session", "history_row")
      $ctx.closeHistory()
      $ctx.vscode.postMessage({ type: "agentManager.promoteSession", sessionId })
    },
    onLocal: (sessionId) => {
      const pid = $ctx.historyProject()
      if (pid) $ctx.vscode.postMessage({ type: "agentManager.openSessionLocally", projectId: pid, sessionId } as never)
      else openLocally(sessionId)
      $ctx.closeHistory()
    },
  })
  $ctx.historyRowActions = historyRowActions

  const handleAddSession = () => {
    const sel = $ctx.selection()
    // Setup is still provisioning this worktree; the Setup tab shows progress.
    if ($ctx.settingUpSelection()) return
    $ctx.expandSidebar()
    if (sel === LOCAL) return $ctx.addPendingTab()
    if (sel) {
      // Deactivate any focused terminal so the new session is visible.
      $ctx.terms.setActiveId(undefined)
      $ctx.vscode.postMessage({ type: "agentManager.addSessionToWorktree", worktreeId: sel })
    }
  }
  $ctx.handleAddSession = handleAddSession
  const selectChatSession = (id: string) => {
    if ($ctx.addSessionToCurrentWorktree(id)) return
    if ($ctx.localSessionIDs().includes(id)) {
      $ctx.session.selectSession(id)
      if ($ctx.selection() === null) $ctx.setSelection(LOCAL)
      $ctx.requestChatFocus()
      return
    }
    if (!$ctx.worktreeSessionIds().has(id)) return openLocally(id)
    const worktree = $ctx.managedSessions().find((s) => s.id === id)?.worktreeId
    if (!worktree) return openLocally(id)
    $ctx.selectWorktree(worktree)
    $ctx.session.selectSession(id)
    $ctx.setReviewActive(false)
    $ctx.requestChatFocus()
  }

  const intro = createIntro({
    base: $ctx.repoDefaultBranch,
    git: $ctx.isGitRepo,
    onCreateWorktree: showNewWorktreeDialog,
    onSelectSession: selectChatSession,
    onShowHistory: () => $ctx.openHistory(),
    reveal: () => {
      const id = $ctx.session.currentSessionID() ?? $ctx.activePendingId()
      if (!id || $ctx.session.messages().length || $ctx.session.loading() || $ctx.readOnly() || $ctx.settingUpSelection()) {
        $ctx.selectLocal()
        $ctx.addPendingTab()
      }
      $ctx.closeHistory()
      $ctx.terms.setActiveId(undefined)
      $ctx.setReviewActive(false)
    },
    focus: $ctx.requestChatFocus,
  })
  $ctx.intro = intro
  const handleForkSession = (sessionId: string, messageId?: string) => {
    const sel = $ctx.selection()
    const msg = { type: "agentManager.forkSession" as const, sessionId, ...(messageId ? { messageId } : {}) }
    if (!sel || sel === LOCAL) return $ctx.vscode.postMessage(msg)
    $ctx.vscode.postMessage({ ...msg, worktreeId: sel })
  }
  $ctx.handleForkSession = handleForkSession
}
