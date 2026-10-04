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
import { mockDiffs, foldedDiffs, edited, tail } from "./helpers-1"
import { activityStates, defaultProps, baseWorktree, baseStats, noop } from "./helpers-2"
type Story = StoryObj


// ---------------------------------------------------------------------------
// FullScreenDiffView
// ---------------------------------------------------------------------------

export const FullScreenDiffWithChanges: Story = {
  name: "FullScreenDiffView — with changes",
  render: () => (
    <StoryProviders>
      <div style={{ width: "420px", height: "700px", display: "flex" }}>
        <FullScreenDiffView
          diffs={mockDiffs}
          loading={false}
          diffStyle="unified"
          onDiffStyleChange={() => {}}
          comments={[]}
          onCommentsChange={() => {}}
          onClose={() => {}}
        />
      </div>
    </StoryProviders>
  ),
}

export const FullScreenDiffWithCollapsedContext: Story = {
  name: "FullScreenDiffView - collapsed unchanged context",
  render: () => (
    <StoryProviders>
      <div style={{ width: "420px", height: "700px", display: "flex" }}>
        <FullScreenDiffView
          diffs={foldedDiffs}
          loading={false}
          diffStyle="unified"
          onDiffStyleChange={() => {}}
          comments={[]}
          onCommentsChange={() => {}}
          onClose={() => {}}
        />
      </div>
    </StoryProviders>
  ),
}

export const FullScreenDiffAgentEditScroll: Story = {
  name: "FullScreenDiffView - preserve scroll during agent edit",
  render: () => {
    const [diffs, setDiffs] = createSignal([edited("before"), tail])
    const [version, setVersion] = createSignal("before")
    const [key, setKey] = createSignal("agent-edit-scroll")
    const [comments, setComments] = createSignal<ReviewComment[]>([])
    const update = () => {
      setDiffs([edited("after"), tail])
      setVersion("after")
    }
    const change = () => {
      setDiffs([edited("context"), tail])
      setKey("changed-context")
    }
    return (
      <StoryProviders noPadding>
        <div style={{ height: "700px", display: "flex", "flex-direction": "column" }}>
          <div style={{ display: "flex", gap: "8px", padding: "4px", "align-items": "center" }}>
            <Button size="small" onClick={update}>
              Apply agent edit
            </Button>
            <Button size="small" onClick={change}>
              Switch review context
            </Button>
            <span data-testid="agent-edit-version">{version()}</span>
            <span data-testid="review-context">{key()}</span>
          </div>
          <div style={{ display: "flex", "min-height": "0", flex: "1" }}>
            <FullScreenDiffView
              diffs={diffs()}
              loading={false}
              sessionKey={key()}
              diffStyle="unified"
              onDiffStyleChange={() => {}}
              comments={comments()}
              onCommentsChange={setComments}
              onClose={() => {}}
            />
          </div>
        </div>
      </StoryProviders>
    )
  },
}

export const WorktreeActivityStates: Story = {
  name: "Worktree cards - all activity states",
  render: (args: { active?: boolean }) => (
    <StoryProviders noPadding>
      <div data-activity-story style={{ padding: "12px", background: "var(--surface-base)" }}>
        <style>{'[data-activity-story] [data-component="spinner"] rect { animation: none !important; }'}</style>
        <For each={activityStates}>
          {([state, title]) => (
            <WorktreeItem
              {...defaultProps}
              worktree={{
                ...baseWorktree,
                id: `wt-${state}`,
                branch: `feature/${state}`,
                createdAt: "2026-01-01T00:00:00.000Z",
              }}
              label={title}
              subtitle={`feature/${state}`}
              active={args.active === true}
              activity={state}
              stats={{ ...baseStats, worktreeId: `wt-${state}` }}
              shortcut={0}
            />
          )}
        </For>
      </div>
    </StoryProviders>
  ),
}

export const WorktreeActivityStatesActive: Story = {
  ...WorktreeActivityStates,
  name: "Worktree cards - selected activity states",
  args: { active: true },
}

export const SessionTabActivityStates: Story = {
  name: "Agent Manager session tabs - activity states",
  render: () => (
    <StoryProviders noPadding>
      <div data-activity-story style={{ padding: "12px", background: "var(--surface-base)" }}>
        <style>{'[data-activity-story] [data-component="spinner"] rect { animation: none !important; }'}</style>
        <For each={activityStates}>
          {([state, title]) => (
            <div class="am-tab-bar" role="tablist" aria-label={title}>
              <SessionTab
                title={title}
                active
                state={state}
                stateLabel={title}
                closeTitle="Close tab"
                closeLabel="Close tab"
                role="tab"
                selected
                onSelect={noop}
                onMiddleClick={noop}
                onClose={noop}
              />
            </div>
          )}
        </For>
      </div>
    </StoryProviders>
  ),
}

export const WorktreeItemDefault: Story = {
  name: "WorktreeItem — default",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ width: "200px" }}>
        <WorktreeItem {...defaultProps} />
      </div>
    </StoryProviders>
  ),
}

export const WorktreeItemActive: Story = {
  name: "WorktreeItem — active",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ width: "200px" }}>
        <WorktreeItem {...defaultProps} active />
      </div>
    </StoryProviders>
  ),
}

export const WorktreeItemPendingDelete: Story = {
  name: "WorktreeItem — pending delete",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ width: "200px" }}>
        <WorktreeItem {...defaultProps} active pendingDelete />
      </div>
    </StoryProviders>
  ),
}

export const WorktreeItemBusy: Story = {
  name: "WorktreeItem — busy (spinner)",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ width: "200px" }}>
        <WorktreeItem {...defaultProps} busy />
      </div>
    </StoryProviders>
  ),
}