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
import { basePR } from "./helpers-2"


// ---------------------------------------------------------------------------
// PR panel — review comments
// ---------------------------------------------------------------------------

export const prComments: NonNullable<PRStatus["comments"]> = {
  total: 4,
  unresolved: 2,
  comments: [
    {
      id: "PRRC_1",
      threadId: "PRRT_1",
      author: "octocat",
      body: "This throws when `gh` is missing. Can we guard it and fall back to the cached status?",
      file: "packages/aks-copilot-vscode/src/agent-manager/gh.ts",
      line: 42,
      url: "https://github.com/org/repo/pull/8594#discussion_r1",
      resolved: false,
      outdated: false,
      createdAt: Date.now() - 5 * 60 * 1000,
      diffHunk:
        '@@ -39,7 +39,7 @@ export function execGhRead(args: string[]) {\n-  return execWithShellEnv("gh", args, options)\n+  return execWithShellEnv("gh", args, { ...options, env: env(options) })',
      side: "additions",
      reactions: [{ content: "THUMBS_UP", count: 2, viewerHasReacted: false }],
      preview: {
        patch:
          '@@ -40,6 +40,6 @@\n   const options = { timeout: 5000 }\n   const result = await\n-    execWithShellEnv("gh", args, options)\n+    execWithShellEnv("gh", args, { ...options, env: env(options) })\n   return result\n }\n ',
        line: 42,
        side: "additions",
        base: "b".repeat(40),
        head: "a".repeat(40),
        top: true,
        bottom: true,
      },
      replies: [
        {
          id: "PRRC_1_REPLY",
          author: "hubot",
          body: "Agreed. A guard plus a log line is enough here.",
          createdAt: Date.now() - 4 * 60 * 1000,
          reactions: [{ content: "HEART", count: 1, viewerHasReacted: false }],
        },
      ],
    },
    {
      id: "PRRC_2",
      threadId: "PRRT_2",
      author: "hubot",
      body: "The timeout should be a constant so the poller and the mutation cannot drift apart.",
      file: "packages/aks-copilot-vscode/src/agent-manager/pr/PRActions.ts",
      line: 8,
      url: "https://github.com/org/repo/pull/8594#discussion_r2",
      resolved: false,
      outdated: true,
    },
    {
      id: "PRRC_3",
      threadId: "PRRT_3",
      author: "octocat",
      body: "nit: rename this variable to `threads`.\n\nIt reads better next to the loop below.",
      file: "packages/aks-copilot-vscode/src/agent-manager/pr/am-pr-utils.ts",
      line: 71,
      url: "https://github.com/org/repo/pull/8594#discussion_r3",
      resolved: true,
      outdated: false,
    },
    {
      id: "PRRC_4",
      threadId: "PRRT_4",
      author: "hubot",
      body: "Good catch, fixed in a9f21c3.",
      file: "packages/aks-copilot-vscode/webview-ui/agent-manager/pr/PRComments.tsx",
      line: 118,
      url: "https://github.com/org/repo/pull/8594#discussion_r4",
      resolved: true,
      outdated: false,
    },
  ],
}

export const prReviewers: PRReviewer[] = [
  { login: "marius-aks-copilot", state: "approved" },
  { login: "reviewer-changes", state: "changes_requested" },
  { login: "reviewer-comment", state: "commented" },
  { login: "reviewer-pending", state: "pending" },
]

export const prPanelStatus: PRStatus = {
  number: 13945,
  title: "fix(cli): prevent snapshot progress session hangs",
  url: "https://github.com/org/repo/pull/13945",
  state: "open",
  review: "pending",
  checks: {
    status: "success",
    total: 3,
    passed: 3,
    failed: 0,
    pending: 0,
    checks: [
      { name: "aks-copilot Review", status: "success", duration: "2m 41s" },
      { name: "build", status: "success", duration: "1m 12s" },
      { name: "test", status: "success", duration: "4m 03s" },
    ],
  },
  reviewers: [{ login: "octocat", state: "pending" }],
  comments: prComments,
  additions: 219,
  deletions: 6,
  files: 9,
  body: [
    "## What Problem This Solves",
    "",
    "Snapshot initialization could remain visible after a mid-session snapshot operation, and an interrupted progress part could be replayed into the next provider request.",
    "",
    "## Why This Change Was Made",
    "",
    "- Preserve the project Effect context for delayed snapshot progress updates and cleanup.",
    "- Skip snapshot lock acquisition when snapshots are disabled.",
    "",
    "## Evidence",
    "",
    "- 39 focused snapshot, history, and fork regression tests pass.",
  ].join("\n"),
}

export const prConversation: PRTimelineItem[] = [
  {
    kind: "commit",
    id: "commit-1",
    sha: "a".repeat(40),
    short: "a9f21c3",
    message: "Guard the missing gh fallback",
    author: "octocat",
    createdAt: Date.now() - 50 * 60 * 1000,
    url: "https://github.com/org/repo/commit/a9f21c3",
  },
  {
    kind: "commit",
    id: "commit-2",
    sha: "b".repeat(40),
    short: "b7d4e12",
    message: "Add a regression test for the cached status",
    author: "octocat",
    createdAt: Date.now() - 45 * 60 * 1000,
    url: "https://github.com/org/repo/commit/b7d4e12",
  },
  {
    kind: "event",
    event: "force_pushed",
    id: "force-push-1",
    actor: "octocat",
    detail: "a9f21c3 to b7d4e12",
    createdAt: Date.now() - 40 * 60 * 1000,
  },
  {
    kind: "review",
    id: "review-1",
    author: "hubot",
    body: "",
    state: "approved",
    createdAt: Date.now() - 30 * 60 * 1000,
  },
  {
    id: "conversation-1",
    kind: "issue",
    author: "octocat",
    body: "Thanks, this also covers the empty response case.",
    createdAt: Date.now() - 20 * 60 * 1000,
  },
  {
    kind: "event",
    event: "merged",
    id: "merged-1",
    actor: "hubot",
    detail: "main",
    createdAt: Date.now() - 10 * 60 * 1000,
  },
]

export const summaryPR: PRStatus = {
  ...basePR,
  review: "changes_requested",
  checks: {
    status: "failure",
    total: 5,
    passed: 3,
    failed: 2,
    pending: 0,
    checks: [
      { name: "Typecheck", status: "failure", url: "https://github.com/org/repo/actions/runs/100/job/200" },
      { name: "Tests", status: "failure" },
      { name: "Lint", status: "success" },
      { name: "Build", status: "success" },
      { name: "Docs", status: "success" },
    ],
  },
  comments: prComments,
  conversation: [
    {
      id: "IC_1",
      author: "octocat",
      body: "Ship it once CI is green.",
      createdAt: Date.now() - 60_000,
      isBot: false,
    },
  ],
}