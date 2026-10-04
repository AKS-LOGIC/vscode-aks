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
import { MockDiffToggle } from "./helpers-2"


export const MockFullContextActions = () => (
  <div class="am-tab-actions">
    <span class="am-tab-session-panels">
      <TooltipKeybind title="Documents" keybind="" placement="bottom">
        <IconButton icon="book-open-check" size="small" variant="ghost" label="Documents" />
      </TooltipKeybind>
      <TooltipKeybind title="Subagents" keybind="" placement="bottom">
        <IconButton icon="task" size="small" variant="ghost" label="Subagents" />
      </TooltipKeybind>
      <span class="am-tab-actions-separator" />
    </span>
    <TooltipKeybind title="Toggle diff" keybind="" placement="bottom">
      <MockDiffToggle files="4f" additions="+32" deletions="−8" />
    </TooltipKeybind>
    <TooltipKeybind title="Pull request" keybind="" placement="bottom">
      <IconButton icon="pull-request" size="small" variant="ghost" label="Pull request" />
    </TooltipKeybind>
    <TooltipKeybind title="Apply selected worktree changes to local branch" keybind="" placement="bottom">
      <IconButton
        icon="check"
        size="small"
        variant="ghost"
        aria-label="Apply selected worktree changes to local branch"
      />
    </TooltipKeybind>
    <TooltipKeybind title="Open this worktree in VS Code" keybind="" placement="bottom">
      <IconButton icon="folder" size="small" variant="ghost" aria-label="Open this worktree in VS Code" />
    </TooltipKeybind>
    <TooltipKeybind title="Browser" keybind="" placement="bottom">
      <IconButton icon="globe" size="small" variant="ghost" label="Browser" />
    </TooltipKeybind>
    <span class="am-split-button">
      <TooltipKeybind title="Run" keybind="⌘R" placement="bottom">
        <IconButton size="small" variant="ghost" icon="play" aria-label="Run" />
      </TooltipKeybind>
      <TooltipKeybind title="Run options" keybind="" placement="bottom">
        <IconButton icon="chevron-down" size="small" variant="ghost" aria-label="Run options" class="am-split-arrow" />
      </TooltipKeybind>
    </span>
    <div class="am-split-button">
      <TooltipKeybind title="Open Terminal" keybind="" placement="bottom">
        <IconButton icon="console" size="small" variant="ghost" label="Open Terminal" />
      </TooltipKeybind>
      <IconButton
        icon="chevron-down"
        size="small"
        variant="ghost"
        aria-label="Choose terminal destination"
        class="am-split-arrow"
      />
    </div>
  </div>
)

// ---------------------------------------------------------------------------
// NewWorktreeDialog — inline selector popovers must escape the dialog scroll
// containers. Regression: the reasoning-variant and mode pickers were clipped
// by .am-nv-dialog-content (overflow-y: auto) and .am-prompt-input-container
// (overflow: hidden) because the overflow escape hatch only covered the model
// picker. This fixture reproduces the real clipping chain (same CSS classes +
// the real inline ThinkingSelectorBase with portal={false}) so a screenshot
// baseline catches any future regression. Rendered inline (no dialog portal)
// because the visual-regression harness screenshots #storybook-root.
// ---------------------------------------------------------------------------

export const VariantPickerOpener = () => {
  let frame = 0
  let attempts = 0
  const open = () => {
    if (document.querySelector("[data-component='popover-content']")) return
    if (attempts++ >= 120) return
    window.dispatchEvent(new CustomEvent("openVariantPicker"))
    frame = requestAnimationFrame(open)
  }
  onMount(() => {
    frame = requestAnimationFrame(open)
  })
  onCleanup(() => cancelAnimationFrame(frame))
  return null
}

export const projectPickerProjects: AgentProjectSnapshot[] = [
  {
    id: "project-main",
    root: "/workspace/aks-copilot",
    label: "aks-copilot",
    pinned: true,
    active: true,
    expanded: true,
    initialized: true,
    missing: false,
  },
  {
    id: "project-cloud",
    root: "/workspace/cloud",
    label: "cloud",
    pinned: false,
    active: false,
    expanded: false,
    initialized: true,
    missing: false,
  },
]

export const searchSection = { id: "polish", name: "Polish", color: "Blue", order: 0, collapsed: false }
export const slackedSection = { id: "slacked", name: "SLACKED", color: "Yellow", order: 1, collapsed: false }
export const sidebarSearchItems: SidebarSearchItem[] = [
  {
    key: "session:session-build",
    kind: "session",
    group: "sessions",
    title: "Build grouped worktree search",
    meta: ["Polish", "Agent Manager search", "feat/sidebar-search"],
    search: "Build grouped worktree search Agent Manager search feat/sidebar-search Polish",
    sessionId: "session-build",
    location: "worktree",
    worktreeId: "wt-search",
    updatedAt: new Date(Date.now() - 3 * 60_000).toISOString(),
    state: "busy",
    visible: true,
    section: searchSection,
  },
  {
    key: "session:session-local",
    kind: "session",
    group: "sessions",
    title: "Investigate local indexing",
    meta: ["local"],
    search: "Investigate local indexing local",
    sessionId: "session-local",
    location: "local",
    updatedAt: new Date(Date.now() - 8 * 60_000).toISOString(),
    state: "idle",
    visible: true,
  },
  {
    key: "session:session-render",
    kind: "session",
    group: "sessions",
    title: "Render images in diff viewer",
    meta: ["SLACKED", "images diff viewer", "utopian-approval"],
    search: "Render images in diff viewer SLACKED images diff viewer utopian-approval",
    sessionId: "session-render",
    location: "worktree",
    worktreeId: "wt-render",
    updatedAt: new Date(Date.now() - 60 * 60_000).toISOString(),
    state: "idle",
    visible: true,
    section: slackedSection,
  },
  {
    key: "local",
    kind: "local",
    group: "contexts",
    title: "local",
    meta: ["main"],
    search: "local main",
    updatedAt: new Date(Date.now() - 3 * 60_000).toISOString(),
    state: "idle",
    visible: true,
    count: 2,
  },
  {
    key: "worktree:wt-search",
    kind: "worktree",
    group: "contexts",
    title: "Agent Manager search",
    meta: ["Polish", "feat/sidebar-search"],
    search: "Agent Manager search Polish feat/sidebar-search",
    worktreeId: "wt-search",
    updatedAt: new Date(Date.now() - 3 * 60_000).toISOString(),
    state: "busy",
    visible: true,
    section: searchSection,
    count: 2,
  },
]

export const projectA: AgentProjectSnapshot = {
  id: "prj-aaaa1111aaaa",
  root: "/repos/aks-copilot",
  label: "aks-copilot",
  pinned: true,
  active: true,
  expanded: true,
  initialized: true,
  missing: false,
}
export const projectB: AgentProjectSnapshot = {
  id: "prj-bbbb2222bbbb",
  root: "/repos/aks-copilot-gateway",
  label: "aks-copilot-gateway",
  pinned: false,
  active: false,
  expanded: true,
  initialized: true,
  missing: false,
}

export const wt = (id: string, branch: string, label?: string, opts: Partial<WorktreeState> = {}): WorktreeState => ({
  id,
  branch,
  path: `/repos/x/.kilo/worktrees/${id}`,
  parentBranch: "main",
  createdAt: "2026-07-20T10:00:00Z",
  label,
  ...opts,
})