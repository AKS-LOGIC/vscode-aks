/** @jsxImportSource solid-js */
/**
 * Stories for Agent Manager components:
 * FileTree, DiffPanel, FullScreenDiffView, WorktreeItem, TabBar
 */

import type { Meta, StoryObj } from "storybook-solidjs-vite"
import { StoryProviders, defaultMockData, mockSessionValue, t } from "../StoryProviders"
import { FileTree } from "../../../diff-viewer/FileTree"
import { DiffPanel } from "../../../agent-manager/DiffPanel"
import { DiffPanelCache } from "../../../agent-manager/DiffPanelCache"
import { createReviewComposers } from "../../../agent-manager/review-composers"
import { FullScreenDiffView } from "../../../diff-viewer/FullScreenDiffView"
import { WorktreeItem } from "../../../agent-manager/WorktreeItem"
import { createIntro } from "../../../agent-manager/intro/AgentManagerIntro"
import { SessionTab } from "../../components/chat/SessionTab"
import { ChatView } from "../../components/chat/ChatView"
import { registerVscodeToolOverrides } from "../../components/chat/VscodeToolOverrides"
import { SessionContext, useSession } from "../../context/session"
import { ServerContext } from "../../context/server"
import { WorktreeModeProvider } from "../../context/worktree-mode"
import { SidebarSearchMenu } from "../../../agent-manager/SidebarSearchMenu"
import { SidebarToggleButton } from "../../../agent-manager/SidebarToggleButton"
import { SideTerminalPanel, createTerminalState } from "../../../agent-manager/terminal"
import { LOCAL } from "../../../agent-manager/navigate"
import type { SidebarSearchItem } from "../../../agent-manager/sidebar-search"
import { Button } from "@aks-copilot/ui/button"
import { IconButton } from "@aks-copilot/ui/icon-button"
import { Icon } from "@aks-copilot/ui/icon"
import { TooltipKeybind } from "@aks-copilot/ui/tooltip"
import { ContextMenu } from "@aks-copilot/ui/context-menu"
import { ThinkingSelectorBase } from "../../components/shared/ThinkingSelector"
import { DeferredPopover } from "../../components/shared/DeferredPopover"
import { ProjectSelect } from "../../../agent-manager/ProjectSelect"
import { PRComments } from "../../../agent-manager/pr/PRComments"
import { PRConversation } from "../../../agent-manager/pr/PRConversation"
import { PRPanel } from "../../../agent-manager/pr/PRPanel"
import { PRReviewers } from "../../../agent-manager/pr/PRReviewers"
import type { PRComment, PRReviewer, PRTimelineItem } from "../../../../src/webview-shared/pr-types.ts"
import { For, createSignal, onCleanup, onMount, type JSX } from "solid-js"
import type {
  AgentProjectSnapshot,
  WorktreeFileDiff,
  WorktreeState,
  WorktreeGitStats,
  PRStatus,
} from "../../types/messages"
import type { ReviewComment } from "../../../diff-viewer/review-comments"
import { createModeRouter } from "../../../agent-manager/mode-router"
import "../../../agent-manager/agent-manager.css"
import "../../../agent-manager/agent-manager-review.css"
import "../../../agent-manager/pr/pr-panel.css"

// ---------------------------------------------------------------------------
// Multi-project sidebar
// ---------------------------------------------------------------------------

import { ProjectList } from "../../../agent-manager/ProjectList"
import type { AgentManagerStateMessage, LocalGitStats, ProjectSessionInfo } from "../../types/messages"


registerVscodeToolOverrides()

// ---------------------------------------------------------------------------
// Shared mock data
// ---------------------------------------------------------------------------

export const mockDiffs: WorktreeFileDiff[] = [
  {
    file: "src/components/chat/ChatView.tsx",
    status: "modified",
    additions: 12,
    deletions: 4,
    before: `import { Component } from "solid-js"\n\nexport const ChatView: Component = () => {\n  return <div class="chat-view" />\n}\n`,
    after: `import { Component, createSignal } from "solid-js"\n\nexport const ChatView: Component = () => {\n  const [open, setOpen] = createSignal(false)\n  return <div class="chat-view" />\n}\n`,
  },
  {
    file: "src/components/chat/MessageList.tsx",
    status: "modified",
    additions: 3,
    deletions: 1,
    before: `export const MessageList = () => <div class="message-list" />\n`,
    after: `export const MessageList = () => (\n  <div class="message-list" role="log" aria-live="polite" />\n)\n`,
  },
  {
    file: "src/stories/chat.stories.tsx",
    status: "added",
    additions: 80,
    deletions: 0,
    before: "",
    after: `/** @jsxImportSource solid-js */\nimport type { Meta } from "storybook-solidjs-vite"\nconst meta: Meta = { title: "Chat" }\nexport default meta\n`,
  },
]

export const context = Array.from({ length: 36 }, (_, i) => `  const item${i} = values[${i}]\n`).join("")
export const foldedDiffs: WorktreeFileDiff[] = [
  {
    file: "src/components/chat/LongReview.ts",
    status: "modified",
    additions: 2,
    deletions: 2,
    before: `export function review(values: string[]) {\n  const title = "Draft"\n${context}  return title\n}\n`,
    after: `export function review(values: string[]) {\n  const title = "Ready"\n${context}  return title.toUpperCase()\n}\n`,
  },
]

export const ROWS = 140
export function edited(seed: string, file = "src/agent-edit.ts"): WorktreeFileDiff {
  const before = Array.from({ length: ROWS }, (_, i) => `const row${i} = "${seed}-old-${i}"\n`).join("")
  const after = Array.from({ length: ROWS }, (_, i) => `const row${i} = "${seed}-new-${i}"\n`).join("")
  const patch = [
    `diff --git a/${file} b/${file}`,
    `--- a/${file}`,
    `+++ b/${file}`,
    `@@ -1,${ROWS} +1,${ROWS} @@`,
    ...before
      .trimEnd()
      .split("\n")
      .map((line) => `-${line}`),
    ...after
      .trimEnd()
      .split("\n")
      .map((line) => `+${line}`),
    "",
  ].join("\n")

  return {
    file,
    status: "modified",
    additions: ROWS,
    deletions: ROWS,
    before,
    after,
    patch,
  }
}

export const tail: WorktreeFileDiff = {
  file: "src/target.ts",
  status: "modified",
  additions: 1,
  deletions: 1,
  before: "const target = 'before'\n",
  after: "const target = 'after'\n",
  patch:
    "diff --git a/src/target.ts b/src/target.ts\n--- a/src/target.ts\n+++ b/src/target.ts\n@@ -1 +1 @@\n-const target = 'before'\n+const target = 'after'\n",
}

export function IntroductionPreview(props: { skipped?: boolean }) {
  const intro = createIntro({
    base: () => "main",
    git: () => true,
    onCreateWorktree: () => {},
    onSelectSession: () => {},
    onShowHistory: () => {},
    reveal: () => {},
    focus: () => {},
  })
  if (props.skipped) intro.dismiss()
  const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()
  const session = {
    ...useSession(),
    sessions: () => [
      {
        id: "intro-search",
        title: "Add settings search",
        createdAt: ago(10),
        updatedAt: ago(5),
      },
      {
        id: "intro-login",
        title: "Fix login validation",
        createdAt: ago(30),
        updatedAt: ago(15),
      },
    ],
  }
  return <SessionContext.Provider value={session}>{intro.render()}</SessionContext.Provider>
}

// ---------------------------------------------------------------------------
// Wide chat layout
// ---------------------------------------------------------------------------

export const chatSessionID = "story-agent-manager-chat"
export const chatUserID = "story-agent-manager-user"
export const chatAssistantID = "story-agent-manager-assistant"
export const chatTime = 1_718_000_000_000
export const chatDiff = {
  file: "webview-ui/src/styles/chat-layout.css",
  status: "modified" as const,
  additions: 12,
  deletions: 4,
  before: ".chat-view {\n  display: flex;\n}\n",
  after: ".chat-view {\n  display: flex;\n  container: chat / inline-size;\n}\n",
}
export const chatMessages = [
  {
    id: chatUserID,
    sessionID: chatSessionID,
    role: "user",
    createdAt: new Date(chatTime).toISOString(),
    time: { created: chatTime },
    summary: { diffs: [chatDiff] },
  },
  {
    id: chatAssistantID,
    sessionID: chatSessionID,
    role: "assistant",
    parentID: chatUserID,
    createdAt: new Date(chatTime + 1000).toISOString(),
    time: { created: chatTime + 1000, completed: chatTime + 5000 },
    modelID: "anthropic/claude-sonnet-4-6",
    providerID: "kilo",
    mode: "default",
    agent: "code",
    path: { cwd: "/project", root: "/project" },
  },
]
export const chatParts = {
  [chatUserID]: [
    {
      id: "story-agent-manager-user-text",
      sessionID: chatSessionID,
      messageID: chatUserID,
      type: "text",
      text: "Make the full-screen Agent Manager conversation easier to scan without squeezing tool output or diffs.",
    },
  ],
  [chatAssistantID]: [
    {
      id: "story-agent-manager-assistant-text",
      sessionID: chatSessionID,
      messageID: chatAssistantID,
      type: "text",
      text: "The transcript now follows a centered 78 character reading lane. Long explanations share one consistent left edge, so the eye can move between turns without crossing the entire editor.\n\nTool output and the composer use the same lane, keeping every conversation element aligned.",
    },
    {
      id: "story-agent-manager-bash",
      sessionID: chatSessionID,
      messageID: chatAssistantID,
      type: "tool",
      callID: "story-agent-manager-bash-call",
      tool: "bash",
      state: {
        status: "completed",
        input: { command: "bun run test:unit", description: "Run focused Agent Manager tests" },
        output: "18 tests passed\n0 tests failed",
        title: "Run focused Agent Manager tests",
        metadata: {},
        time: { start: chatTime + 2000, end: chatTime + 4000 },
      },
    },
  ],
}
export const chatData = {
  ...defaultMockData,
  message: { [chatSessionID]: chatMessages },
  part: chatParts,
}
export const chatServer = {
  connectionState: () => "connected" as const,
  serverInfo: () => undefined,
  extensionVersion: () => "1.0.0",
  errorMessage: () => undefined,
  errorDetails: () => undefined,
  isConnected: () => true,
  profileData: () => null,
  providerUsage: () => undefined,
  providerUsageLoading: () => false,
  providerUsageError: () => undefined,
  requestProviderUsage: () => undefined,
  refreshProviderUsage: () => undefined,
  deviceAuth: () => ({ status: "idle" as const }),
  startLogin: () => undefined,
  goToLogin: () => undefined,
  vscodeLanguage: () => "en",
  languageOverride: () => undefined,
  workspaceDirectory: () => "/project",
  gitInstalled: () => true,
}