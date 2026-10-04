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
import { context } from "./helpers-1"
import { baseWorktree } from "./helpers-2"
import { renderProjectSidebar } from "./helpers-4"
import { prReviewers, prComments, prPanelStatus, prConversation, summaryPR } from "./helpers-5"
import { RemoteReviewStory } from "./helpers-6"
type Story = StoryObj


export const MultiProjectSidebar: Story = {
  name: "Project List — two expanded projects with restored controls",
  render: () => renderProjectSidebar(280),
}

export const MultiProjectSidebarScrolled: Story = {
  ...MultiProjectSidebar,
  name: "Project List — scrolled with pinned project row",
  play: (context: { canvasElement: HTMLElement }) => {
    const list = context.canvasElement.querySelector<HTMLElement>(".am-projects-list")
    if (list) list.scrollTop = 360
  },
}

export const MultiProjectSidebar200: Story = {
  name: "Project List - minimum sidebar width",
  parameters: { layout: "fullscreen" },
  render: () => renderProjectSidebar(200),
}

export const PRPanelReviewers: Story = {
  name: "PR panel — reviewers",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ background: "var(--vscode-editor-background)", width: "320px" }}>
        <PRReviewers reviewers={prReviewers} />
      </div>
    </StoryProviders>
  ),
}

export const PRPanelComments: Story = {
  name: "PR panel — review comments",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ background: "var(--vscode-editor-background)" }}>
        <PRComments
          comments={prComments}
          worktreeId="wt-a1"
          prNumber={8594}
          prUrl="https://github.com/org/repo/pull/8594"
          onOpenFile={() => {}}
          onOpenDiff={() => {}}
          onOpenUrl={() => {}}
        />
      </div>
    </StoryProviders>
  ),
}

export const PRPanelComments200: Story = {
  name: "PR panel — review comments (narrow)",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ background: "var(--vscode-editor-background)" }}>
        <PRComments
          comments={prComments}
          worktreeId="wt-a1"
          prNumber={8594}
          prUrl="https://github.com/org/repo/pull/8594"
          onOpenFile={() => {}}
          onOpenDiff={() => {}}
          onOpenUrl={() => {}}
        />
      </div>
    </StoryProviders>
  ),
}

export const PRPanelOverview: Story = {
  name: "PR panel — overview layout",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ height: "700px", background: "var(--vscode-sideBar-background)" }}>
        <PRPanel
          pr={prPanelStatus}
          worktree={{ ...baseWorktree, branch: "fix-snapshot-initialization-hang" }}
          worktreeId="wt-a1"
          onClose={() => {}}
          onRefresh={() => {}}
          onOpenExternal={() => {}}
        />
      </div>
    </StoryProviders>
  ),
}

export const PRPanelConversation: Story = {
  name: "PR panel — conversation timeline",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ background: "var(--vscode-editor-background)" }}>
        <PRConversation
          prNumber={8594}
          prUrl="https://github.com/org/repo/pull/8594"
          worktreeId="wt-a1"
          description={
            "Replaces the separate comments and reviews queries with the GitHub timeline.\n\nCommits, force pushes, merges, and reviews now read in the order they happened."
          }
          author="octocat"
          createdAt={Date.now() - 60 * 60 * 1000}
          items={prConversation}
          onOpenUrl={() => {}}
        />
      </div>
    </StoryProviders>
  ),
}

export const PRPanelSummary: Story = {
  name: "PR panel — header and summary",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ background: "var(--vscode-editor-background)", height: "680px" }}>
        <PRPanel
          pr={summaryPR}
          worktreeId="wt-a1"
          onClose={() => {}}
          onRefresh={() => {}}
          onOpenExternal={() => {}}
          onOpenFile={() => {}}
          onOpenDiff={() => {}}
          onOpenUrl={() => {}}
        />
      </div>
    </StoryProviders>
  ),
}

export const DiffPanelWithPRThreads: Story = {
  name: "DiffPanel - remote PR threads",
  render: () => <RemoteReviewStory />,
}

export const FullScreenDiffWithPRThreads: Story = {
  name: "FullScreenDiffView - remote PR threads",
  render: () => <RemoteReviewStory full />,
}