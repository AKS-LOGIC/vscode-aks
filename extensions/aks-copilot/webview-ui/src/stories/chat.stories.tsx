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
import { StoryProviders, defaultMockData, mockSessionValue } from "./StoryProviders"
import { ChatView } from "../components/chat/ChatView"
import { ErrorDisplay } from "../components/chat/ErrorDisplay"
import { TaskHeader } from "../components/chat/TaskHeader"
import { TaskUsage } from "../components/chat/TaskUsage"
import { QuestionDock } from "../components/chat/QuestionDock"
import { SuggestBar } from "../components/chat/SuggestBar"
import { MessageList } from "../components/chat/MessageList"
import { PromptRail } from "../components/chat/PromptRail"
import { promptItems, railEntries } from "../components/chat/prompt-rail"
import { messageTurns } from "../context/session-queue"
import { transcriptRows } from "../context/transcript-rows"
import { VscodeUserMessage } from "../components/chat/VscodeUserMessage"
import { SidebarTopBar } from "../components/chat/SidebarTopBar"
import { TurnOutcome } from "../components/shared/TurnOutcome"
import { SessionContext } from "../context/session"
import type { SessionContextValue } from "../context/session-types"
import { ProviderContext } from "../context/provider"
import { ServerContext } from "../context/server"
import { getVSCodeAPI } from "../context/vscode"
import { WorktreeModeProvider } from "../context/worktree-mode"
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
} from "../types/messages"
import { formatReviewCommentsMarkdown } from "../utils/review-comment-markdown"
import { feedbackMetadata, formatBrowserFeedback } from "../../../src/shared/browser-feedback"
import { PUSH_INSTRUCTION } from "../../../src/shared/review-comments"
import { injectedMetadata } from "../../../src/shared/injected-prompt"


// ---------------------------------------------------------------------------
// Meta
// ---------------------------------------------------------------------------

const meta: Meta = {
  title: "Chat",
  parameters: { layout: "fullscreen" },
}
export default meta
export { ChatViewIdle, ChatViewWithMessages, ChatViewAgentManagerCompleted, ChatViewSessionDockStability, UserMessageReviewComments, UserMessageMixedReviewComments, UserMessageManyReviewComments } from "./chat/stories-1"
export { UserMessageBrowserFeedback, UserMessageInjectedCommand, UserMessageInjectedShort, UserMessageInjectedSingleParagraph, UserMessagePushAutoSent, UserMessagePushMixed, ChatViewWithPendingQuestionEmptyInput, QuestionDockSingle, QuestionDockMulti, QuestionDockManyOptions, SuggestBarReview, ErrorDisplayDataPolicy, ChatViewReadable1280, ChatViewReadable420, PromptRailWide, PromptRailSidebar, PromptRailLeft, PromptRailRight, PromptRailManyPrompts } from "./chat/stories-2"
export { MessageListLayoutCorrection, MessageListToolToQueuedUserSpacing, MessageListSubagentToQueuedUserSpacing, TurnOutcomeUnknown, TurnOutcomeFailed, TaskHeaderWithTodos, TaskHeaderSkeleton } from "./chat/stories-3"
export { TaskHeaderBackgroundAgents1280, TaskHeaderBackgroundAgents420, TaskHeaderBackgroundAgents200, TaskHeaderSingleBackgroundAgent420, TaskHeaderWithTodosAllDone, TaskUsageCollapsed, TaskUsageExpanded, TaskUsageExpanded200, SidebarTopBarDefault, WelcomeWithSwitcherAndNotification, BoardClosed, BoardEmpty, BoardOpen } from "./chat/stories-4"
