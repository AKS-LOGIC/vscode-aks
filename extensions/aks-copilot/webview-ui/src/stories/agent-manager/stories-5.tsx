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
import { baseWorktree, defaultProps, MockTabLeading, MockTab, MockTabAdd, MockDiffToggle, MockReviewTab } from "./helpers-2"
import { MockFullContextActions } from "./helpers-3"
type Story = StoryObj


// ---------------------------------------------------------------------------
// WorktreeItem — grouped
// ---------------------------------------------------------------------------

export const WorktreeItemGrouped: Story = {
  name: "WorktreeItem — grouped (3 versions)",
  render: () => {
    const group: WorktreeState[] = [
      { ...baseWorktree, id: "wt-g1", branch: "feat/v1", groupId: "g1" },
      { ...baseWorktree, id: "wt-g2", branch: "feat/v2", groupId: "g1" },
      { ...baseWorktree, id: "wt-g3", branch: "feat/v3", groupId: "g1" },
    ]
    return (
      <StoryProviders noPadding>
        <div style={{ width: "200px" }}>
          <WorktreeItem
            {...defaultProps}
            worktree={group[0]}
            label="feat/v1"
            grouped
            groupStart
            groupEnd={false}
            groupSize={3}
            shortcut={2}
          />
          <WorktreeItem
            {...defaultProps}
            worktree={group[1]}
            label="feat/v2"
            grouped
            groupStart={false}
            groupEnd={false}
            groupSize={0}
            shortcut={3}
          />
          <WorktreeItem
            {...defaultProps}
            worktree={group[2]}
            label="feat/v3"
            grouped
            groupStart={false}
            groupEnd
            groupSize={0}
            shortcut={4}
          />
        </div>
      </StoryProviders>
    )
  },
}

export const TabBarMultipleTabs: Story = {
  name: "TabBar — multiple tabs with active",
  render: () => (
    <StoryProviders noPadding>
      <div class="am-tab-bar">
        <MockTabLeading />
        <div class="am-tab-scroll-area">
          <div class="am-tab-list-wrap">
            <div class="am-tab-list" style={{ "--tab-count": "3" } as JSX.CSSProperties}>
              <MockTab title="Implement auth" active />
              <MockTab title="Fix button styles" />
              <MockTab title="Add unit tests" />
            </div>
          </div>
        </div>
        <MockTabAdd />
        <div class="am-tab-actions">
          <MockDiffToggle files="4f" additions="+32" deletions="−8" />
          <IconButton icon="console" size="small" variant="ghost" label="Terminal" />
        </div>
      </div>
    </StoryProviders>
  ),
}

export const TabBarWithReviewTab: Story = {
  name: "TabBar — with review tab",
  render: () => (
    <StoryProviders noPadding>
      <div class="am-tab-bar">
        <MockTabLeading />
        <div class="am-tab-scroll-area">
          <div class="am-tab-list-wrap">
            <div class="am-tab-list" style={{ "--tab-count": "2" } as JSX.CSSProperties}>
              <MockTab title="Implement auth" />
              <MockReviewTab active />
            </div>
          </div>
        </div>
        <MockTabAdd />
        <div class="am-tab-actions">
          <IconButton icon="console" size="small" variant="ghost" label="Terminal" />
        </div>
      </div>
    </StoryProviders>
  ),
}

export const TabBarSingleTab: Story = {
  name: "TabBar — single active tab",
  render: () => (
    <StoryProviders noPadding>
      <div class="am-tab-bar">
        <MockTabLeading />
        <div class="am-tab-scroll-area">
          <div class="am-tab-list-wrap">
            <div class="am-tab-list" style={{ "--tab-count": "1" } as JSX.CSSProperties}>
              <MockTab title="PR #6966 worktree checkout" active />
            </div>
          </div>
        </div>
        <MockTabAdd />
        <div class="am-tab-actions">
          <MockDiffToggle files="188f" additions="+23625" deletions="−359" />
          <IconButton icon="console" size="small" variant="ghost" label="Terminal" />
        </div>
      </div>
    </StoryProviders>
  ),
}

export const TabBarFullContext: Story = {
  name: "TabBar — all optional context actions",
  render: () => (
    <StoryProviders noPadding>
      <div class="am-tab-bar">
        <MockTabLeading />
        <div class="am-tab-scroll-area">
          <div class="am-tab-list-wrap">
            <div class="am-tab-list" style={{ "--tab-count": "1" } as JSX.CSSProperties}>
              <MockTab title="Full context" active />
            </div>
          </div>
        </div>
        <MockTabAdd />
        <MockFullContextActions />
      </div>
    </StoryProviders>
  ),
}

// Side terminal panel inside the real inspector host chain, empty state —
// no live PTY, so the start affordance renders. The tab strip header keeps
// the .am-diff-header height so the a11y/screenshot baseline also guards
// the alignment against the diff panel chrome.
export const SideTerminalPanelEmpty: Story = {
  name: "Side terminal panel — empty",
  render: () => {
    const state = createTerminalState(() => LOCAL)
    return (
      <StoryProviders noPadding>
        <div class="am-detail-stack" style={{ height: "420px" }}>
          <div class="am-detail-content am-detail-split">
            <div class="am-main-pane" style={{ padding: "24px", color: "var(--text-weak)" }}>
              Agent session stays visible beside the terminal.
            </div>
            <div class="am-diff-resize" style={{ width: "320px" }}>
              <div class="am-diff-panel-wrapper">
                <SideTerminalPanel
                  state={state}
                  contextKey={() => LOCAL}
                  visible={() => true}
                  nextKeybind="⌘⇧]"
                  closeKeybind="⌘W"
                  onFocusPrompt={() => undefined}
                  onSelect={() => undefined}
                  onClose={() => undefined}
                  onCloseOthers={() => undefined}
                  onStart={() => undefined}
                  onStop={() => undefined}
                />
              </div>
            </div>
          </div>
        </div>
      </StoryProviders>
    )
  },
}