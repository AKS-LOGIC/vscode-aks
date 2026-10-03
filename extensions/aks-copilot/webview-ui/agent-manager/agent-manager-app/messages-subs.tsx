/** @jsxImportSource solid-js */
import { LOCAL, isKnownRootSession } from "../navigate"
import { applyProjectSelection } from "../project/selection"
import { applyRunStatus } from "../project/run-status"
import { clearFailedDelete, clearMultiVersionBusy, markMultiVersionBusy, updateSetup } from "../project/progress"
import { createNewTaskDrafts } from "../new-task-drafts"
import { createTerminalMessageHandler } from "../terminal"
import { dispatchInitialPrompt, seedInitialVariant } from "../initial-message"
import { forgetTerminalFocus } from "../focus"
import { isCurrent } from "../project/message-ownership"
import { onCleanup, onMount } from "solid-js"
import { promotePendingDraftDiscard } from "../../src/utils/draft-store"
import { reportFailure } from "../failure-toast"
import { routeReview } from "../project/review-routing"
import { showToast } from "@aks-copilot/ui/toast"
import { type AgentManagerKeybindingsMessage, type AgentManagerMultiVersionProgressMessage, type AgentManagerRepoInfoMessage, type AgentManagerSendInitialMessage, type AgentManagerWorktreeSetupMessage, type SessionCreatedMessage } from "../../src/types/messages"
import type { Ctx } from "./context"

export function setupMessagesSubs ($ctx: Ctx) {
  onMount(() => {
    const drafts = createNewTaskDrafts()
    const newTaskHandler = (e: Event) => {
      const sel = $ctx.selection()
      if (!sel || sel === LOCAL) return
      e.stopImmediatePropagation()
      const draft = drafts.create(sel)
      window.dispatchEvent(new CustomEvent("agentManagerCaptureDraft", { detail: { id: draft.id } }))
      $ctx.terms.setActiveId(undefined)
      $ctx.vscode.postMessage({ type: "agentManager.addSessionToWorktree", worktreeId: sel })
    }
    window.addEventListener("newTaskRequest", newTaskHandler, true)

    // Add created sessions as local tabs (both direct from the prompt and
    // backend follow-ups). Dedups HTTP + SSE firing together.
    const createdSessions = new Set<string>()
    const unsubCreate = $ctx.vscode.onMessage((msg) => {
      if (msg.type !== "sessionCreated") return
      const created = msg as SessionCreatedMessage
      if (!isKnownRootSession(created.session)) return
      if (!created.draftID && createdSessions.delete(created.session.id)) return
      if (created.draftID) createdSessions.add(created.session.id)
      if (created.draftID && $ctx.closedDrafts.delete(created.draftID)) return
      if (created.draftID && promotePendingDraftDiscard(created.draftID, created.session.id)) return
      const pending = created.draftID && $ctx.localSessionIDs().includes(created.draftID) ? created.draftID : undefined
      if (!pending && $ctx.localSessionIDs().includes(created.session.id)) return
      if ($ctx.worktreeSessionIds().has(created.session.id)) return
      const active = $ctx.activePendingId()
      const focus = !pending || ($ctx.selection() === LOCAL && pending === active)
      if (!pending) $ctx.saveTabMemory()
      $ctx.placeLocal(created.session.id, pending, active)
      if (!pending) $ctx.setSelection(LOCAL)
      $ctx.vscode.postMessage({
        type: "agentManager.persistSession",
        sessionId: created.session.id,
        draftID: created.draftID,
      })
      if (focus) $ctx.session.selectSession(created.session.id)
    })

    // Mark sessions loaded as soon as the session context receives data (even if empty)
    const unsubSessions = $ctx.vscode.onMessage((msg) => {
      if (msg.type === "sessionsLoaded" && !$ctx.sessionsLoaded()) $ctx.setSessionsLoaded(true)
      if (msg.type === "agentManager.sessionClosed") {
        if (!isCurrent(msg, $ctx.currentProjectId())) return
        $ctx.handleCloseTab(msg.sessionId, false)
      }
    })
    const unsubRun = $ctx.vscode.onMessage((msg) =>
      applyRunStatus(msg, { ensure: (id) => $ctx.registry.ensure(id), active: () => $ctx.registry.active() }),
    )
    const unsubProjects = $ctx.vscode.onMessage($ctx.stateHandlers.projects)

    // Terminal messages have their own subscription to keep main-handler complexity in check.
    const terminalDispatch = createTerminalMessageHandler({
      state: $ctx.terms,
      activate: $ctx.termHandlers.activate,
      saveTabMemory: $ctx.saveTabMemory,
      rememberSession: $ctx.tabs.remember,
      setSelection: $ctx.setSelection,
      showError: (message) =>
        showToast({ variant: "error", title: $ctx.t("agentManager.terminal.errorTitle"), description: message }),
      postMessage: (message) => $ctx.vscode.postMessage(message as never),
      onCreated: (key, id, pid) => $ctx.orders(pid ? () => $ctx.registry.ensure(pid) : $ctx.registry.active).append(key, id),

      onSideClosed: (_contextKey, terminalId) => forgetTerminalFocus($ctx.focusMemory, terminalId),
      onScriptRunning: (contextKey, terminalId) => {
        if ($ctx.terms.sideKey() !== contextKey) return
        // Setup output is informational: reveal without stealing focus, and
        // remember an ambient reveal so the panel can restore itself later.
        if ($ctx.terms.scriptStatus(terminalId)?.kind === "setup") {
          $ctx.ambientSetup.reveal(contextKey, terminalId)
          $ctx.showSideTerminal()
          $ctx.terms.setSideActive(contextKey, terminalId)
          return
        }
        $ctx.showSideTerminal()
        $ctx.terms.setSideActive(contextKey, terminalId)
        $ctx.terms.requestFocus(terminalId)
      },
      onDestinationChanged: (destination) => $ctx.sideCtl.syncDefault(destination),
    })
    const unsubTerminals = $ctx.vscode.onMessage((msg) => {
      if (msg.type === "agentManager.terminal.fontChanged") $ctx.setTerminalFont(msg.font)
      terminalDispatch(msg)
    })

    const unsub = $ctx.vscode.onMessage((msg) => {
      clearFailedDelete(msg, $ctx.registry)
      if (msg.type === "agentManager.repoInfo") {
        const info = msg as AgentManagerRepoInfoMessage
        $ctx.setRepoBranch(info.branch)
        if (info.defaultBranch) $ctx.setRepoDetectedBranch(info.defaultBranch)
      }

      if (msg.type === "agentManager.worktreeSetup") {
        const ev = msg as AgentManagerWorktreeSetupMessage
        $ctx.creation.setup(ev)
        const store = ev.projectId ? $ctx.registry.ensure(ev.projectId) : $ctx.registry.active()
        const previous = $ctx.setup()
        const next = updateSetup(store, previous, ev, $ctx.currentProjectId(), $ctx.selection())
        if (next !== previous) {
          $ctx.setSetup(next)
          if (next.active && next.error)
            globalThis.setTimeout(
              () => $ctx.setSetup((current) => (current === next ? { active: false, message: "" } : current)),
              3000,
            )
        }
        if (!$ctx.isActivePayload(ev.projectId)) return
        if (ev.status === "ready" || ev.status === "error") {
          if (ev.status === "ready" && ev.sessionId) {
            $ctx.session.selectSession(ev.sessionId)
            const ms = $ctx.managedSessions().find((s) => s.id === ev.sessionId)
            if (ms?.worktreeId) $ctx.setSelection(ms.worktreeId)
            $ctx.evictLocal(ev.sessionId)
            $ctx.requestChatFocus(true)
          }
        } else {
          if (ev.worktreeId) $ctx.setSelection(ev.worktreeId)
          $ctx.setReviewActive(false)
        }
      }

      if (msg.type === "agentManager.importResult" && !msg.success) $ctx.creation.abandon(msg.projectId)

      if (msg.type === "agentManager.sessionAdded") {
        const ev = msg as { type: string; sessionId: string; worktreeId: string }
        if (!isCurrent(msg, $ctx.currentProjectId())) return
        $ctx.saveTabMemory()
        $ctx.appendToTabOrder(ev.worktreeId, ev.sessionId)
        $ctx.setSelection(ev.worktreeId)
        $ctx.evictLocal(ev.sessionId)
        drafts.apply(ev.worktreeId, ev.sessionId)
        $ctx.session.selectSession(ev.sessionId)
        $ctx.requestChatFocus(true)
      }

      if (msg.type === "agentManager.sessionForked") {
        const ev = msg as { type: string; sessionId: string; forkedFromId: string; worktreeId?: string }
        if (!isCurrent(msg, $ctx.currentProjectId())) return
        $ctx.tabOrderSync.insertAfter(ev.worktreeId, ev.forkedFromId, ev.sessionId)
        if (!ev.worktreeId) {
          // Local session: insert new tab after the forked-from tab
          $ctx.setLocalSessionIDs((prev) => {
            const idx = prev.indexOf(ev.forkedFromId)
            if (idx >= 0) return [...prev.slice(0, idx + 1), ev.sessionId, ...prev.slice(idx + 1)]
            return [...prev, ev.sessionId]
          })
          $ctx.vscode.postMessage({ type: "agentManager.persistSession", sessionId: ev.sessionId })
        } else {
          $ctx.saveTabMemory()
          $ctx.setSelection(ev.worktreeId)
          $ctx.evictLocal(ev.sessionId)
        }
        $ctx.session.selectSession(ev.sessionId)
        $ctx.requestChatFocus(true)
      }

      if (msg.type === "agentManager.keybindings") {
        const ev = msg as AgentManagerKeybindingsMessage
        $ctx.setKb(ev.bindings)
      }

      if (msg.type === "agentManager.focusContextRequested") $ctx.focusCtl.report()
      if (msg.type === "agentManager.revealSession") {
        if ($ctx.currentProjectId() !== msg.projectId) return
        if (msg.worktreeId) $ctx.focusManagedSession(msg.worktreeId, msg.sessionId, true)
        else $ctx.focusLocalSession(msg.sessionId, true)
        return
      }
      if (msg.type === "agentManager.state" && msg.isGitRepo === false && !$ctx.sessionsLoaded()) $ctx.setSessionsLoaded(true)
      if (msg.type === "agentManager.state") $ctx.preserveSidebarScroll(() => $ctx.stateHandlers.state(msg))
      $ctx.stateHandlers.browser(msg)

      if ((msg as { type: string }).type === "agentManager.multiVersionProgress") {
        const ev = msg as unknown as AgentManagerMultiVersionProgressMessage
        if (ev.status === "done") $ctx.creation.abandon(ev.projectId)
        if (ev.status === "done" && ev.groupId) {
          // Clear busy state for all worktrees in this group
          const store = ev.projectId ? $ctx.registry.ensure(ev.projectId) : $ctx.registry.active()
          clearMultiVersionBusy(store, ev.groupId)
        }
      }

      if (msg.type === "agentManager.worktreeSetup") {
        const ev = msg as AgentManagerWorktreeSetupMessage
        if (ev.status === "ready" && ev.sessionId) {
          const store = ev.projectId ? $ctx.registry.ensure(ev.projectId) : $ctx.registry.active()
          markMultiVersionBusy(store, ev.sessionId)
        }
      }

      if ((msg as { type: string }).type === "agentManager.setSessionModel") {
        const ev = msg as { type: string; sessionId: string; providerID: string; modelID: string }
        $ctx.session.setSessionModel(ev.sessionId, ev.providerID, ev.modelID)
      }

      if ((msg as { type: string }).type === "agentManager.sendInitialMessage") {
        const ev = msg as unknown as AgentManagerSendInitialMessage

        // Set agent first so setSessionModel (and getSessionModel) resolve the
        // correct agent — otherwise the session falls back to defaultAgent().
        if (ev.agent) {
          $ctx.session.setSessionAgent(ev.sessionId, ev.agent)
        }
        if (ev.providerID && ev.modelID) {
          $ctx.session.setSessionModel(ev.sessionId, ev.providerID, ev.modelID)
        }
        seedInitialVariant($ctx.session, ev)

        // Only send a message if there's text — otherwise just clear busy state
        dispatchInitialPrompt($ctx.session, ev)
        // Clear busy state — use worktreeId from the message directly
        // to avoid race condition where managedSessions() hasn't updated yet
        if (ev.worktreeId) {
          const store = ev.projectId ? $ctx.registry.ensure(ev.projectId) : $ctx.registry.active()
          store.setBusy((prev) => {
            const next = new Map(prev)
            next.delete(ev.worktreeId)
            return next
          })
        }
      }

      if (
        routeReview(msg, $ctx.currentProjectId, {
          diff: $ctx.diffs.onWorktreeDiff,
          file: $ctx.diffs.onWorktreeDiffFile,
          loading: $ctx.diffs.onWorktreeDiffLoading,
          notice: $ctx.diffs.onWorktreeDiffNotice,
          branches: $ctx.review.onBranches,
          apply: $ctx.apply.onApplyResult,
          revert: $ctx.revertCtl.onResult,
        }) === "stale"
      )
        return

      applyProjectSelection(msg, {
        active: (projectId) => $ctx.activeProjectId() === projectId,
        applied: (projectId) => $ctx.currentProjectId() === projectId,
        // Managed state is the placement authority; the live listing can briefly
        // keep a stale worktree tag after a session moved back to local.
        managed: (projectId) => $ctx.projectStates()[projectId]?.sessions ?? $ctx.projectLive.sessions()[projectId] ?? [],
        local: () => $ctx.selectLocal(),
        worktree: (projectId, worktreeId) => $ctx.selectWorktree(worktreeId),
        focusLocal: $ctx.focusLocalSession,
        managedSession: $ctx.focusManagedSession,
      })

      if (reportFailure(msg, { toast: showToast, t: $ctx.t, project: $ctx.currentProjectId() }) === "stale") return

      if ($ctx.projectLive.apply(msg)) return
    })

    onCleanup(() => {
      window.removeEventListener("newTaskRequest", newTaskHandler, true)
      drafts.cleanup()
      unsubCreate()
      unsubSessions()
      unsubRun()
      unsubProjects()
      unsubTerminals()
      unsub()
    })
  })

  onMount(() => {
    $ctx.selectLocal()
    // Request worktree/session state from extension — handles race where
    // initializeState() pushState fires before the webview is mounted
    $ctx.vscode.postMessage({ type: "agentManager.requestState" })
    // Same race for the project catalog pushed at panel attach
    $ctx.vscode.postMessage({ type: "agentManager.requestProjects" })
    // Open a pending "New Session" tab if there are no persisted local sessions
    if ($ctx.localSessionIDs().length === 0) {
      $ctx.addPendingTab()
    }
  })
}
