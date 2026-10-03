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
import { toolUserID, SESSION_ID, toolNow, queuedUserID, queuedSecondID, toolAssistantID } from "./helpers-1"

export const spacingMessages = [
  {
    id: toolUserID,
    sessionID: SESSION_ID,
    role: "user",
    time: { created: toolNow - 9000 },
  },
  {
    id: queuedUserID,
    sessionID: SESSION_ID,
    role: "user",
    time: { created: toolNow - 1000 },
  },
  {
    id: queuedSecondID,
    sessionID: SESSION_ID,
    role: "user",
    time: { created: toolNow - 500 },
  },
  {
    id: toolAssistantID,
    sessionID: SESSION_ID,
    role: "assistant",
    parentID: toolUserID,
    time: { created: toolNow - 8000 },
    modelID: "claude-sonnet-4-20250514",
    providerID: "anthropic",
    mode: "default",
    agent: "default",
    path: { cwd: "/project", root: "/project" },
  },
]
export const spacingParts = {
  [toolUserID]: [
    {
      id: "part-user-spacing-001",
      sessionID: SESSION_ID,
      messageID: toolUserID,
      type: "text",
      text: "Run a shell command and stop so I can test the spacing.",
    },
  ],
  [toolAssistantID]: [
    {
      id: "part-text-spacing-001",
      sessionID: SESSION_ID,
      messageID: toolAssistantID,
      type: "text",
      text: "The conversation stays in one centered reading lane so longer explanations remain easy to scan. Tool output, prose, and the composer share the same left and right edges in a wide editor tab.",
    },
    {
      id: "part-bash-spacing-001",
      sessionID: SESSION_ID,
      messageID: toolAssistantID,
      type: "tool",
      callID: "call-bash-spacing-001",
      tool: "bash",
      state: {
        status: "completed",
        input: { command: "pwd", description: "Print current directory" },
        output: "/Users/marius/Documents/git/aks-copilot/.kilo/worktrees/zest-kettledrum",
        title: "pwd",
        metadata: {},
        time: { start: toolNow - 7000, end: toolNow - 6500 },
      },
    },
  ],
  [queuedUserID]: [
    {
      id: "part-user-spacing-002",
      sessionID: SESSION_ID,
      messageID: queuedUserID,
      type: "text",
      text: "ok",
    },
  ],
  [queuedSecondID]: [
    {
      id: "part-user-spacing-003",
      sessionID: SESSION_ID,
      messageID: queuedSecondID,
      type: "text",
      text: "and then explain it",
    },
  ],
}
export const spacingData = {
  ...defaultMockData,
  message: { [SESSION_ID]: spacingMessages },
  part: spacingParts,
}
export const readableMessages = [spacingMessages[0], spacingMessages[3]]
export const readableData = {
  ...defaultMockData,
  message: { [SESSION_ID]: readableMessages },
  part: spacingParts,
}

export function renderReadableChat(status: "idle" | "busy" = "idle") {
  const session = {
    ...mockSessionValue({ id: SESSION_ID, status, closeReason: status === "idle" ? "completed" : undefined }),
    messages: () => readableMessages,
    visibleMessages: () => readableMessages,
    userMessages: () => readableMessages.filter((message) => message?.role === "user"),
    getParts: (id: string) => spacingParts[id as keyof typeof spacingParts] ?? [],
  }
  return (
    <StoryProviders data={readableData} sessionID={SESSION_ID} status={status} noPadding>
      <SessionContext.Provider value={session as any}>
        <div style={{ height: "100vh", display: "flex", "flex-direction": "column" }}>
          <ChatView />
        </div>
      </SessionContext.Provider>
    </StoryProviders>
  )
}

// ---------------------------------------------------------------------------
// Several turns so the rail and card are populated: a long prompt, a short
// low-signal follow-up, a tool-only answer (empty preview), and a queued one.
// ---------------------------------------------------------------------------

export const railNow = 1_700_000_200_000
export const railTurn = (i: number, prompt: string, answer: string | undefined, queued = false) => {
  const userID = `rail-user-${i}`
  const assistantID = `rail-asst-${i}`
  const messages: any[] = [{ id: userID, sessionID: SESSION_ID, role: "user", time: { created: railNow + i * 100 } }]
  if (!queued) {
    messages.push({
      id: assistantID,
      sessionID: SESSION_ID,
      role: "assistant",
      parentID: userID,
      time: { created: railNow + i * 100 + 50 },
      modelID: "claude-sonnet-4-20250514",
      providerID: "anthropic",
      mode: "default",
      agent: "default",
      path: { cwd: "/project", root: "/project" },
    })
  }
  const parts: Record<string, any[]> = {
    [userID]: [{ id: `rail-part-user-${i}`, sessionID: SESSION_ID, messageID: userID, type: "text", text: prompt }],
  }
  if (!queued) {
    parts[assistantID] = answer
      ? [{ id: `rail-part-asst-${i}`, sessionID: SESSION_ID, messageID: assistantID, type: "text", text: answer }]
      : [
          {
            id: `rail-part-asst-${i}`,
            sessionID: SESSION_ID,
            messageID: assistantID,
            type: "tool",
            callID: `rail-call-${i}`,
            tool: "bash",
            state: {
              status: "completed",
              input: { command: "ls", description: "List files" },
              output: "a.ts b.ts",
              title: "ls",
              metadata: {},
              time: { start: railNow + i * 100 + 50, end: railNow + i * 100 + 80 },
            },
          },
        ]
  }
  return { messages, parts }
}

export const railTurns = [
  railTurn(
    1,
    "Add a prompt navigator rail to the left edge of the chat that expands into a card of prompt and answer previews when I hover it, without shrinking the readable lane",
    "Added PromptRail with a tick per prompt and a hover card; the lane width is untouched.",
  ),
  railTurn(2, "yes", "Confirmed — wiring it into MessageList next."),
  railTurn(3, "run the tests", undefined),
  railTurn(
    4,
    "now do the same in the Agent Manager chat",
    "ChatView → MessageList is shared, so the rail appears there automatically; no Agent Manager specific code needed.",
  ),
  railTurn(5, "looks good, ship it", "", true),
]
export const railMessages = railTurns.flatMap((turn) => turn.messages)
export const railParts = Object.assign({}, ...railTurns.map((turn) => turn.parts))
export const railData = {
  ...defaultMockData,
  message: { [SESSION_ID]: railMessages },
  part: railParts,
}

export const renderRailChat = (status: "idle" | "busy" = "idle") => {
  const session = {
    ...mockSessionValue({ id: SESSION_ID, status }),
    messages: () => railMessages,
    userMessages: () => railMessages.filter((msg) => msg.role === "user"),
    getParts: (id: string) => railParts[id] ?? [],
  }
  return (
    <StoryProviders data={railData} sessionID={SESSION_ID} status={status} noPadding>
      <SessionContext.Provider value={session as any}>
        <div style={{ height: "100vh", display: "flex", "flex-direction": "column" }}>
          <ChatView />
        </div>
      </SessionContext.Provider>
    </StoryProviders>
  )
}