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
import { projectA, projectB, wt } from "./helpers-3"


export const projectState = (
  projectId: string,
  worktrees: WorktreeState[],
  sessions: { id: string; worktreeId: string | null }[],
  sections: NonNullable<AgentManagerStateMessage["sections"]> = [],
  baseBranch = "main",
  worktreeOrder?: string[],
): AgentManagerStateMessage => ({
  type: "agentManager.state",
  projectId,
  worktrees,
  sessions: sessions.map((s) => ({ id: s.id, worktreeId: s.worktreeId, createdAt: "2026-07-20T10:00:00Z" })),
  sections,
  worktreeOrder: worktreeOrder ?? [
    ...worktrees.filter((item) => !item.sectionId).map((item) => item.id),
    ...sections.map((item) => item.id),
    ...worktrees.filter((item) => item.sectionId).map((item) => item.id),
  ],
  staleWorktreeIds: [],
  isGitRepo: true,
  defaultBaseBranch: baseBranch,
  sessionsCollapsed: false,
})

export const projectSession = (
  id: string,
  worktreeId: string | null,
  title: string,
  updatedAt: string,
): ProjectSessionInfo => ({
  id,
  worktreeId,
  parentID: null,
  title,
  createdAt: "2026-07-19T09:00:00Z",
  updatedAt,
})

export const storyStats = (worktreeId: string, additions: number, deletions: number, ahead = 0): WorktreeGitStats => ({
  worktreeId,
  files: 3,
  additions,
  deletions,
  ahead,
  behind: 0,
})

export const storyLocal = (branch: string, additions: number, deletions: number, ahead = 0, behind = 0): LocalGitStats => ({
  branch,
  files: 2,
  additions,
  deletions,
  ahead,
  behind,
})

export const renderProjectSidebar = (width: number) => (
  <StoryProviders noPadding>
    <div class="am-sidebar" style={{ width: `${width}px`, height: "720px", "box-sizing": "border-box" }}>
      <ProjectList
        mode={createModeRouter()}
        projects={[projectA, projectB]}
        states={{
          [projectA.id]: projectState(
            projectA.id,
            [
              wt("wt-a1", "feature/project-list", "Project list UI", { sectionId: "sec-a1" }),
              wt("wt-a2", "fix/session-routing"),
              wt("wt-a3", "feat/project-list-v2", undefined, { groupId: "grp-a1" }),
              wt("wt-a4", "feat/project-list-v3", undefined, { groupId: "grp-a1" }),
              wt("wt-a5", "feat/sticky-project-row", "Sticky project row"),
              wt("wt-a6", "fix/overflow-menu", "Project overflow menu"),
              wt("wt-a7", "chore/storybook-scroll"),
              wt("wt-a8", "docs/agent-manager-projects"),
              wt("wt-a9", "refactor/project-row-actions"),
              wt("wt-a10", "test/project-row-sticky"),
              wt("wt-a11", "feat/project-menu-i18n"),
              wt("wt-a12", "fix/collapsed-project-plus"),
            ],
            [
              { id: "ses-a1", worktreeId: null },
              { id: "ses-a2", worktreeId: "wt-a1" },
            ],
            [{ id: "sec-a1", name: "Agent Manager", color: "Blue", order: 0, collapsed: false }],
            "main",
            [
              "wt-a2",
              "sec-a1",
              "wt-a1",
              "wt-a3",
              "wt-a4",
              "wt-a5",
              "wt-a6",
              "wt-a7",
              "wt-a8",
              "wt-a9",
              "wt-a10",
              "wt-a11",
              "wt-a12",
            ],
          ),
          [projectB.id]: projectState(
            projectB.id,
            [wt("wt-b1", "feat/gateway-routing", "Gateway routing", { sectionId: "sec-b1" }), wt("wt-b2", "fix/api")],
            [{ id: "ses-b1", worktreeId: null }],
            [{ id: "sec-b1", name: "In progress", color: null, order: 0, collapsed: false }],
            "master",
            ["wt-b2", "sec-b1", "wt-b1"],
          ),
        }}
        stats={{
          [projectA.id]: { "wt-a1": storyStats("wt-a1", 342, 87, 2), "wt-a2": storyStats("wt-a2", 18, 4) },
          [projectB.id]: { "wt-b1": storyStats("wt-b1", 96, 12, 1) },
        }}
        local={{
          [projectA.id]: storyLocal("main", 124, 33, 1),
          [projectB.id]: storyLocal("master", 0, 0, 0, 2),
        }}
        prs={{ [projectA.id]: {}, [projectB.id]: {} }}
        busy={() => false}
        blocked={() => false}
        sessions={{
          [projectA.id]: [
            projectSession("ses-a1", null, "Refine project accordion layout", "2026-07-24T08:30:00Z"),
            projectSession("ses-a2", "wt-a1", "Add per-project actions", "2026-07-23T16:10:00Z"),
          ],
          [projectB.id]: [projectSession("ses-b1", null, "Route stats per project", "2026-07-24T07:45:00Z")],
        }}
        selectedProject={projectA.id}
        selection="local"
        activityFor={() => "idle"}
        sessionActivity={() => "idle"}
        bindings={{ search: "⌘F", showShortcuts: "⌘⇧/", newWorktree: "⌘N", quickWorktree: "⌘⇧N" }}
        t={t}
        onSearchRef={() => {}}
        onShortcuts={() => {}}
        onHistory={() => {}}
      />
    </div>
  </StoryProviders>
)