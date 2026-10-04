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
import { defaultProps, baseStats, basePR, noop } from "./helpers-2"
type Story = StoryObj


export const WorktreeItemStale: Story = {
  name: "WorktreeItem — stale",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ width: "200px" }}>
        <WorktreeItem {...defaultProps} stale />
      </div>
    </StoryProviders>
  ),
}

export const WorktreeItemWithStats: Story = {
  name: "WorktreeItem — with git stats",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ width: "200px" }}>
        <WorktreeItem {...defaultProps} stats={baseStats} />
      </div>
    </StoryProviders>
  ),
}

// ---------------------------------------------------------------------------
// WorktreeItem — PR badge stories
// ---------------------------------------------------------------------------

export const PRBadgeApproved: Story = {
  name: "PR Badge — approved + checks pass",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ width: "200px" }}>
        <WorktreeItem {...defaultProps} stats={baseStats} pr={{ ...basePR, review: "approved" }} />
      </div>
    </StoryProviders>
  ),
}

export const PRBadgePending: Story = {
  name: "PR Badge — pending review",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ width: "200px" }}>
        <WorktreeItem {...defaultProps} stats={baseStats} pr={{ ...basePR, review: "pending" }} />
      </div>
    </StoryProviders>
  ),
}

export const PRBadgeChangesRequested: Story = {
  name: "PR Badge — changes requested",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ width: "200px" }}>
        <WorktreeItem {...defaultProps} stats={baseStats} pr={{ ...basePR, review: "changes_requested" }} />
      </div>
    </StoryProviders>
  ),
}

export const PRBadgeChecksFailing: Story = {
  name: "PR Badge — checks failing",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ width: "200px" }}>
        <WorktreeItem
          {...defaultProps}
          stats={baseStats}
          pr={{ ...basePR, checks: { ...basePR.checks, status: "failure", passed: 3, failed: 2 } }}
        />
      </div>
    </StoryProviders>
  ),
}

export const PRBadgeChecksPending: Story = {
  name: "PR Badge — checks pending",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ width: "200px" }}>
        <WorktreeItem
          {...defaultProps}
          stats={baseStats}
          pr={{ ...basePR, checks: { ...basePR.checks, status: "pending", passed: 2, pending: 3 } }}
        />
      </div>
    </StoryProviders>
  ),
}

export const PRBadgeDraft: Story = {
  name: "PR Badge — draft",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ width: "200px" }}>
        <WorktreeItem {...defaultProps} stats={baseStats} pr={{ ...basePR, state: "draft" }} />
      </div>
    </StoryProviders>
  ),
}

export const PRBadgeMerged: Story = {
  name: "PR Badge — merged",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ width: "200px" }}>
        <WorktreeItem {...defaultProps} stats={baseStats} pr={{ ...basePR, state: "merged" }} />
      </div>
    </StoryProviders>
  ),
}

export const PRBadgeClosed: Story = {
  name: "PR Badge — closed",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ width: "200px" }}>
        <WorktreeItem {...defaultProps} stats={baseStats} pr={{ ...basePR, state: "closed" }} />
      </div>
    </StoryProviders>
  ),
}

export const PRBadgeNoReview: Story = {
  name: "PR Badge — open, no review decision",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ width: "200px" }}>
        <WorktreeItem {...defaultProps} stats={baseStats} pr={basePR} />
      </div>
    </StoryProviders>
  ),
}

export const PRBadgeUnresolved: Story = {
  name: "PR Badge - unresolved review threads",
  render: () => (
    <StoryProviders noPadding>
      <WorktreeItem
        {...defaultProps}
        label="Cache change badge file reads"
        subtitle="fix/change-badge-reads"
        stats={baseStats}
        active
        pr={{ ...basePR, unresolvedThreads: 3 }}
        onOpenComments={noop}
      />
      <WorktreeItem
        {...defaultProps}
        label="Update authentication"
        subtitle="feat/authentication"
        stats={baseStats}
        pr={{ ...basePR, number: 8595, review: "approved", unresolvedThreads: 12 }}
        onOpenComments={noop}
      />
      <WorktreeItem
        {...defaultProps}
        label="Improve settings"
        subtitle="feat/settings"
        stats={baseStats}
        pr={{ ...basePR, number: 8596, state: "draft", unresolvedThreads: 1 }}
        onOpenComments={noop}
      />
      <WorktreeItem
        {...defaultProps}
        label="All feedback resolved"
        subtitle="fix/resolved-feedback"
        stats={baseStats}
        pr={{ ...basePR, number: 8597, unresolvedThreads: 0 }}
      />
    </StoryProviders>
  ),
}

export const PRBadgeUnresolved200: Story = {
  ...PRBadgeUnresolved,
  name: "PR Badge - unresolved review threads, narrow",
}

export const PRBadgeApprovedChecksFailing: Story = {
  name: "PR Badge — approved but checks failing",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ width: "200px" }}>
        <WorktreeItem
          {...defaultProps}
          stats={baseStats}
          pr={{ ...basePR, review: "approved", checks: { ...basePR.checks, status: "failure", passed: 3, failed: 2 } }}
        />
      </div>
    </StoryProviders>
  ),
}