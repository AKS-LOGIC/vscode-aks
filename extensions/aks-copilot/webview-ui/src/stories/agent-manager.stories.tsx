/** @jsxImportSource solid-js */
/**
 * Stories for Agent Manager components:
 * FileTree, DiffPanel, FullScreenDiffView, WorktreeItem, TabBar
 */

import type { Meta, StoryObj } from "storybook-solidjs-vite"
import { StoryProviders, defaultMockData, mockSessionValue, t } from "./StoryProviders"
import { FileTree } from "../../diff-viewer/FileTree"
import { DiffPanel } from "../../agent-manager/DiffPanel"
import { DiffPanelCache } from "../../agent-manager/DiffPanelCache"
import { createReviewComposers } from "../../agent-manager/review-composers"
import { FullScreenDiffView } from "../../diff-viewer/FullScreenDiffView"
import { WorktreeItem } from "../../agent-manager/WorktreeItem"
import { createIntro } from "../../agent-manager/intro/AgentManagerIntro"
import { SessionTab } from "../components/chat/SessionTab"
import { ChatView } from "../components/chat/ChatView"
import { registerVscodeToolOverrides } from "../components/chat/VscodeToolOverrides"
import { SessionContext, useSession } from "../context/session"
import { ServerContext } from "../context/server"
import { WorktreeModeProvider } from "../context/worktree-mode"
import { SidebarSearchMenu } from "../../agent-manager/SidebarSearchMenu"
import { SidebarToggleButton } from "../../agent-manager/SidebarToggleButton"
import { SideTerminalPanel, createTerminalState } from "../../agent-manager/terminal"
import { LOCAL } from "../../agent-manager/navigate"
import type { SidebarSearchItem } from "../../agent-manager/sidebar-search"
import { Button } from "@aks-copilot/ui/button"
import { IconButton } from "@aks-copilot/ui/icon-button"
import { Icon } from "@aks-copilot/ui/icon"
import { TooltipKeybind } from "@aks-copilot/ui/tooltip"
import { ContextMenu } from "@aks-copilot/ui/context-menu"
import { ThinkingSelectorBase } from "../components/shared/ThinkingSelector"
import { DeferredPopover } from "../components/shared/DeferredPopover"
import { ProjectSelect } from "../../agent-manager/ProjectSelect"
import { PRComments } from "../../agent-manager/pr/PRComments"
import { PRConversation } from "../../agent-manager/pr/PRConversation"
import { PRPanel } from "../../agent-manager/pr/PRPanel"
import { PRReviewers } from "../../agent-manager/pr/PRReviewers"
import type { PRComment, PRReviewer, PRTimelineItem } from "../../../src/webview-shared/pr-types.ts"
import { For, createSignal, onCleanup, onMount, type JSX } from "solid-js"
import type {
  AgentProjectSnapshot,
  WorktreeFileDiff,
  WorktreeState,
  WorktreeGitStats,
  PRStatus,
} from "../types/messages"
import type { ReviewComment } from "../../diff-viewer/review-comments"
import { createModeRouter } from "../../agent-manager/mode-router"
import "../../agent-manager/agent-manager.css"
import "../../agent-manager/agent-manager-review.css"
import "../../agent-manager/pr/pr-panel.css"

// ---------------------------------------------------------------------------
// Multi-project sidebar
// ---------------------------------------------------------------------------

import { ProjectList } from "../../agent-manager/ProjectList"
import type { AgentManagerStateMessage, LocalGitStats, ProjectSessionInfo } from "../types/messages"


// ---------------------------------------------------------------------------
// Meta
// ---------------------------------------------------------------------------

const meta: Meta = {
  title: "AgentManager",
  parameters: { layout: "padded" },
}
export default meta
export { Introduction, IntroductionSkipped, ReadableChat1280, ReadableChat420, FileTreeWithChanges, FileTreeEmpty, FileTreeVirtualizedLarge, DiffPanelWithDiffs, DiffPanelScrollUp, DiffPanelCachedWorktreeSwitch } from "./agent-manager/stories-1"
export { DiffPanelViewportLoading, DiffPanelInterruptedLoading, InlineDiffBulkActionExpandAllButton, InlineDiffBulkActionCollapseAllButton, FullScreenDiffBulkActionExpandAllButton, FullScreenDiffBulkActionCollapseAllButton } from "./agent-manager/stories-2"
export { FullScreenDiffWithChanges, FullScreenDiffWithCollapsedContext, FullScreenDiffAgentEditScroll, WorktreeActivityStates, WorktreeActivityStatesActive, SessionTabActivityStates, WorktreeItemDefault, WorktreeItemActive, WorktreeItemPendingDelete, WorktreeItemBusy } from "./agent-manager/stories-3"
export { WorktreeItemStale, WorktreeItemWithStats, PRBadgeApproved, PRBadgePending, PRBadgeChangesRequested, PRBadgeChecksFailing, PRBadgeChecksPending, PRBadgeDraft, PRBadgeMerged, PRBadgeClosed, PRBadgeNoReview, PRBadgeUnresolved, PRBadgeUnresolved200, PRBadgeApprovedChecksFailing } from "./agent-manager/stories-4"
export { WorktreeItemGrouped, TabBarMultipleTabs, TabBarWithReviewTab, TabBarSingleTab, TabBarFullContext, SideTerminalPanelEmpty } from "./agent-manager/stories-5"
export { SideTerminalPanelTabs, NewWorktreeVariantDropdown1280, NewWorktreeProjectDropdown, SidebarSearchOpen } from "./agent-manager/stories-6"
export { MultiProjectSidebar, MultiProjectSidebarScrolled, MultiProjectSidebar200, PRPanelReviewers, PRPanelComments, PRPanelComments200, PRPanelOverview, PRPanelConversation, PRPanelSummary, DiffPanelWithPRThreads, FullScreenDiffWithPRThreads } from "./agent-manager/stories-7"
