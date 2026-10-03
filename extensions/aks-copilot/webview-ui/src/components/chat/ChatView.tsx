/** @jsxImportSource solid-js */

/**
 * ChatView component
 * Main chat container that combines all chat components
 */

import { type Component, type JSX, Show, createEffect, createMemo, createSignal, onCleanup, onMount } from "solid-js"
import { AgentAvatarPalette } from "@aks-copilot/ui/agent-avatar"
import { showToast } from "@aks-copilot/ui/toast"
import { SessionActions, sessionActionsAvailable } from "./chat-view/session-actions"
import { TaskHeader } from "./TaskHeader"
import { MessageList } from "./MessageList"
import { PromptInput } from "./PromptInput"
import { PermissionDock } from "./PermissionDock"
import { SessionDock } from "./SessionDock"
import { StartupErrorBanner } from "./StartupErrorBanner"
import { SessionTabStrip } from "./SessionTabStrip"
import { useSession } from "../../context/session"
import { useLocalTabs } from "../../context/local-tabs"
import { useVSCode } from "../../context/vscode"
import { useLanguage } from "../../context/language"
import { useWorktreeMode } from "../../context/worktree-mode"
import { useServer } from "../../context/server"
import { TranscriptSearchProvider } from "../../context/transcript-search"
import { isPromptBlocked, isSuggesting, isQuestioning } from "./prompt-input-utils"
import { taskChildren } from "./background-agents"
import { showTabStrip } from "../../utils/local-tabs"
import type { WorktreeReference } from "../../hooks/file-mention-utils"

interface ChatViewProps {
  projectId?: string
  onSelectSession?: (id: string) => void
  isSessionOpen?: (id: string) => boolean
  onShowHistory?: () => void
  onForkMessage?: (sessionId: string, messageId: string) => void
  onForkSession?: (sessionId: string) => void
  readonly?: boolean
  /** Whether this chat owns actionable prompt controls. Defaults to true. */
  interactivePrompts?: boolean
  /** When true, show the "Continue in Worktree" button. Defaults to true in the sidebar. */
  continueInWorktree?: boolean
  worktree?: boolean
  onUpdateBase?: () => void
  promptBoxId?: string
  terminalContext?: () => string | undefined
  worktrees?: () => WorktreeReference[]
  deferFocusToQuestion?: () => boolean
  pendingSessionID?: string
  focusOnDraftChange?: () => boolean
  onFocusChange?: (focused: boolean) => void
  emptyState?: () => JSX.Element
  introduction?: boolean
  resolveEmbeddedTerminal?: (context?: string) => Promise<string | undefined>
}

export const ChatView: Component<ChatViewProps> = (props) => {
  const session = useSession()
  const vscode = useVSCode()
  const language = useLanguage()
  const worktreeMode = useWorktreeMode()
  const server = useServer()
  const tabs = useLocalTabs()
  // Show "Show Changes" only in the standalone sidebar, not inside Agent Manager
  const isSidebar = () => worktreeMode === undefined
  const pendingSessionID = () => props.pendingSessionID ?? tabs?.pending()
  // Show "Continue in Worktree": only when explicitly enabled via prop
  const canContinueInWorktree = () => props.continueInWorktree === true
  const ownsPrompts = () => props.interactivePrompts !== false

  const id = () => session.currentSessionID()
  const goal = () => session.currentSession()?.goal
  // Counts the in-flight first message too, so the dock reserves the same row on
  // the very first send instead of growing once the message lands.
  const hasMessages = () => session.messages().length > 0 || session.submitting()

  const [editable, setEditable] = createSignal(false)
  const [editing, setEditing] = createSignal<{ sessionID: string; messageID: string }>()
  const edit = (sessionID: string, messageID: string) => {
    if (props.readonly || !editable() || editing()) return
    setEditing({ sessionID, messageID })
  }
  const [transferring, setTransferring] = createSignal(false)
  const [transferDetail, setTransferDetail] = createSignal("")
  const [repoBranch, setRepoBranch] = createSignal<string>()
  let scroll: (() => void) | undefined
  const setScroll = (handler: (() => void) | undefined) => {
    scroll = handler
  }
  const scrollToBottom = () => scroll?.()

  // Permissions and questions scoped to this session's family (self + subagents).
  // Each ChatView only sees its own session tree — no cross-session leakage.
  // Memoized so the BFS walk in sessionFamily() runs once per reactive update,
  // not once per accessor call (questionRequest, permissionRequest, blocked all read these).
  const familyPermissions = createMemo(() => session.scopedPermissions(id()))
  const familyQuestions = createMemo(() => session.scopedQuestions(id()))
  const familySuggestions = createMemo(() => session.scopedSuggestions(id()))
  // Non-tool questions (standalone, not from the question tool) render inline in
  // the message list since they don't have an associated tool part in the conversation.
  // Tool-linked questions render inline at their tool part position via AssistantMessage.
  const standaloneQuestions = createMemo(() => familyQuestions().filter((q) => !q.tool))
  const standaloneSuggestions = createMemo(() => familySuggestions().filter((s) => !s.tool))
  const permissionRequest = () => familyPermissions().at(0)
  // Questions and suggestions do not block input; permissions do.
  // Pending questions and suggestions are auto-dismissed in sendMessage/sendCommand.
  const blocked = () => isPromptBlocked(familyPermissions().length)
  // Session is busy only because a suggestion tool call is pending — prompt should behave as idle
  const suggesting = () => isSuggesting(blocked(), familySuggestions().length)
  // Session is busy only because a question tool call is pending — prompt should behave as idle
  const questioning = () => isQuestioning(blocked(), familyQuestions().length)
  const dock = () =>
    ownsPrompts() &&
    (!props.readonly || !!goal() || !!permissionRequest() || session.submitting() || session.status() !== "idle")
  // The session dock stays empty while another surface owns the interaction:
  // a permission card, a pending question or suggestion, or agent requirements.
  // A spinner there would claim the agent is working while it waits on the user.
  const dockBlocked = () => blocked() || familyQuestions().length > 0 || familySuggestions().length > 0

  onMount(() => {
    if (props.readonly || !ownsPrompts()) return
    const handler = (e: KeyboardEvent) => {
      if (
        e.key !== "Escape" ||
        (!session.submitting() && session.status() === "idle" && !goal()?.active) ||
        e.defaultPrevented
      )
        return
      e.preventDefault()
      session.abort()
    }
    document.addEventListener("keydown", handler)
    onCleanup(() => document.removeEventListener("keydown", handler))
  })

  // Listen for "Continue in Worktree" progress messages
  {
    const labels: Record<string, string> = {
      capturing: language.t("sidebar.session.progress.capturing"),
      creating: language.t("sidebar.session.progress.creating"),
      setup: language.t("sidebar.session.progress.setup"),
      transferring: language.t("sidebar.session.progress.transferring"),
      forking: language.t("sidebar.session.progress.forking"),
    }
    const cleanup = vscode.onMessage((msg) => {
      if (msg.type === "agentManager.repoInfo") {
        setRepoBranch(msg.branch)
        return
      }
      if (msg.type !== "continueInWorktreeProgress") return
      const m = msg as { status: string; error?: string }
      if (m.status === "done") {
        setTransferring(false)
        setTransferDetail("")
        return
      }
      if (m.status === "error") {
        setTransferring(false)
        setTransferDetail("")
        showToast({ title: m.error ?? language.t("sidebar.session.progress.failed") })
        return
      }
      setTransferDetail(labels[m.status] ?? language.t("session.status.working"))
    })
    onCleanup(cleanup)
  }

  const decide = (
    permissionID: string,
    response: "once" | "always" | "reject",
    approvedAlways: string[],
    deniedAlways: string[],
    feedback?: string,
  ) => {
    const perm = permissionRequest()
    if (!perm || perm.id !== permissionID || session.respondingPermissions().has(permissionID)) return
    session.respondToPermission(permissionID, response, approvedAlways, deniedAlways, feedback)
  }

  const startSession = () => window.dispatchEvent(new CustomEvent("newTaskRequest"))

  const fork = () => {
    const sid = id()
    if (!sid) return
    props.onForkSession?.(sid)
  }

  const startWorktree = () => vscode.postMessage({ type: "agentManager.createWorktree" })

  const startWorktreeFromBranch = () =>
    vscode.postMessage({ type: "agentManager.createWorktree", baseBranch: repoBranch()! })

  const openAgentManager = () => vscode.postMessage({ type: "openAgentManager" })

  const openChanges = () => vscode.postMessage({ type: "openChanges" })

  const moveToWorktree = () => {
    if (transferring()) return
    const sid = id()
    if (!sid) return
    setTransferring(true)
    setTransferDetail(language.t("sidebar.session.progress.capturing"))
    vscode.postMessage({ type: "continueInWorktree", sessionId: sid })
  }

  const showAdvancedWorktree = () => vscode.postMessage({ type: "openAdvancedWorktree" })

  createEffect(() => {
    if (!isSidebar() || !server.gitInstalled()) return
    vscode.postMessage({ type: "agentManager.requestRepoInfo" })
  })

  const actionsAvailable = () =>
    sessionActionsAvailable({
      hasChat: hasMessages(),
      isSidebar: isSidebar(),
      gitInstalled: server.gitInstalled(),
      continueInWorktree: canContinueInWorktree(),
      forkEnabled: !!props.onForkSession,
    })

  // Sibling-aware avatar colors for every subagent spawned by this session.
  const siblings = createMemo(() => (id() ? taskChildren(session.getSessionToolParts(id()!)) : []))

  return (
    <AgentAvatarPalette ids={siblings()}>
      <TranscriptSearchProvider>
        <div class="chat-view">
          <Show when={isSidebar() && !props.readonly && tabs && showTabStrip(tabs.ids())}>
            <SessionTabStrip />
          </Show>
          <TaskHeader readonly={props.readonly} projectId={props.projectId} />
          <div class="chat-messages-wrapper">
            <div class="chat-messages">
              <MessageList
                onSelectSession={props.onSelectSession}
                isSessionOpen={props.isSessionOpen}
                onShowHistory={props.onShowHistory}
                onForkMessage={props.onForkMessage}
                onEditMessage={edit}
                onScrollToBottomReady={setScroll}
                queuedDisabled={editing()?.sessionID === id() && !!editing()}
                editDisabled={!editable() || !!editing()}
                questions={standaloneQuestions}
                suggestions={standaloneSuggestions}
                readonly={props.readonly}
                interactivePrompts={ownsPrompts()}
                emptyState={props.emptyState}
                introduction={props.introduction}
                announce={isSidebar()}
                sessionID={pendingSessionID}
              />
            </div>
          </div>

          <Show when={dock()}>
            <div class="chat-input">
              <Show when={server.connectionState() === "error" && server.errorMessage()}>
                <StartupErrorBanner errorMessage={server.errorMessage()!} errorDetails={server.errorDetails()!} />
              </Show>
              <Show when={permissionRequest()} keyed>
                {(perm) => (
                  <PermissionDock
                    request={perm}
                    responding={session.respondingPermissions().has(perm.id)}
                    onDecide={decide}
                  />
                )}
              </Show>
              <SessionDock
                blocked={dockBlocked()}
                hasActions={() => !props.readonly && (actionsAvailable() || !!goal())}
                actions={(control) => (
                  <SessionActions
                    hasChat={hasMessages()}
                    control={control}
                    goalActive={() => !!goal()}
                    isSidebar={isSidebar}
                    gitInstalled={server.gitInstalled}
                    continueInWorktree={canContinueInWorktree()}
                    forkEnabled={!!props.onForkSession}
                    transferring={transferring}
                    transferDetail={transferDetail}
                    repoBranch={repoBranch}
                    worktreeStats={session.worktreeStats}
                    onStartSession={startSession}
                    onFork={fork}
                    onStartWorktree={startWorktree}
                    onStartWorktreeFromBranch={startWorktreeFromBranch}
                    onShowAdvancedWorktree={showAdvancedWorktree}
                    onOpenChanges={openChanges}
                    onMoveToWorktree={moveToWorktree}
                  />
                )}
                onScrollToBottom={scrollToBottom}
                readonly={props.readonly}
              />
              <Show when={ownsPrompts() && !props.readonly}>
                <PromptInput
                  blocked={blocked}
                  edit={editing()}
                  onEditComplete={() => setEditing(undefined)}
                  onEditReady={setEditable}
                  suggesting={suggesting}
                  questioning={questioning}
                  worktree={props.worktree}
                  onUpdateBase={props.onUpdateBase}
                  boxId={props.promptBoxId}
                  terminalContext={props.terminalContext}
                  worktrees={props.worktrees}
                  deferFocusToQuestion={props.deferFocusToQuestion}
                  pendingSessionID={pendingSessionID()}
                  focusOnDraftChange={props.focusOnDraftChange}
                  onFocusChange={props.onFocusChange}
                  resolveEmbeddedTerminal={props.resolveEmbeddedTerminal}
                />
              </Show>
            </div>
          </Show>
        </div>
      </TranscriptSearchProvider>
    </AgentAvatarPalette>
  )
}
