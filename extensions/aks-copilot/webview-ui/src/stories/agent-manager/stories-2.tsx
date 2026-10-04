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
import { buttonFixtureStyle, buttonFixtureLabelStyle } from "./helpers-2"
type Story = StoryObj


export const DiffPanelViewportLoading: Story = {
  name: "DiffPanel - load only visible file details",
  render: () => {
    const [entries, setEntries] = createSignal<WorktreeFileDiff[]>(
      Array.from({ length: 120 }, (_, index) => ({
        file: `src/file-${String(index).padStart(3, "0")}.ts`,
        before: "",
        after: "",
        patch: "",
        additions: 1,
        deletions: 1,
        status: "modified",
        tracked: true,
        generatedLike: false,
        summarized: true,
        stamp: "1:1",
      })),
    )
    const [requested, setRequested] = createSignal<string[]>([])
    const [offscreen, setOffscreen] = createSignal<string[]>([])
    const load = (file: string) => {
      const root = document.querySelector("[data-testid=viewport-diff-review] .am-diff-content")
      const row = root?.querySelector(`[data-file-path="${CSS.escape(file)}"]`)
      if (root && row) {
        const box = root.getBoundingClientRect()
        const rect = row.getBoundingClientRect()
        if (rect.bottom < box.top - 201 || rect.top > box.bottom + 201) setOffscreen((prev) => [...prev, file])
      }
      setRequested((prev) => (prev.includes(file) ? prev : [...prev, file]))
      // Simulate a host reply after the requesting Solid effect has completed.
      queueMicrotask(() => {
        setEntries((prev) =>
          prev.map((item) =>
            item.file === file
              ? {
                  ...item,
                  before: "before\n",
                  after: "after\n",
                  patch: `--- a/${file}\n+++ b/${file}\n@@ -1 +1 @@\n-before\n+after\n`,
                  summarized: false,
                }
              : item,
          ),
        )
      })
    }

    return (
      <StoryProviders noPadding>
        <div
          data-testid="viewport-diff-review"
          data-request-count={requested().length}
          data-requested={requested().join("|")}
          data-offscreen={offscreen().join("|")}
          style={{ height: "700px", display: "flex", "flex-direction": "column" }}
        >
          <DiffPanel
            diffs={entries()}
            loading={false}
            sessionKey="viewport-diff-review"
            diffStyle="unified"
            onDiffStyleChange={() => {}}
            comments={[]}
            onCommentsChange={() => {}}
            onClose={() => {}}
            onRequestDiff={load}
          />
        </div>
      </StoryProviders>
    )
  },
}

export const DiffPanelInterruptedLoading: Story = {
  name: "DiffPanel - resume interrupted visible file",
  render: () => {
    const [active, setActive] = createSignal(true)
    const [count, setCount] = createSignal(0)
    const [loading, setLoading] = createSignal(new Set<string>())
    const [entries, setEntries] = createSignal<WorktreeFileDiff[]>([
      { file: "src/resume.ts", before: "", after: "", patch: "", additions: 1, deletions: 1, summarized: true },
    ])
    const request = (file: string) => {
      setCount((value) => value + 1)
      setLoading(new Set([file]))
      if (count() === 1) return
      // Keep the resumed host reply asynchronous, as in the real request/response path.
      queueMicrotask(() => {
        setEntries([
          {
            ...entries()[0]!,
            before: "before\n",
            after: "after\n",
            patch: "--- a/src/resume.ts\n+++ b/src/resume.ts\n@@ -1 +1 @@\n-before\n+after\n",
            summarized: false,
          },
        ])
        setLoading(new Set<string>())
      })
    }
    return (
      <StoryProviders noPadding>
        <div
          data-testid="interrupted-review"
          data-requests={count()}
          style={{ height: "700px", display: "flex", "flex-direction": "column" }}
        >
          <button
            data-testid="interrupt-review"
            onClick={() => {
              setActive(false)
              setLoading(new Set<string>())
            }}
          >
            Interrupt
          </button>
          <button data-testid="resume-review" onClick={() => setActive(true)}>
            Resume
          </button>
          <div style={{ flex: 1, "min-height": 0, display: "flex", "flex-direction": "column" }}>
            <DiffPanel
              diffs={entries()}
              loading={false}
              active={active()}
              loadingFiles={loading()}
              sessionKey="interrupted-review"
              diffStyle="unified"
              onDiffStyleChange={() => {}}
              comments={[]}
              onCommentsChange={() => {}}
              onClose={() => {}}
              onRequestDiff={request}
            />
          </div>
        </div>
      </StoryProviders>
    )
  },
}

export const InlineDiffBulkActionExpandAllButton: Story = {
  name: "Inline Diff — expand all button",
  render: () => (
    <StoryProviders noPadding>
      <div style={buttonFixtureStyle}>
        <span style={buttonFixtureLabelStyle}>Inline diff action</span>
        <IconButton icon="files-expand" size="small" variant="ghost" label="Expand All" />
      </div>
    </StoryProviders>
  ),
}

export const InlineDiffBulkActionCollapseAllButton: Story = {
  name: "Inline Diff — collapse all button",
  render: () => (
    <StoryProviders noPadding>
      <div style={buttonFixtureStyle}>
        <span style={buttonFixtureLabelStyle}>Inline diff action</span>
        <IconButton icon="files-collapse" size="small" variant="ghost" label="Collapse All" />
      </div>
    </StoryProviders>
  ),
}

export const FullScreenDiffBulkActionExpandAllButton: Story = {
  name: "Full-screen Diff — expand all button",
  render: () => (
    <StoryProviders noPadding>
      <div style={buttonFixtureStyle}>
        <span style={buttonFixtureLabelStyle}>Full-screen diff action</span>
        <Button size="small" variant="ghost">
          <Icon name="chevron-grabber-vertical" size="small" />
          Expand All
        </Button>
      </div>
    </StoryProviders>
  ),
}

export const FullScreenDiffBulkActionCollapseAllButton: Story = {
  name: "Full-screen Diff — collapse all button",
  render: () => (
    <StoryProviders noPadding>
      <div style={buttonFixtureStyle}>
        <span style={buttonFixtureLabelStyle}>Full-screen diff action</span>
        <Button size="small" variant="ghost">
          <Icon name="chevron-grabber-vertical" size="small" />
          Collapse All
        </Button>
      </div>
    </StoryProviders>
  ),
}