/** @jsxImportSource solid-js */
/**
 * Stories for SectionHeader — collapsible, color-coded section groups
 * in the Agent Manager sidebar, with WorktreeItem children.
 */

import type { Meta, StoryObj } from "storybook-solidjs-vite"
import { StoryProviders } from "../StoryProviders"
import SectionHeader from "../../../agent-manager/SectionHeader"
import { WorktreeItem } from "../../../agent-manager/WorktreeItem"
import type { SectionState, WorktreeState, WorktreeGitStats } from "../../types/messages"
import { DragDropProvider, DragDropSensors } from "@thisbeyond/solid-dnd"
import "../../../agent-manager/agent-manager.css"
import { DndWrap, sec, sectionProps, wtProps, wt, baseStats } from "./helpers-1"
type Story = StoryObj


// ---------------------------------------------------------------------------
// Section with active worktree
// ---------------------------------------------------------------------------

export const WithActiveWorktree: Story = {
  name: "Section — with active worktree highlighted",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ "max-height": "400px", overflow: "auto" }}>
        <DndWrap>
          <SectionHeader section={sec("s1", 0, { name: "In Progress", color: "Cyan" })} count={3} {...sectionProps}>
            <div class="am-section-group-body">
              <WorktreeItem {...wtProps} worktree={wt("wt-1", "feat/auth")} label="feat/auth" />
              <WorktreeItem
                {...wtProps}
                worktree={wt("wt-2", "feat/payments")}
                label="feat/payments"
                active
                stats={baseStats}
              />
              <WorktreeItem {...wtProps} worktree={wt("wt-3", "feat/email")} label="feat/email" />
            </div>
          </SectionHeader>
        </DndWrap>
      </div>
    </StoryProviders>
  ),
}

// ---------------------------------------------------------------------------
// Section with busy/working worktree
// ---------------------------------------------------------------------------

export const WithBusyWorktree: Story = {
  name: "Section — with busy worktree (spinner)",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ "max-height": "400px", overflow: "auto" }}>
        <DndWrap>
          <SectionHeader section={sec("s1", 0, { name: "Running", color: "Yellow" })} count={2} {...sectionProps}>
            <div class="am-section-group-body">
              <WorktreeItem {...wtProps} worktree={wt("wt-1", "feat/generate")} label="feat/generate" activity="busy" />
              <WorktreeItem
                {...wtProps}
                worktree={wt("wt-2", "feat/refactor")}
                label="feat/refactor"
                stats={baseStats}
              />
            </div>
          </SectionHeader>
        </DndWrap>
      </div>
    </StoryProviders>
  ),
}

// ---------------------------------------------------------------------------
// Section with long name (overflow)
// ---------------------------------------------------------------------------

export const LongSectionName: Story = {
  name: "Section — long name with text overflow",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ "max-height": "400px", overflow: "auto" }}>
        <DndWrap>
          <SectionHeader
            section={sec("s1", 0, {
              name: "This Is A Very Long Section Name That Should Overflow Gracefully",
              color: "Red",
            })}
            count={1}
            {...sectionProps}
          >
            <div class="am-section-group-body">
              <WorktreeItem
                {...wtProps}
                worktree={wt("wt-1", "feat/long-branch-name-that-also-overflows")}
                label="feat/long-branch-name-that-also-overflows"
              />
            </div>
          </SectionHeader>
        </DndWrap>
      </div>
    </StoryProviders>
  ),
}

// ---------------------------------------------------------------------------
// Section with first/last indicators (move up/down)
// ---------------------------------------------------------------------------

export const FirstAndLastSection: Story = {
  name: "Section — first and last (move constraints)",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ "max-height": "400px", overflow: "auto" }}>
        <DndWrap>
          <SectionHeader
            section={sec("s1", 0, { name: "First Section", color: "Green" })}
            count={1}
            isFirst
            {...sectionProps}
          >
            <div class="am-section-group-body">
              <WorktreeItem {...wtProps} worktree={wt("wt-1", "feat/top")} label="feat/top" />
            </div>
          </SectionHeader>
          <SectionHeader
            section={sec("s2", 1, { name: "Last Section", color: "Magenta" })}
            count={1}
            isLast
            {...sectionProps}
          >
            <div class="am-section-group-body">
              <WorktreeItem {...wtProps} worktree={wt("wt-2", "feat/bottom")} label="feat/bottom" />
            </div>
          </SectionHeader>
        </DndWrap>
      </div>
    </StoryProviders>
  ),
}

// ---------------------------------------------------------------------------
// Dense sidebar — many sections with varying counts
// ---------------------------------------------------------------------------

export const DenseSidebar: Story = {
  name: "Section — dense sidebar with many sections",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ "max-height": "600px", overflow: "auto" }}>
        <DndWrap>
          {/* Ungrouped */}
          <WorktreeItem {...wtProps} worktree={wt("wt-main", "main")} label="main" active shortcut={1} />

          <SectionHeader section={sec("s1", 0, { name: "Auth", color: "Red" })} count={2} isFirst {...sectionProps}>
            <div class="am-section-group-body">
              <WorktreeItem {...wtProps} worktree={wt("wt-a1", "feat/login")} label="feat/login" stats={baseStats} />
              <WorktreeItem {...wtProps} worktree={wt("wt-a2", "feat/oauth")} label="feat/oauth" />
            </div>
          </SectionHeader>

          <SectionHeader
            section={sec("s2", 1, { name: "Payments", color: "Green", collapsed: true })}
            count={4}
            {...sectionProps}
          >
            <div class="am-section-group-body">
              <WorktreeItem {...wtProps} worktree={wt("wt-p1", "feat/stripe")} label="feat/stripe" />
            </div>
          </SectionHeader>

          <SectionHeader section={sec("s3", 2, { name: "Infra", color: "Orange" })} count={1} {...sectionProps}>
            <div class="am-section-group-body">
              <WorktreeItem {...wtProps} worktree={wt("wt-i1", "chore/docker")} label="chore/docker" activity="busy" />
            </div>
          </SectionHeader>

          <SectionHeader
            section={sec("s4", 3, { name: "Docs", color: "Cyan", collapsed: true })}
            count={2}
            {...sectionProps}
          >
            <div class="am-section-group-body">
              <WorktreeItem {...wtProps} worktree={wt("wt-d1", "docs/api")} label="docs/api" />
            </div>
          </SectionHeader>

          <SectionHeader
            section={sec("s5", 4, { name: "Testing", color: "Purple" })}
            count={0}
            isLast
            {...sectionProps}
          />
        </DndWrap>
      </div>
    </StoryProviders>
  ),
}

// ---------------------------------------------------------------------------
// Section with stale worktree
// ---------------------------------------------------------------------------

export const WithStaleWorktree: Story = {
  name: "Section — with stale worktree warning",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ "max-height": "400px", overflow: "auto" }}>
        <DndWrap>
          <SectionHeader section={sec("s1", 0, { name: "Stale Items", color: "Red" })} count={2} {...sectionProps}>
            <div class="am-section-group-body">
              <WorktreeItem {...wtProps} worktree={wt("wt-1", "feat/old-branch")} label="feat/old-branch" stale />
              <WorktreeItem {...wtProps} worktree={wt("wt-2", "feat/active")} label="feat/active" stats={baseStats} />
            </div>
          </SectionHeader>
        </DndWrap>
      </div>
    </StoryProviders>
  ),
}