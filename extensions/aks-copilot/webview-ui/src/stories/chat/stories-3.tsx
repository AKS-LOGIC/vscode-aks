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
import { spacingMessages, spacingData } from "./helpers-2"
import { correctionMessages, correctionAssistant, correctionParts, correctionData, subagentSpacingMessages, subagentSpacingData, outcomeMessage, headerMessages, headerNow, headerUserID } from "./helpers-3"
import { mockTodosInProgress, headerParts } from "./helpers-4"
type Story = StoryObj


export const MessageListLayoutCorrection: Story = {
  name: "MessageList - follow after layout correction",
  render: () => {
    const [output, setOutput] = createSignal("Initial streamed response.")
    const [status, setStatus] = createSignal<"idle" | "busy">("busy")
    // Simulates the composer or a dock growing below the transcript.
    const [spacer, setSpacer] = createSignal(0)
    const session = {
      ...mockSessionValue({ id: SESSION_ID, status: "busy" }),
      status,
      statusInfo: () => ({ type: status() }),
      statusText: () => (status() === "busy" ? "Thinking…" : undefined),
      busyTiming: () => (status() === "busy" ? { active: 2000, since: Date.now() } : undefined),
      messages: () => correctionMessages,
      userMessages: () => correctionMessages.filter((msg) => msg.role === "user"),
      getParts: (id: string) => {
        if (id !== correctionAssistant.id) return correctionParts[id] ?? []
        const part = correctionParts[id]![0]!
        return [{ ...part, text: output() }]
      },
    }
    return (
      <StoryProviders data={correctionData} sessionID={SESSION_ID} status="busy" noPadding>
        <SessionContext.Provider value={session as any}>
          <div
            class="auto-scroll-correction-fixture"
            style={{ height: "100vh", display: "flex", "flex-direction": "column" }}
          >
            <style>{`
              .auto-scroll-correction-controls {
                position: fixed;
                inset: 8px 8px auto auto;
                z-index: 10;
                display: flex;
                gap: 8px;
              }
            `}</style>
            <div class="auto-scroll-correction-controls">
              <button
                type="button"
                data-testid="append-stream"
                onClick={() => setOutput((value) => `${value}\n\n${"More streamed output. ".repeat(30)}`)}
              >
                Append stream
              </button>
              <button
                type="button"
                data-testid="toggle-status"
                onClick={() => setStatus((value) => (value === "busy" ? "idle" : "busy"))}
              >
                Toggle status
              </button>
              <button type="button" data-testid="grow-viewport-spacer" onClick={() => setSpacer((v) => v + 160)}>
                Grow spacer
              </button>
            </div>
            <ChatView />
            <div data-testid="viewport-spacer" style={{ height: `${spacer()}px`, "flex-shrink": "0" }} />
          </div>
        </SessionContext.Provider>
      </StoryProviders>
    )
  },
}

export const MessageListToolToQueuedUserSpacing: Story = {
  name: "MessageList — queued users stay at bottom",
  render: () => {
    const session = {
      ...mockSessionValue({ id: SESSION_ID, status: "busy" }),
      messages: () => spacingMessages,
      userMessages: () => spacingMessages.filter((msg) => msg.role === "user"),
    }
    return (
      <StoryProviders data={spacingData} sessionID={SESSION_ID} status="busy" noPadding>
        <SessionContext.Provider value={session as any}>
          <div style={{ height: "420px", display: "flex", "flex-direction": "column" }}>
            <MessageList />
          </div>
        </SessionContext.Provider>
      </StoryProviders>
    )
  },
}

export const MessageListSubagentToQueuedUserSpacing: Story = {
  name: "MessageList — sub-agent to queued user spacing",
  render: () => {
    const session = {
      ...mockSessionValue({ id: SESSION_ID, status: "idle" }),
      messages: () => subagentSpacingMessages,
      userMessages: () => subagentSpacingMessages.filter((msg) => msg.role === "user"),
    }
    return (
      <StoryProviders data={subagentSpacingData} sessionID={SESSION_ID} status="idle" noPadding>
        <SessionContext.Provider value={session as any}>
          <div style={{ height: "420px", display: "flex", "flex-direction": "column" }}>
            <MessageList />
          </div>
        </SessionContext.Provider>
      </StoryProviders>
    )
  },
}

export const TurnOutcomeUnknown: Story = {
  name: "TurnOutcome - response ended without a finish reason",
  render: () => {
    const session = {
      ...mockSessionValue({ id: SESSION_ID, status: "idle", closeReason: "completed" }),
      visibleMessages: () => [outcomeMessage],
    }
    return (
      <StoryProviders sessionID={SESSION_ID} status="idle" noPadding>
        <SessionContext.Provider value={session as any}>
          <TurnOutcome />
        </SessionContext.Provider>
      </StoryProviders>
    )
  },
}

export const TurnOutcomeFailed: Story = {
  name: "TurnOutcome - failed turn fallback",
  render: () => {
    const session = {
      ...mockSessionValue({ id: SESSION_ID, status: "idle", closeReason: "error" }),
      visibleMessages: () => [{ ...outcomeMessage, id: "asst-msg-outcome-002", finish: "error" }],
    }
    return (
      <StoryProviders sessionID={SESSION_ID} status="idle" noPadding>
        <SessionContext.Provider value={session as any}>
          <TurnOutcome />
        </SessionContext.Provider>
      </StoryProviders>
    )
  },
}

export const TaskHeaderWithTodos: Story = {
  name: "TaskHeader — with todos (in progress)",
  render: () => {
    const session = {
      ...mockSessionValue({ id: SESSION_ID, status: "busy" }),
      messages: () => headerMessages,
      visibleMessages: () => headerMessages,
      currentSession: () => ({
        id: SESSION_ID,
        title: "Task: Can you use the update_todo_list tool to create a CLI interface implementation?",
        createdAt: new Date(headerNow - 12000).toISOString(),
        updatedAt: new Date(headerNow).toISOString(),
      }),
      todos: () => mockTodosInProgress,
      getParts: (id: string) => headerParts[id] ?? [],
      contextUsage: () => ({ tokens: 34300, percentage: 17 }),
      costBreakdown: () => [{ label: "Session", cost: 0.64 }],
    }
    return (
      <StoryProviders sessionID={SESSION_ID} status="busy" noPadding>
        <SessionContext.Provider value={session as any}>
          <div style={{ width: "100%" }}>
            <TaskHeader />
          </div>
        </SessionContext.Provider>
      </StoryProviders>
    )
  },
}

export const TaskHeaderSkeleton: Story = {
  name: "TaskHeader — loading, first turn",
  render: () => {
    const message: Message = {
      id: headerUserID,
      sessionID: SESSION_ID,
      role: "user",
      content: "Can you use the update_todo_list tool to create a CLI interface implementation plan?",
      createdAt: new Date(headerNow).toISOString(),
      time: { created: headerNow },
    }
    const session = {
      ...mockSessionValue({ id: SESSION_ID, status: "busy" }),
      messages: () => [message],
      visibleMessages: () => [message],
      currentSession: () => ({
        id: SESSION_ID,
        title: "Can you use the update_todo_list tool to create a CLI interface implementation plan?",
        createdAt: new Date(headerNow).toISOString(),
        updatedAt: new Date(headerNow).toISOString(),
      }),
      getParts: () => [],
    }
    return (
      <StoryProviders sessionID={SESSION_ID} status="busy" noPadding>
        <SessionContext.Provider value={session as any}>
          <div style={{ width: "100%" }}>
            <TaskHeader />
          </div>
        </SessionContext.Provider>
      </StoryProviders>
    )
  },
}