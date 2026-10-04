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
import { chatSessionID, chatMessages, chatParts, chatData, chatServer } from "./helpers-1"


export function renderChat() {
  const session = {
    ...mockSessionValue({ id: chatSessionID, status: "idle", closeReason: "completed" }),
    messages: () => chatMessages,
    visibleMessages: () => chatMessages,
    userMessages: () => chatMessages.filter((message) => message.role === "user"),
    getParts: (id: string) => chatParts[id as keyof typeof chatParts] ?? [],
    worktreeStats: () => ({ files: 3, additions: 32, deletions: 8 }),
  }
  return (
    <StoryProviders data={chatData} sessionID={chatSessionID} status="idle" noPadding>
      <ServerContext.Provider value={chatServer}>
        <SessionContext.Provider value={session as any}>
          <WorktreeModeProvider>
            <div class="am-chat-wrapper" style={{ height: "100vh" }}>
              <ChatView onForkSession={() => undefined} />
            </div>
          </WorktreeModeProvider>
        </SessionContext.Provider>
      </ServerContext.Provider>
    </StoryProviders>
  )
}

export const buttonFixtureStyle: JSX.CSSProperties = {
  display: "inline-flex",
  "align-items": "center",
  gap: "10px",
  padding: "8px",
  background: "var(--surface-base)",
  border: "1px solid var(--border-weak-base)",
  "border-radius": "6px",
}

export const buttonFixtureLabelStyle: JSX.CSSProperties = {
  color: "var(--text-weak)",
  "font-size": "var(--font-size-small)",
}

// ---------------------------------------------------------------------------
// WorktreeItem — shared mock helpers
// ---------------------------------------------------------------------------

export const noop = () => {}

export const baseWorktree: WorktreeState = {
  id: "wt-abc123",
  branch: "feat/inline-delete",
  path: "/tmp/worktrees/feat-inline-delete",
  parentBranch: "main",
  remote: "origin",
  createdAt: new Date(Date.now() - 3600_000).toISOString(),
}

export const baseStats: WorktreeGitStats = {
  worktreeId: "wt-abc123",
  files: 4,
  additions: 32,
  deletions: 8,
  ahead: 2,
  behind: 0,
}

export const defaultProps = {
  worktree: baseWorktree,
  label: "feat/inline-delete",
  active: false,
  pendingDelete: false,
  busy: false,
  activity: "idle" as const,
  stale: false,
  shortcut: 2,
  sessions: 1,
  grouped: false,
  groupStart: false,
  groupEnd: false,
  groupSize: 0,
  renaming: false,
  renameValue: "",
  closeKeybind: "⌘⇧W",
  openKeybind: "⌘⇧O",
  onClick: noop,
  onDelete: noop,
  onStartRename: noop,
  onRenameInput: noop,
  onCommitRename: noop,
  onCancelRename: noop,
  onRemoveStale: noop,
  onCopyPath: noop,
  onOpen: noop,
}

// ---------------------------------------------------------------------------
// WorktreeItem stories
// ---------------------------------------------------------------------------

export const activityStates = [
  ["busy", "Running"],
  ["waiting", "Needs input"],
  ["done", "Completed"],
  ["retry", "Retrying"],
  ["error", "Error"],
  ["idle", "Idle"],
] as const

// ---------------------------------------------------------------------------
// PR badge mock helpers
// ---------------------------------------------------------------------------

export const basePR: PRStatus = {
  number: 8594,
  title: "feat: add inline delete",
  url: "https://github.com/org/repo/pull/8594",
  state: "open",
  review: null,
  checks: { status: "success", total: 5, passed: 5, failed: 0, pending: 0, checks: [] },
  reviewers: [],
  additions: 978,
  deletions: 202,
  files: 12,
}

// ---------------------------------------------------------------------------
// TabBar — renders tab bar structure matching SortableTab / SortableReviewTab
// DOM to verify the tooltip-trigger height chain is correct.
// ---------------------------------------------------------------------------

/**
 * Mock tab matching the real SortableTab DOM:
 *   .am-tab-sortable > [context-menu-trigger] > [tooltip-trigger] > .am-tab
 */
export const MockTab = (props: { title: string; active?: boolean }) => (
  <div class="am-tab-sortable">
    <ContextMenu>
      <ContextMenu.Trigger as="div" style={{ display: "contents" }}>
        <TooltipKeybind title={props.title} keybind="⌘1" placement="bottom" inactive={props.active}>
          <div class={`am-tab ${props.active ? "am-tab-active" : ""}`}>
            <span class="am-tab-label">{props.title}</span>
            <TooltipKeybind title="Close" keybind="⌘W" placement="bottom" class="am-tab-close-wrap">
              <IconButton icon="close-small" size="small" variant="ghost" label="Close" class="am-tab-close" />
            </TooltipKeybind>
          </div>
        </TooltipKeybind>
      </ContextMenu.Trigger>
    </ContextMenu>
  </div>
)

/** Mock review tab matching SortableReviewTab DOM (no ContextMenu wrapper). */
export const MockReviewTab = (props: { active?: boolean }) => (
  <div class="am-tab-sortable">
    <TooltipKeybind title="Toggle review" keybind="⌘⇧R" placement="bottom" inactive={props.active}>
      <div class={`am-tab am-tab-review ${props.active ? "am-tab-active" : ""}`}>
        <span class="am-tab-icon">
          <Icon name="layers" size="small" />
        </span>
        <span class="am-tab-label">Review</span>
        <TooltipKeybind title="Close" keybind="⌘W" placement="bottom" class="am-tab-close-wrap">
          <IconButton icon="close-small" size="small" variant="ghost" label="Close" class="am-tab-close" />
        </TooltipKeybind>
      </div>
    </TooltipKeybind>
  </div>
)

export const MockTabLeading = () => (
  <div class="am-tab-leading">
    <SidebarToggleButton collapsed={false} onClick={() => {}} />
  </div>
)

export const MockTabAdd = () => (
  <div class="am-tab-add-wrap">
    <div class="am-tab-add-separator" />
    <div class="am-split-button am-tab-add-split">
      <TooltipKeybind title="New session" keybind="⌘T" placement="bottom">
        <IconButton icon="plus" size="small" variant="ghost" label="New session" class="am-tab-add" />
      </TooltipKeybind>
    </div>
  </div>
)

export const MockDiffToggle = (props: { files: string; additions: string; deletions: string; active?: boolean }) => (
  <IconButton
    icon="layers"
    size="small"
    variant="ghost"
    class="am-diff-toggle-btn"
    aria-label="Toggle diff"
    aria-pressed={props.active ?? false}
  >
    <span class="am-diff-toggle-stats">
      <span class="am-stat-files">{props.files}</span>
      <span class="am-stat-additions">{props.additions}</span>
      <span class="am-stat-deletions">{props.deletions}</span>
    </span>
  </IconButton>
)