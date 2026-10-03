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
import { SESSION_ID, browserMessage, InjectedStory, REVIEW_TEMPLATE_BODY, pendingToolQuestion, singleQuestion, multiQuestion, manyOptionsQuestion, reviewSuggestion, policyError } from "./helpers-1"
import { renderReadableChat, renderRailChat } from "./helpers-2"
import { rail, recentMessages, manyMessages, manyData } from "./helpers-3"
type Story = StoryObj


export const UserMessageBrowserFeedback: Story = {
  name: "User message — browser feedback",
  render: () => (
    <StoryProviders sessionID={SESSION_ID} status="idle">
      <div style={{ "max-height": "620px", padding: "12px" }}>
        {browserMessage([
          {
            id: "browser-1",
            sessionId: SESSION_ID,
            selector: "main > button.save",
            url: "https://example.com/settings",
            title: "Settings",
            hierarchy: ["main", "button.save"],
            text: "Save settings",
            html: '<button class="save">Save settings</button>',
            styles: { color: "rgb(30, 30, 30)", backgroundColor: "white" },
            source: { file: "src/settings.tsx", line: 42, column: 7 },
          },
          {
            id: "browser-2",
            sessionId: SESSION_ID,
            selector: "form input[name=email]",
            url: "https://example.com/settings",
            title: "Settings",
            hierarchy: ["main", "form", "input[name=email]"],
            text: "Email address",
          },
        ])}
      </div>
    </StoryProviders>
  ),
}

/** Long marked prompt with blank-line paragraphs: collapses to the first paragraph. */
export const UserMessageInjectedCommand: Story = {
  name: "User message — injected slash command",
  render: () => <InjectedStory text={REVIEW_TEMPLATE_BODY} title="/review worktree" />,
}

/** Short marked prompt: shows the header and the full text, no toggle. */
export const UserMessageInjectedShort: Story = {
  name: "User message — injected short prompt",
  render: () => (
    <InjectedStory text="Update the current branch from its saved base branch main." title="Update from main" />
  ),
}

/**
 * Long marked prompt with no blank-line paragraph. The first paragraph is the
 * whole body, so it must render in full with no fade or toggle.
 */
export const UserMessageInjectedSingleParagraph: Story = {
  name: "User message — injected single paragraph",
  render: () => (
    <InjectedStory
      text={
        "Step one of the instructions.\nStep two of the instructions.\nStep three of the instructions.\nStep four of the instructions.\nStep five of the instructions."
      }
      title="/demo"
    />
  ),
}

/** Auto-sent pull request fix: the body is only the push instruction. */
export const UserMessagePushAutoSent: Story = {
  name: "User message — auto-sent PR fix",
  render: () => <InjectedStory text={PUSH_INSTRUCTION} />,
}

/** User text with the push instruction prepended: user text visible, instruction behind the toggle. */
export const UserMessagePushMixed: Story = {
  name: "User message — user text with added PR push",
  render: () => <InjectedStory text={`${PUSH_INSTRUCTION}\n\nPlease also rename the helper.`} />,
}

export const ChatViewWithPendingQuestionEmptyInput: Story = {
  name: "ChatView — pending question, empty input (submit must be arrow, not square)",
  render: () => (
    <StoryProviders sessionID={SESSION_ID} status="busy" questions={[pendingToolQuestion]}>
      <div style={{ "max-height": "400px", display: "flex", "flex-direction": "column" }}>
        <ChatView />
      </div>
    </StoryProviders>
  ),
}

// ---------------------------------------------------------------------------
// QuestionDock stories
// ---------------------------------------------------------------------------

export const QuestionDockSingle: Story = {
  name: "QuestionDock — single question (explicit submit)",
  render: () => (
    <StoryProviders sessionID={SESSION_ID} questions={[singleQuestion]}>
      <div style={{ width: "100%" }}>
        <QuestionDock request={singleQuestion} />
      </div>
    </StoryProviders>
  ),
}

export const QuestionDockMulti: Story = {
  name: "QuestionDock — multi-question wizard",
  render: () => (
    <StoryProviders sessionID={SESSION_ID} questions={[multiQuestion]}>
      <div style={{ width: "100%" }}>
        <QuestionDock request={multiQuestion} />
      </div>
    </StoryProviders>
  ),
}

export const QuestionDockManyOptions: Story = {
  name: "QuestionDock — many options (scrollable)",
  render: () => (
    <StoryProviders sessionID={SESSION_ID} questions={[manyOptionsQuestion]}>
      <div style={{ width: "100%" }}>
        <QuestionDock request={manyOptionsQuestion} />
      </div>
    </StoryProviders>
  ),
}

export const SuggestBarReview: Story = {
  name: "SuggestBar — review suggestion",
  render: () => (
    <StoryProviders sessionID={SESSION_ID} suggestions={[reviewSuggestion]}>
      <div style={{ width: "100%" }}>
        <SuggestBar request={reviewSuggestion} />
      </div>
    </StoryProviders>
  ),
}

export const ErrorDisplayDataPolicy: Story = {
  name: "ErrorDisplay — data policy",
  render: () => (
    <StoryProviders sessionID={SESSION_ID}>
      <div style={{ width: "min(720px, 100%)" }}>
        <ErrorDisplay error={policyError} />
      </div>
    </StoryProviders>
  ),
}

export const ChatViewReadable1280: Story = {
  name: "ChatView - readable editor tab",
  render: renderReadableChat,
}

export const ChatViewReadable420: Story = {
  name: "ChatView - readable busy sidebar",
  render: () => renderReadableChat("busy"),
}

export const PromptRailWide: Story = {
  name: "PromptRail - wide editor tab",
  render: () => renderRailChat(),
}

export const PromptRailSidebar: Story = {
  name: "PromptRail - narrow sidebar",
  render: () => renderRailChat("busy"),
}

export const PromptRailLeft: Story = {
  name: "PromptRail - left outer edge",
  render: () => rail("left"),
}

export const PromptRailRight: Story = {
  name: "PromptRail - right outer edge",
  render: () => rail("right"),
}

export const PromptRailManyPrompts: Story = {
  name: "PromptRail - long session caps to what fits",
  render: () => {
    const [messages, setMessages] = createSignal(recentMessages)
    const [older, setOlder] = createSignal(true)
    const [loading, setLoading] = createSignal(false)
    const [mutation, setMutation] = createSignal<"prepend">()
    const load = () => {
      if (!older() || loading()) return false
      setLoading(true)
      // Paging is a backend round trip, so the story keeps a short delay: the
      // navigator's loading row is part of the behavior being shown.
      setTimeout(() => {
        batch(() => {
          setMessages(manyMessages)
          setOlder(false)
          setMutation("prepend")
          setLoading(false)
        })
      }, 300)
      return true
    }
    const session = {
      ...mockSessionValue({ id: SESSION_ID, status: "idle" }),
      messages,
      userMessages: () => messages().filter((msg) => msg.role === "user"),
      getParts: (id: string) => manyData.part[id] ?? [],
      hasOlderMessages: older,
      loadingOlderMessages: loading,
      messageMutation: mutation,
      loadOlderMessages: load,
    }
    return (
      <StoryProviders data={manyData} sessionID={SESSION_ID} status="idle" noPadding>
        <SessionContext.Provider value={session as any}>
          <div style={{ height: "100vh", display: "flex", "flex-direction": "column" }}>
            <ChatView />
          </div>
        </SessionContext.Provider>
      </StoryProviders>
    )
  },
}