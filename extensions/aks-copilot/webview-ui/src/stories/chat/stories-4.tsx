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
import { SESSION_ID } from "./helpers-1"
import { headerAssistantID, headerMessages, headerNow } from "./helpers-3"
import { headerParts, mockTodosAllDone, usageStory, MOCK_NOTIFICATION, mockServer } from "./helpers-4"
import { SwarmScene, swarm } from "./helpers-5"
type Story = StoryObj


export const TaskHeaderBackgroundAgents1280: Story = {
  name: "TaskHeader background agents, wide",
  args: { names: ["Trace overflow recovery", "Trace outbound request size", "Check request limits"] },
  render: (args: { names: string[] }) => {
    const tools: ToolPart[] = args.names.map((description, index) => ({
      id: `task-${index}`,
      sessionID: SESSION_ID,
      messageID: headerAssistantID,
      type: "tool",
      tool: "task",
      state: { status: "completed", input: { description }, output: "Started background agent", title: description },
      metadata: { sessionId: `child-${index}`, background: true },
    }))
    const session = {
      ...mockSessionValue({ id: SESSION_ID }),
      messages: () => headerMessages,
      visibleMessages: () => headerMessages,
      getParts: (id: string) => headerParts[id] ?? [],
      currentSession: () => ({
        id: SESSION_ID,
        title: "Investigate request size limits",
        createdAt: new Date(headerNow).toISOString(),
        updatedAt: new Date(headerNow).toISOString(),
      }),
      getSessionToolParts: () => tools,
      allStatusMap: () => Object.fromEntries(tools.map((_, index) => [`child-${index}`, { type: "busy" as const }])),
    }
    return (
      <StoryProviders sessionID={SESSION_ID} noPadding>
        <SessionContext.Provider value={session as unknown as SessionContextValue}>
          <TaskHeader />
        </SessionContext.Provider>
      </StoryProviders>
    )
  },
}

export const TaskHeaderBackgroundAgents420: Story = {
  ...TaskHeaderBackgroundAgents1280,
  name: "TaskHeader background agents, narrow",
}

export const TaskHeaderBackgroundAgents200: Story = {
  ...TaskHeaderBackgroundAgents1280,
  name: "TaskHeader background agents, compact",
}

export const TaskHeaderSingleBackgroundAgent420: Story = {
  ...TaskHeaderBackgroundAgents1280,
  name: "TaskHeader single background agent, narrow",
  args: { names: ["Check request limits"] },
}

export const TaskHeaderWithTodosAllDone: Story = {
  name: "TaskHeader — with todos (all done)",
  render: () => {
    const session = {
      ...mockSessionValue({ id: SESSION_ID, status: "idle" }),
      messages: () => [{ id: "msg-001" }] as any[],
      visibleMessages: () => headerMessages,
      getParts: (id: string) => headerParts[id] ?? [],
      currentSession: () => ({
        id: SESSION_ID,
        title: "Writing poems about the team",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }),
      todos: () => mockTodosAllDone,
    }
    return (
      <StoryProviders sessionID={SESSION_ID} status="idle" noPadding>
        <SessionContext.Provider value={session as any}>
          <div style={{ width: "380px" }}>
            <TaskHeader />
          </div>
        </SessionContext.Provider>
      </StoryProviders>
    )
  },
}

export const TaskUsageCollapsed: Story = {
  name: "Task usage — collapsed",
  render: usageStory(false),
}

export const TaskUsageExpanded: Story = {
  name: "Task usage — provider and model breakdown",
  render: usageStory(true),
}

export const TaskUsageExpanded200: Story = {
  name: "Task usage — provider and model breakdown, narrow",
  render: usageStory(true),
}

// ---------------------------------------------------------------------------
// SidebarTopBar — in-webview replacement for the native view/title toolbar
// ---------------------------------------------------------------------------

export const SidebarTopBarDefault: Story = {
  name: "SidebarTopBar — default actions",
  render: () => (
    <StoryProviders sessionID={SESSION_ID} status="idle" noPadding>
      <div style={{ width: "340px" }}>
        <SidebarTopBar onNewTask={() => undefined} onHistory={() => undefined} surface="sidebar_title" />
      </div>
    </StoryProviders>
  ),
}

export const WelcomeWithSwitcherAndNotification: Story = {
  name: "Welcome — account switcher + notification",
  render: () => (
    <StoryProviders sessionID={SESSION_ID} status="idle" noPadding notifications={[MOCK_NOTIFICATION]}>
      <ServerContext.Provider value={mockServer as any}>
        <div style={{ width: "100%", height: "600px", display: "flex", "flex-direction": "column" }}>
          <ChatView />
        </div>
      </ServerContext.Provider>
    </StoryProviders>
  ),
}

export const BoardClosed: Story = {
  name: "Board, header button",
  render: () => (
    <StoryProviders sessionID={SESSION_ID} config={{ shared_agent_board: true }} noPadding>
      <SwarmScene board={swarm} />
    </StoryProviders>
  ),
}

export const BoardEmpty: Story = {
  name: "Board, hidden when empty",
  render: () => (
    <StoryProviders sessionID={SESSION_ID} config={{ shared_agent_board: true }} noPadding>
      <SwarmScene board={{ ...swarm, messages: [] }} />
    </StoryProviders>
  ),
}

export const BoardOpen: Story = {
  name: "Board, messages",
  render: () => (
    <StoryProviders sessionID={SESSION_ID} config={{ shared_agent_board: true }} noPadding>
      <SwarmScene board={swarm} open />
    </StoryProviders>
  ),
}