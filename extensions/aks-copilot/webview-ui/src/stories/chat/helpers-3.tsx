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
import { railMessages, railParts, railTurn } from "./helpers-2"


export const rail = (side: "left" | "right") => {
  const items = promptItems(transcriptRows(messageTurns(railMessages), (id) => railParts[id] ?? []))
  const [active, setActive] = createSignal<string | undefined>(items[0]?.key)
  const [wheel, setWheel] = createSignal(0)
  return (
    <StoryProviders noPadding>
      <div
        class="message-list-container"
        data-testid="prompt-rail-host"
        data-selected={active()}
        data-wheel={wheel()}
        style={{ height: "100vh" }}
      >
        <div class="message-list">
          <p data-testid="prompt-rail-content" tabIndex={0}>
            {items.find((item) => item.key === active())?.prompt}
          </p>
        </div>
        <PromptRail
          side={side}
          entries={() => railEntries(items, items.length)}
          items={() => items}
          active={active}
          onSelect={(item) => setActive(item.key)}
          onFirst={() => setActive(items[0]?.key)}
          onLatest={() => setActive(items.at(-1)?.key)}
          onLoadOlder={() => undefined}
          onWheel={(delta) => setWheel(delta)}
          height={() => window.innerHeight}
          hasOlder={() => false}
          loadingOlder={() => false}
          prepending={() => false}
          seeking={() => false}
        />
      </div>
    </StoryProviders>
  )
}

// Long session: more prompts than fit the transcript height, so the rail and
// the card both cap to the newest ones that fit.
export const manyTurns = Array.from({ length: 80 }, (_, i) =>
  railTurn(100 + i, `Prompt number ${i + 1} in a long running session`, `Answer number ${i + 1}.`),
)
export const manyMessages = manyTurns.flatMap((turn) => turn.messages)
export const recentMessages = manyTurns.slice(-40).flatMap((turn) => turn.messages)
export const manyData = {
  ...defaultMockData,
  message: { [SESSION_ID]: manyMessages },
  part: Object.assign({}, ...manyTurns.map((turn) => turn.parts)),
}

export const correctionTurns = Array.from({ length: 30 }, (_, i) =>
  railTurn(300 + i, `Virtualized prompt ${i + 1}`, `Virtualized answer ${i + 1}.`),
)
export const correctionActive = railTurn(400, "Continue streaming", "Initial streamed response.")
export const correctionMessages = [...correctionTurns.flatMap((turn) => turn.messages), ...correctionActive.messages]
export const correctionAssistant = correctionActive.messages[1]!
correctionAssistant.finish = "tool-calls"
export const correctionParts = Object.assign(
  {},
  ...correctionTurns.map((turn) => turn.parts),
  correctionActive.parts,
) as Record<string, any[]>
export const correctionData = {
  ...defaultMockData,
  message: { [SESSION_ID]: correctionMessages },
  part: correctionParts,
}

// ---------------------------------------------------------------------------
// MessageList — sub-agent (task tool) to queued user spacing
// Verifies the same vertical gap applies when the last assistant part is a
// sub-agent's expanded task tool, not just a regular tool like bash.
// ---------------------------------------------------------------------------

export const subUserID = "user-msg-subagent-spacing-001"
export const subAssistantID = "asst-msg-subagent-spacing-001"
export const subQueuedUserID = "user-msg-subagent-spacing-002"
export const subChildSessionID = "story-session-child-subagent-001"
export const subNow = 1_700_000_100_000
export const subagentSpacingMessages = [
  {
    id: subUserID,
    sessionID: SESSION_ID,
    role: "user",
    time: { created: subNow - 9000 },
  },
  {
    id: subAssistantID,
    sessionID: SESSION_ID,
    role: "assistant",
    parentID: subUserID,
    time: { created: subNow - 8000 },
    modelID: "claude-sonnet-4-20250514",
    providerID: "anthropic",
    mode: "default",
    agent: "default",
    path: { cwd: "/project", root: "/project" },
  },
  {
    id: subQueuedUserID,
    sessionID: SESSION_ID,
    role: "user",
    time: { created: subNow - 1000 },
  },
]
export const subagentSpacingParts = {
  [subUserID]: [
    {
      id: "part-user-subagent-spacing-001",
      sessionID: SESSION_ID,
      messageID: subUserID,
      type: "text",
      text: "Delegate a search to a sub-agent so I can test the spacing.",
    },
  ],
  [subAssistantID]: [
    {
      id: "part-task-subagent-spacing-001",
      sessionID: SESSION_ID,
      messageID: subAssistantID,
      type: "tool",
      callID: "call-task-subagent-spacing-001",
      tool: "task",
      state: {
        status: "completed",
        input: { description: "Find auth usage", subagent_type: "explore" },
        output: "done",
        title: "Find auth usage",
        metadata: { sessionId: subChildSessionID },
        time: { start: subNow - 7000, end: subNow - 6500 },
      },
    },
  ],
  [subQueuedUserID]: [
    {
      id: "part-user-subagent-spacing-002",
      sessionID: SESSION_ID,
      messageID: subQueuedUserID,
      type: "text",
      text: "continue",
    },
  ],
}
export const subagentSpacingData = {
  ...defaultMockData,
  message: {
    [SESSION_ID]: subagentSpacingMessages,
    [subChildSessionID]: [],
  },
  part: subagentSpacingParts,
}

// ---------------------------------------------------------------------------
// TurnOutcome - abnormal terminal state cards
// ---------------------------------------------------------------------------

export const outcomeMessage: Message = {
  id: "asst-msg-outcome-001",
  sessionID: SESSION_ID,
  role: "assistant",
  createdAt: new Date(subNow).toISOString(),
  finish: "unknown",
}

// ---------------------------------------------------------------------------
// TaskHeader with todos
// ---------------------------------------------------------------------------

export const headerNow = 1_700_000_000_000
export const headerUserID = "user-task-header-001"
export const headerAssistantID = "asst-task-header-001"
export const headerMessages: Message[] = [
  {
    id: headerUserID,
    sessionID: SESSION_ID,
    role: "user",
    content: "Can you use the update_todo_list tool to create a CLI interface implementation plan?",
    createdAt: new Date(headerNow - 12000).toISOString(),
    time: { created: headerNow - 12000 },
  },
  {
    id: headerAssistantID,
    sessionID: SESSION_ID,
    role: "assistant",
    parentID: headerUserID,
    content: "I'll track the CLI interface implementation with a todo list.",
    createdAt: new Date(headerNow - 10000).toISOString(),
    time: { created: headerNow - 10000 },
    modelID: "anthropic/claude-sonnet-4-6",
    providerID: "kilo",
    mode: "default",
    agent: "code",
    path: { cwd: "/project", root: "/project" },
    // Real token counts, so the header renders its loaded state rather than the
    // loading skeletons.
    tokens: { input: 21_300, output: 58, reasoning: 1_200, cache: { read: 3_100, write: 0 } },
  },
]