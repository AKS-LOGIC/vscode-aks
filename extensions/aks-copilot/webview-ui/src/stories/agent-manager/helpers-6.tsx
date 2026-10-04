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
import { tail } from "./helpers-1"


export const remoteThreads: PRComment[] = [
  {
    id: "remote-addition",
    threadId: "thread-addition",
    author: "aks-copilot-bot",
    body: "Keep this value stable while the request is in progress.\n\nThe caller uses `target` to restore the previous selection.",
    file: tail.file,
    line: 1,
    side: "additions",
    resolved: false,
    outdated: false,
    diffHunk: "@@ -1 +1 @@\n-const target = 'before'\n+const target = 'after'",
    replies: [{ author: "hubot", body: "Agreed. The loading state should not clear the selection." }],
  },
  {
    id: "remote-deletion",
    threadId: "thread-deletion",
    author: "hubot",
    body: "Does the fallback still use the previous value?",
    file: tail.file,
    line: 1,
    side: "deletions",
    resolved: true,
    outdated: false,
    diffHunk: "@@ -1 +1 @@\n-const target = 'before'",
  },
  {
    id: "remote-outdated",
    threadId: "thread-outdated",
    author: "octocat",
    body: "This file has since been removed. Keep the original context available for the discussion.",
    file: "src/removed.ts",
    line: 2,
    side: "additions",
    resolved: false,
    outdated: true,
    diffHunk: "@@ -1,2 +1,2 @@\n export const state = {\n+  ready: true",
  },
]

export function RemoteReviewStory(props: { full?: boolean }) {
  const Panel = props.full ? FullScreenDiffView : DiffPanel
  const [style, setStyle] = createSignal<"unified" | "split">("unified")
  const [comments, setComments] = createSignal<ReviewComment[]>([
    {
      id: "review-note",
      file: tail.file,
      side: "additions",
      line: 1,
      comment: "Keep this local note separate from the PR discussion.",
      selectedText: "const target = 'after'",
    },
  ])
  return (
    <StoryProviders noPadding>
      <div style={{ height: "700px", display: "flex", "flex-direction": "column" }}>
        <Panel
          diffs={[tail]}
          loading={false}
          sessionKey={props.full ? "remote-review-full" : "remote-review-inline"}
          diffStyle={style()}
          onDiffStyleChange={setStyle}
          remoteComments={remoteThreads}
          comments={comments()}
          onCommentsChange={setComments}
          onClose={() => {}}
          onOpenFile={() => {}}
        />
      </div>
    </StoryProviders>
  )
}