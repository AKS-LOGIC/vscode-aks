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
import { IntroductionPreview, mockDiffs, edited, context } from "./helpers-1"
import { renderChat } from "./helpers-2"
type Story = StoryObj


export const Introduction: Story = {
  name: "Introduction",
  render: () => (
    <StoryProviders>
      <IntroductionPreview />
    </StoryProviders>
  ),
}

export const IntroductionSkipped: Story = {
  name: "Introduction skipped",
  render: () => (
    <StoryProviders>
      <IntroductionPreview skipped />
    </StoryProviders>
  ),
}

export const ReadableChat1280: Story = {
  name: "Chat - readable wide editor",
  parameters: { layout: "fullscreen" },
  render: renderChat,
}

export const ReadableChat420: Story = {
  name: "Chat - constrained editor",
  parameters: { layout: "fullscreen" },
  render: renderChat,
}

// ---------------------------------------------------------------------------
// FileTree
// ---------------------------------------------------------------------------

export const FileTreeWithChanges: Story = {
  name: "FileTree — with modifications and additions",
  render: () => (
    <StoryProviders>
      <div style={{ width: "420px", height: "400px", overflow: "auto" }}>
        <FileTree diffs={mockDiffs} activeFile="src/components/chat/ChatView.tsx" onFileSelect={() => {}} showSummary />
      </div>
    </StoryProviders>
  ),
}

export const FileTreeEmpty: Story = {
  name: "FileTree — no changes",
  render: () => (
    <StoryProviders>
      <div style={{ width: "420px", height: "400px" }}>
        <FileTree diffs={[]} activeFile={null} onFileSelect={() => {}} />
      </div>
    </StoryProviders>
  ),
}

export const FileTreeVirtualizedLarge: Story = {
  name: "FileTree - virtualized large review",
  render: () => {
    const diffs = Array.from({ length: 600 }, (_, index): WorktreeFileDiff => {
      const group = String(Math.floor(index / 30)).padStart(2, "0")
      const file = String(index).padStart(4, "0")
      return {
        file: `src/group-${group}/file-${file}.ts`,
        before: "",
        after: "",
        patch: "",
        additions: 1,
        deletions: 0,
        status: "modified",
        tracked: true,
        generatedLike: false,
        summarized: true,
      }
    })
    const [selected, setSelected] = createSignal(diffs[0]!.file)

    return (
      <StoryProviders>
        <div data-testid="large-file-tree" data-selected={selected()} style={{ width: "420px", height: "520px" }}>
          <FileTree diffs={diffs} activeFile={selected()} onFileSelect={setSelected} />
        </div>
      </StoryProviders>
    )
  },
}

// ---------------------------------------------------------------------------
// DiffPanel
// ---------------------------------------------------------------------------

export const DiffPanelWithDiffs: Story = {
  name: "DiffPanel — with diffs (unified)",
  render: () => (
    <StoryProviders>
      <div style={{ width: "420px", height: "500px", display: "flex", "flex-direction": "column" }}>
        <DiffPanel
          diffs={mockDiffs}
          loading={false}
          diffStyle="unified"
          onDiffStyleChange={() => {}}
          comments={[]}
          onCommentsChange={() => {}}
          onClose={() => {}}
          onExpand={() => {}}
        />
      </div>
    </StoryProviders>
  ),
}

export const DiffPanelScrollUp: Story = {
  name: "DiffPanel - scroll upward through large diffs",
  render: () => {
    const diffs = Array.from({ length: 5 }, (_, i) => edited(`review-${i}`, `src/review-${i}.ts`))
    return (
      <StoryProviders noPadding>
        <div style={{ height: "700px", display: "flex", "flex-direction": "column" }}>
          <DiffPanel
            diffs={diffs}
            loading={false}
            sessionKey="inline-scroll-up"
            diffStyle="unified"
            onDiffStyleChange={() => {}}
            comments={[]}
            onCommentsChange={() => {}}
            onClose={() => {}}
          />
        </div>
      </StoryProviders>
    )
  },
}

export const DiffPanelCachedWorktreeSwitch: Story = {
  name: "DiffPanel - switch cached worktrees without blank frames",
  render: () => {
    const ids = Array.from({ length: 12 }, (_, index) => `worktree-${index + 1}`)
    const [current, setCurrent] = createSignal(ids[0]!)
    const values = Object.fromEntries(ids.map((id) => [`single\0${id}#branch`, [edited(id, `src/${id}.ts`)]]))
    const composers = createReviewComposers(() => undefined)
    const comments = [
      {
        id: "cached-comment",
        file: "src/worktree-1.ts",
        side: "additions" as const,
        line: 2,
        comment: "Keep the cached review annotation mounted",
        selectedText: "line 2",
      },
    ]

    return (
      <StoryProviders noPadding>
        <div style={{ height: "700px", display: "flex", "flex-direction": "column" }}>
          <div data-testid="cached-worktree-tabs">
            {ids.map((id) => (
              <button type="button" data-testid={`select-${id}`} onClick={() => setCurrent(id)}>
                {id}
              </button>
            ))}
          </div>
          <div class="am-diff-panel-wrapper" style={{ flex: 1 }}>
            <DiffPanelCache
              current={() => `${current()}#branch`}
              context={current}
              project={() => undefined}
              active={() => true}
              contexts={() => new Set(ids)}
              data={() => values}
              loading={() => false}
              loadingFiles={() => new Set()}
              notice={() => undefined}
              comments={(key) => (key === "worktree-1#branch" ? comments : [])}
              setComments={() => {}}
              composer={composers.get}
              lead={() => <span>Branch</span>}
              canRevert={false}
              diffStyle="unified"
              onDiffStyleChange={() => {}}
              markdownRender={false}
              onMarkdownRenderChange={() => {}}
              onSendClick={() => {}}
              onClose={() => {}}
              onRequestDiff={() => {}}
              onOpenFile={() => {}}
              onOpenDocument={() => {}}
              onRevertFile={() => {}}
              revertingFiles={() => new Set()}
            />
          </div>
        </div>
      </StoryProviders>
    )
  },
}