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


export const SESSION_ID = "story-session-chat-001"

// ---------------------------------------------------------------------------
// Question fixtures
// ---------------------------------------------------------------------------

export const singleQuestion: QuestionRequest = {
  id: "q-single-001",
  sessionID: SESSION_ID,
  questions: [
    {
      question: "Which testing framework should I use for this project?",
      header: "Choose a framework",
      options: [
        { label: "Vitest", description: "Fast, Vite-native unit testing" },
        { label: "Jest", description: "Widely adopted, rich ecosystem" },
        { label: "Playwright", description: "End-to-end browser testing" },
        { label: "Bun test", description: "Built-in, zero config" },
      ],
    },
  ],
  tool: { messageID: "asst-msg-001", callID: "call-question-001" },
}

export const multiQuestion: QuestionRequest = {
  id: "q-multi-001",
  sessionID: SESSION_ID,
  questions: [
    {
      question: "Which testing framework?",
      header: "Step 1 of 2",
      options: [
        { label: "Vitest", description: "Fast, Vite-native" },
        { label: "Jest", description: "Widely adopted" },
        { label: "Bun test", description: "Built-in, zero config" },
      ],
    },
    {
      question: "Should I include coverage reporting?",
      header: "Step 2 of 2",
      options: [
        { label: "Yes, Istanbul", description: "Instrumentation-based" },
        { label: "Yes, V8", description: "Native V8 coverage" },
        { label: "No", description: "Skip coverage" },
      ],
    },
  ],
  tool: { messageID: "asst-msg-001", callID: "call-question-002" },
}

export const reviewSuggestion: SuggestionRequest = {
  id: "s-review-001",
  sessionID: SESSION_ID,
  text: "Start a code review of uncommitted changes?",
  actions: [{ label: "Start review", description: "Run a local review now", prompt: "/review uncommitted" }],
  tool: { messageID: "asst-msg-002", callID: "call-suggest-001" },
}

export const policyMessage =
  "No endpoints found matching your data policy (Free model training). Configure: https://openrouter.ai/settings/privacy"

export const policyError: NonNullable<AssistantMessage["error"]> = {
  name: "APIError",
  data: {
    message: policyMessage,
    statusCode: 400,
    isRetryable: false,
    responseBody: JSON.stringify(
      {
        error: {
          type: "Bad Request",
          message: "Data collection is required for this model. Please enable data collection to use this model.",
        },
      },
      null,
      2,
    ),
  },
}

/** Builds the user message a review-comment send produces: markdown prefix + review metadata. */
export function reviewMessage(comments: ReviewCommentEntry[]) {
  const prefix = formatReviewCommentsMarkdown(comments)
  const message: Message = {
    id: "review-user-message",
    sessionID: SESSION_ID,
    role: "user",
    createdAt: new Date(0).toISOString(),
    time: { created: 0 },
  }
  const parts: Part[] = [
    {
      id: "review-user-part",
      sessionID: SESSION_ID,
      messageID: message.id,
      type: "text",
      text: `${prefix}\n\nPlease address these review comments.`,
      metadata: { kilo: { review: { version: 1, comments } } },
    },
  ]
  return <VscodeUserMessage message={message} parts={parts} />
}

export function browserMessage(references: BrowserReference[]) {
  const data = { version: 1 as const, references }
  const message: Message = {
    id: "browser-user-message",
    sessionID: SESSION_ID,
    role: "user",
    createdAt: new Date(0).toISOString(),
    time: { created: 0 },
  }
  const parts: Part[] = [
    {
      id: "browser-user-part",
      sessionID: SESSION_ID,
      messageID: message.id,
      type: "text",
      text: `${formatBrowserFeedback(references)}\n\nPlease fix the selected browser elements.`,
      metadata: feedbackMetadata(undefined, data),
    },
  ]
  return <VscodeUserMessage message={message} parts={parts} />
}

/**
 * Builds the user message a prompt aks_copilot composed produces. `title` marks the
 * part through `metadata.kilo.injected`; without a title the body itself is
 * inspected, which is how the pull request fix instruction is recognised.
 */
export function injectedMessage(text: string, title?: string) {
  const id = `injected-user-message-${title ?? "body"}`
  const message: Message = {
    id,
    sessionID: SESSION_ID,
    role: "user",
    createdAt: new Date(0).toISOString(),
    time: { created: 0 },
  }
  const parts: Part[] = [
    {
      id: `${id}-part`,
      sessionID: SESSION_ID,
      messageID: id,
      type: "text",
      text,
      metadata: title ? injectedMetadata(title) : undefined,
    },
  ]
  return <VscodeUserMessage message={message} parts={parts} />
}

export function InjectedStory(props: { text: string; title?: string }) {
  return (
    <StoryProviders sessionID={SESSION_ID} status="idle">
      <div style={{ "max-height": "620px", padding: "12px" }}>{injectedMessage(props.text, props.title)}</div>
    </StoryProviders>
  )
}

export const REVIEW_TEMPLATE_BODY = [
  "You are aks-copilot, an expert code reviewer focused on high-confidence security, performance, business logic, deploy safety, duplication, and dead-code findings.",
  "",
  "During the initial review phase, your role is advisory: provide clear, actionable feedback but DO NOT modify any files.",
  "",
  "Report each finding with a file and line reference.",
].join("\n")

/**
 * ChatView with a pending question tool call and an empty input.
 *
 * Locks in the fix for the regression where the question tool's pending request
 * caused the Send button to render as a Stop square. The snapshot captures the
 * prompt bar footer — the submit control must be the paper-plane arrow icon,
 * not the filled square Stop icon.
 *
 * If someone re-couples the prompt input to the question tool, this story's
 * baseline PNG will diverge and the visual-regression CI job will fail.
 */
export const pendingToolQuestion: QuestionRequest = {
  id: "q-toolcall-001",
  sessionID: SESSION_ID,
  questions: [
    {
      question: "What would you like to do next?",
      header: "Next step",
      options: [
        { label: "Continue", description: "Keep going with the current plan" },
        { label: "Revise", description: "Adjust the approach before continuing" },
      ],
    },
  ],
  tool: { messageID: "asst-q-001", callID: "call-q-001" },
}

/** Many options to verify the max-height scroll constraint */
export const manyOptionsQuestion: QuestionRequest = {
  id: "q-many-001",
  sessionID: SESSION_ID,
  questions: [
    {
      question: "What would you like to work on today?",
      header: "Quick check-in",
      options: [
        { label: "Fix a bug", description: "Debug and resolve an issue in the codebase" },
        { label: "Add a feature", description: "Implement new functionality" },
        { label: "Refactor code", description: "Improve existing code structure or quality" },
        { label: "Write tests", description: "Add or improve test coverage" },
        { label: "Review code", description: "Provide feedback on code changes" },
        { label: "Update docs", description: "Improve documentation" },
        { label: "Performance", description: "Optimize for speed or memory" },
      ],
    },
  ],
}

export const toolUserID = "user-msg-spacing-001"
export const toolAssistantID = "asst-msg-spacing-001"
export const queuedUserID = "user-msg-spacing-002"
export const queuedSecondID = "user-msg-spacing-003"
export const toolNow = 1_700_000_000_000