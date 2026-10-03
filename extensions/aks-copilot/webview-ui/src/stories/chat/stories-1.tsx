/** @jsxImportSource solid-js */
/**
 * Stories for high-priority chat components:
 * ChatView, MessageList, QuestionDock, TaskHeader
 *
 * These render with mocked session/server/provider contexts — the components
 * will show their "idle / empty" states since no real extension host is connected.
 */

import type { Meta, StoryObj } from "storybook-solidjs-vite"
import type { AssistantMessage } from "@aks-copilot/sdk/v2"
import { batch, createEffect, createSignal, onCleanup, onMount } from "solid-js"
import { StoryProviders, defaultMockData, mockSessionValue } from "../StoryProviders"
import { ChatView } from "../../components/chat/ChatView"
import { ErrorDisplay } from "../../components/chat/ErrorDisplay"
import { TaskHeader } from "../../components/chat/TaskHeader"
import { TaskUsage } from "../../components/chat/TaskUsage"
import { QuestionDock } from "../../components/chat/QuestionDock"
import { SuggestBar } from "../../components/chat/SuggestBar"
import { MessageList } from "../../components/chat/MessageList"
import { PromptRail } from "../../components/chat/PromptRail"
import { promptItems, railEntries } from "../../components/chat/prompt-rail"
import { messageTurns } from "../../context/session-queue"
import { transcriptRows } from "../../context/transcript-rows"
import { VscodeUserMessage } from "../../components/chat/VscodeUserMessage"
import { SidebarTopBar } from "../../components/chat/SidebarTopBar"
import { TurnOutcome } from "../../components/shared/TurnOutcome"
import { SessionContext } from "../../context/session"
import type { SessionContextValue } from "../../context/session-types"
import { ProviderContext } from "../../context/provider"
import { ServerContext } from "../../context/server"
import { getVSCodeAPI } from "../../context/vscode"
import { WorktreeModeProvider } from "../../context/worktree-mode"
import type {
  Message,
  BrowserReference,
  Part,
  QuestionRequest,
  ReviewComment,
  ReviewCommentEntry,
  SessionBoard,
  SessionModelUsage,
  SuggestionRequest,
  TodoItem,
  ToolPart,
} from "../../types/messages"
import { formatReviewCommentsMarkdown } from "../../utils/review-comment-markdown"
import { feedbackMetadata, formatBrowserFeedback } from "../../../../src/shared/browser-feedback"
import { PUSH_INSTRUCTION } from "../../../../src/shared/review-comments"
import { injectedMetadata } from "../../../../src/shared/injected-prompt"
import { SESSION_ID, reviewMessage } from "./helpers-1"
import { mockServer } from "./helpers-4"
type Story = StoryObj


// ---------------------------------------------------------------------------
// ChatView stories
// ---------------------------------------------------------------------------

export const ChatViewIdle: Story = {
  name: "ChatView — idle (empty)",
  render: () => (
    <StoryProviders sessionID={SESSION_ID} status="idle">
      <div style={{ width: "100%", height: "600px", display: "flex", "flex-direction": "column" }}>
        <ChatView />
      </div>
    </StoryProviders>
  ),
}

/** ChatView with messages — shows the full-width "New task" button above the prompt */
export const ChatViewWithMessages: Story = {
  name: "ChatView — with messages (shows New Task button)",
  render: () => {
    const session = {
      ...mockSessionValue({ id: SESSION_ID, status: "idle" }),
      messages: () => [{ id: "msg-001" }] as any[],
      costBreakdown: () => [{ label: "Parent session", cost: 0.0012 }],
      contextUsage: () => ({ tokens: 512, percentage: 6 }),
    }
    return (
      <StoryProviders sessionID={SESSION_ID} status="idle" noPadding>
        <SessionContext.Provider value={session as any}>
          <div style={{ width: "100%", height: "200px", display: "flex", "flex-direction": "column" }}>
            <ChatView />
          </div>
        </SessionContext.Provider>
      </StoryProviders>
    )
  },
}

export const ChatViewAgentManagerCompleted: Story = {
  name: "ChatView — completed Agent Manager session actions",
  render: () => {
    const session = {
      ...mockSessionValue({ id: SESSION_ID, status: "idle", closeReason: "completed" }),
      messages: () => [{ id: "msg-001" }] as any[],
      worktreeStats: () => ({ files: 2, additions: 12, deletions: 4 }),
    }
    return (
      <StoryProviders sessionID={SESSION_ID} status="idle" noPadding>
        <ServerContext.Provider value={mockServer as any}>
          <SessionContext.Provider value={session as any}>
            <WorktreeModeProvider>
              <div style={{ height: "200px", display: "flex", "flex-direction": "column" }}>
                <ChatView onForkSession={() => undefined} continueInWorktree />
              </div>
            </WorktreeModeProvider>
          </SessionContext.Provider>
        </ServerContext.Provider>
      </StoryProviders>
    )
  },
}

/**
 * The session dock swaps the working indicator for the session actions when a
 * turn finishes. Toggling `busy` here drives that swap inside one mounted view
 * so a test can assert the transcript viewport keeps its exact height.
 */
export const ChatViewSessionDockStability: Story = {
  name: "ChatView — session dock keeps its height",
  render: () => {
    const [busy, setBusy] = createSignal(false)
    const [goal, setGoal] = createSignal(false)
    // Statuses of deliberately different widths: the label swap is what used to
    // shove the centered spinner sideways.
    const labels = ["Thinking…", "Searching the codebase", "Making edits"]
    const [step, setStep] = createSignal(0)
    const status = () => (busy() ? "busy" : "idle")
    const base = mockSessionValue({ id: SESSION_ID, status: "idle", closeReason: "completed" })
    const session = {
      ...base,
      currentSession: () => ({
        ...base.currentSession(),
        goal: goal() ? { text: "Keep the session controls available", active: busy() } : undefined,
      }),
      status,
      statusInfo: () => ({ type: status() }),
      statusText: () => (busy() ? labels[step() % labels.length] : undefined),
      busyTiming: () => (busy() ? { active: 2000, since: Date.now() } : undefined),
      submitting: () => busy(),
      isSubmitting: () => busy(),
      messages: () => [{ id: "msg-001" }] as any[],
      worktreeStats: () => ({ files: 2, additions: 164, deletions: 111 }),
    }
    return (
      <StoryProviders sessionID={SESSION_ID} status="idle" noPadding>
        <ServerContext.Provider value={mockServer as any}>
          <SessionContext.Provider value={session as any}>
            <WorktreeModeProvider>
              <div style={{ height: "400px", display: "flex", "flex-direction": "column" }}>
                <button data-testid="toggle-busy" onClick={() => setBusy(!busy())}>
                  toggle busy
                </button>
                <button data-testid="next-status" onClick={() => setStep(step() + 1)}>
                  next status
                </button>
                <button data-testid="toggle-goal" onClick={() => setGoal(!goal())}>
                  toggle goal
                </button>
                <ChatView onForkSession={() => undefined} continueInWorktree />
              </div>
            </WorktreeModeProvider>
          </SessionContext.Provider>
        </ServerContext.Provider>
      </StoryProviders>
    )
  },
}

export const UserMessageReviewComments: Story = {
  name: "User message — interactive review comments",
  render: () => {
    const comments: ReviewComment[] = [
      {
        id: "review-1",
        file: "src/components/chat/aks_copilot_backend_chat_manager.kt",
        side: "additions",
        line: 114,
        comment: "Keep this state synchronized when the active session changes.",
        selectedText: "private val activeSession = MutableStateFlow<String?>(null)",
      },
      {
        id: "review-2",
        file: "resources/messages/aks_copilot_bundle_bs.properties",
        side: "deletions",
        line: 235,
        comment:
          "Translate the modified setting description. The Bosnian bundle still ships the English sentence, so the settings panel shows mixed languages for anyone running a localized IDE.",
        selectedText: "settings.models.smallModel.description=The lightweight model used for quick tasks.",
      },
    ]

    return (
      <StoryProviders sessionID={SESSION_ID} status="idle">
        <div style={{ "max-height": "400px", padding: "12px" }}>{reviewMessage(comments)}</div>
      </StoryProviders>
    )
  },
}

export const UserMessageMixedReviewComments: Story = {
  name: "User message - local and PR comments",
  render: () => (
    <StoryProviders sessionID={SESSION_ID} status="idle">
      <div style={{ "max-height": "620px", padding: "12px" }}>
        {reviewMessage([
          {
            id: "local-note",
            file: "src/review.ts",
            side: "additions",
            line: 12,
            comment: "Keep the local draft when the active session changes.",
            selectedText: "const draft = drafts.get(session)",
          },
          {
            id: "pr-kilo",
            origin: "pr",
            author: "aks-copilot-bot",
            file: "src/review.ts",
            line: 12,
            side: "additions",
            body: "This request needs a guard against stale session state.",
            replies: [{ author: "octocat", body: "Keep the draft scoped to the original session." }],
          },
          {
            id: "pr-reviewer",
            origin: "pr",
            author: "octocat",
            file: "src/comments.ts",
            line: 28,
            side: "deletions",
            body: "Check the existing callers before removing this branch.",
          },
        ])}
      </div>
    </StoryProviders>
  ),
}

/**
 * Many local review comments at once. Locks in the collapsed preview + "show
 * more" behavior so a large paste cannot take over the transcript.
 */
export const UserMessageManyReviewComments: Story = {
  name: "User message — many review comments",
  render: () => {
    const local: ReviewCommentEntry[] = Array.from({ length: 8 }, (_, index) => ({
      id: `local-${index}`,
      file: `src/agent-manager/handlers/worktree-${index}.ts`,
      side: index % 2 === 0 ? "additions" : "deletions",
      line: 40 + index * 17,
      comment: `Guard the ${index % 2 === 0 ? "apply" : "discard"} path against a missing worktree before touching git.`,
      selectedText: `const worktree = state.worktrees[${index}]`,
    }))
    return (
      <StoryProviders sessionID={SESSION_ID} status="idle">
        <div style={{ "max-height": "620px", padding: "12px" }}>{reviewMessage(local)}</div>
      </StoryProviders>
    )
  },
}