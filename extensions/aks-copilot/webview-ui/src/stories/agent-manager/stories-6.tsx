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
import { VariantPickerOpener, projectPickerProjects, sidebarSearchItems } from "./helpers-3"
type Story = StoryObj


// Tab strip with several side terminals: the active one shows the X close
// button, the others reveal it on hover. Terminals point at a dead port —
// xterm renders its connection-error notice inside the panel, which keeps
// the story self-contained without a live PTY.
export const SideTerminalPanelTabs: Story = {
  name: "Side terminal panel — tabs",
  render: () => {
    const state = createTerminalState(() => LOCAL)
    const font = { fontFamily: "monospace", fontSize: 12 }
    state.add(null, { id: "terminal:one", title: "Terminal 1", wsUrl: "ws://127.0.0.1:1/a", font, placement: "side" })
    state.add(null, { id: "terminal:two", title: "Terminal 2", wsUrl: "ws://127.0.0.1:1/b", font, placement: "side" })
    state.add(null, { id: "terminal:three", title: "Terminal 3", wsUrl: "ws://127.0.0.1:1/c", font, placement: "side" })
    state.setSideActive(LOCAL, "terminal:two")
    state.setTitle("terminal:two", "npm run dev")
    return (
      <StoryProviders noPadding>
        <div class="am-detail-stack" style={{ height: "420px" }}>
          <div class="am-detail-content am-detail-split">
            <div class="am-main-pane" style={{ padding: "24px", color: "var(--text-weak)" }}>
              Agent session stays visible beside the terminal.
            </div>
            <div class="am-diff-resize" style={{ width: "360px" }}>
              <div class="am-diff-panel-wrapper">
                <SideTerminalPanel
                  state={state}
                  contextKey={() => LOCAL}
                  visible={() => true}
                  nextKeybind="⌘⇧]"
                  closeKeybind="⌘W"
                  onFocusPrompt={() => undefined}
                  onSelect={(id) => state.setSideActive(LOCAL, id)}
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

export const NewWorktreeVariantDropdown1280: Story = {
  name: "NewWorktreeDialog — variant dropdown open",
  parameters: { layout: "fullscreen" },
  render: () => (
    <StoryProviders noPadding>
      {/* Filler pushes the prompt container to the bottom of the dialog content.
          The variant popover opens upward from the trigger, extending above the
          container's top edge. Without the overflow escape fix, .am-prompt-input-container
          (overflow: hidden + position: relative) clips the top of the popover. */}
      <div style={{ height: "100vh", display: "flex", "flex-direction": "column" }}>
        <div class="am-nv-dialog">
          <div class="am-nv-dialog-content">
            <div style={{ height: "500px", "flex-shrink": 0 }} />
            <div
              class="prompt-input-container am-prompt-input-container"
              style={{ position: "relative", "flex-shrink": 0 }}
            >
              <div class="prompt-input-hint">
                <div class="prompt-input-hint-selectors">
                  <ThinkingSelectorBase
                    variants={["low", "medium", "high"]}
                    value="low"
                    onSelect={() => {}}
                    portal={false}
                    deferDismiss
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <VariantPickerOpener />
    </StoryProviders>
  ),
}

export const NewWorktreeProjectDropdown: Story = {
  name: "NewWorktreeDialog — project dropdown open",
  parameters: { layout: "fullscreen" },
  render: () => (
    <StoryProviders noPadding>
      <div style={{ height: "100vh", display: "flex", "flex-direction": "column" }}>
        <div data-component="dialog" data-fit="true">
          <div data-slot="dialog-container">
            <div data-slot="dialog-content">
              <div data-slot="dialog-header">
                <div data-slot="dialog-title">New Worktree</div>
              </div>
              <div data-slot="dialog-body">
                <div class="am-tab-switcher">
                  <button class="am-tab-switcher-pill am-tab-switcher-pill-active" type="button">
                    New
                  </button>
                  <button class="am-tab-switcher-pill" type="button">
                    Import
                  </button>
                  <div class="am-nv-project-inline">
                    <div class="am-selector-wrapper">
                      <DeferredPopover
                        open
                        onOpenChange={() => undefined}
                        placement="bottom-start"
                        flip={false}
                        sameWidth
                        portal={false}
                        deferDismiss
                        class="am-dropdown"
                        trigger={
                          <button class="am-selector-trigger" type="button" aria-label="Select project">
                            <span class="am-selector-left">
                              <Icon name="folder" size="small" />
                              <span class="am-selector-value">aks-copilot</span>
                            </span>
                            <span class="am-selector-right">
                              <Icon name="selector" size="small" />
                            </span>
                          </button>
                        }
                      >
                        <ProjectSelect
                          projects={projectPickerProjects}
                          selected="project-main"
                          onSelect={() => undefined}
                          labels={{ missing: "Repository not found" }}
                        />
                      </DeferredPopover>
                    </div>
                  </div>
                </div>
                <div class="am-nv-dialog" style={{ "max-height": "520px" }}>
                  <div class="am-nv-dialog-content">
                    <div style={{ height: "420px", "flex-shrink": 0 }} />
                    <div class="am-nv-version-bar">
                      <span class="am-nv-config-label">VERSIONS</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </StoryProviders>
  ),
}

export const SidebarSearchOpen: Story = {
  name: "Sidebar search — worktrees and sessions",
  render: () => {
    const [selected, setSelected] = createSignal("worktree:wt-search")
    let prompt!: HTMLTextAreaElement
    const refocus = () => requestAnimationFrame(() => prompt.focus())
    onMount(() => {
      window.addEventListener("focusPrompt", refocus)
      onCleanup(() => window.removeEventListener("focusPrompt", refocus))
    })
    return (
      <StoryProviders noPadding>
        <div style={{ "min-height": "430px", padding: "16px", background: "var(--surface-base)" }}>
          <div class="am-section-header">
            <span class="am-section-label">WORKTREES</span>
            <div class="am-section-actions">
              <SidebarSearchMenu
                items={() => sidebarSearchItems}
                keybind="⌘F"
                current={() => sidebarSearchItems.find((item) => item.key === selected())}
                labels={{
                  search: "Search worktrees and sessions",
                  scope: "Searches the local workspace, local sessions, worktrees, and their sessions",
                  contexts: "LOCAL & WORKTREES",
                  sessions: "SESSIONS",
                  state: (value) => value,
                }}
                onSelect={(item) => setSelected(item.key)}
                defaultOpen
                portal={false}
              />
            </div>
          </div>
          <output class="sr-only" data-slot="sidebar-search-selection">
            {selected()}
          </output>
          <textarea ref={prompt} class="sr-only" aria-label="Story prompt" />
        </div>
      </StoryProviders>
    )
  },
}