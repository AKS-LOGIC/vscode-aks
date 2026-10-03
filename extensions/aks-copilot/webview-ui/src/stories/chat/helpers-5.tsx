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


export const swarm: SessionBoard = {
  ownerSessionID: SESSION_ID,
  revision: 3,
  messages: [
    {
      id: "board_first",
      timestamp: 1788431800000,
      from: "main",
      to: "ses_parser",
      toLabel: "Inspect parser edge cases and Unicode compatibility",
      type: "INFO",
      body: "Check empty input and Unicode identifiers.",
    },
    {
      id: "board_second",
      timestamp: 1788431900000,
      from: "ses_parser",
      fromLabel: "Inspect parser edge cases and Unicode compatibility",
      to: "ALL",
      type: "RESULT",
      body: "The parser accepts both cases. The focused checks pass.",
    },
    {
      id: "board_third",
      timestamp: 1788432000000,
      from: "ses_serializer",
      fromLabel: "Check serializer compatibility",
      to: "main",
      type: "ASK",
      body: "Should serialization preserve whitespace?",
    },
  ],
  hasMore: false,
}

export function SwarmScene(props: { board?: SessionBoard; open?: boolean }) {
  const api = getVSCodeAPI()
  const [scene, setScene] = createSignal({
    sessionID: SESSION_ID,
    projectId: "project-a",
    parentID: null as string | null,
    readonly: false,
    active: true,
  })
  createEffect(() => window.postMessage({ type: "webviewActiveChanged", active: scene().active }, "*"))
  const change = (event: Event) =>
    setScene((previous) => ({ ...previous, ...(event as CustomEvent<Partial<ReturnType<typeof scene>>>).detail }))
  window.addEventListener("swarmStoryChange", change)
  onCleanup(() => window.removeEventListener("swarmStoryChange", change))
  if (props.board && !new URL(location.href).searchParams.has("manual")) {
    const post = api.postMessage
    api.postMessage = (message) => {
      if (message.type !== "requestSessionBoard" && message.type !== "resetSessionBoard") return post(message)
      const board = message.type === "resetSessionBoard" ? { ...props.board!, messages: [] } : props.board
      queueMicrotask(() =>
        window.postMessage(
          {
            type: "sessionBoardLoaded",
            sessionID: message.sessionID,
            requestID: message.requestID,
            projectId: message.projectId,
            board,
          },
          "*",
        ),
      )
    }
    onCleanup(() => {
      api.postMessage = post
    })
  }
  onMount(() => {
    if (!props.open) return
    const observer = new MutationObserver(() => {
      const button = document.querySelector<HTMLButtonElement>('[data-slot="task-header-stats"] [aria-label="Board"]')
      if (!button) return
      observer.disconnect()
      button.click()
    })
    observer.observe(document.body, { childList: true, subtree: true })
    onCleanup(() => observer.disconnect())
  })
  const session = {
    ...mockSessionValue({ id: SESSION_ID }),
    messages: () => [
      { id: "msg_board_story", sessionID: scene().sessionID, role: "user", time: { created: 1788431800000 } },
    ],
    currentSessionID: () => scene().sessionID,
    currentSession: () => ({
      id: scene().sessionID,
      parentID: scene().parentID,
      title: "Coordinate parser and serializer checks",
      createdAt: new Date(1788431800000).toISOString(),
      updatedAt: new Date(1788432000000).toISOString(),
    }),
  }
  return (
    <SessionContext.Provider value={session as unknown as SessionContextValue}>
      <TaskHeader readonly={scene().readonly} projectId={scene().projectId} />
    </SessionContext.Provider>
  )
}