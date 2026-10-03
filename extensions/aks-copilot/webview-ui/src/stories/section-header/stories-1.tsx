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
// Single section — expanded with worktrees
// ---------------------------------------------------------------------------

export const ExpandedWithItems: Story = {
  name: "Section — expanded with items",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ "max-height": "400px", overflow: "auto" }}>
        <DndWrap>
          <SectionHeader section={sec("s1", 0, { name: "Backend", color: "Blue" })} count={3} {...sectionProps}>
            <div class="am-section-group-body">
              <WorktreeItem
                {...wtProps}
                worktree={wt("wt-1", "feat/api-auth")}
                label="feat/api-auth"
                stats={baseStats}
                shortcut={2}
              />
              <WorktreeItem
                {...wtProps}
                worktree={wt("wt-2", "fix/db-pool")}
                label="fix/db-pool"
                stats={{ ...baseStats, worktreeId: "wt-2", additions: 5, deletions: 12 }}
                shortcut={3}
              />
              <WorktreeItem
                {...wtProps}
                worktree={wt("wt-3", "chore/migrations")}
                label="chore/migrations"
                shortcut={4}
              />
            </div>
          </SectionHeader>
        </DndWrap>
      </div>
    </StoryProviders>
  ),
}

// ---------------------------------------------------------------------------
// Single section — collapsed
// ---------------------------------------------------------------------------

export const Collapsed: Story = {
  name: "Section — collapsed",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ "max-height": "400px", overflow: "auto" }}>
        <DndWrap>
          <SectionHeader
            section={sec("s1", 0, { name: "Backend", color: "Blue", collapsed: true })}
            count={3}
            {...sectionProps}
          >
            <div class="am-section-group-body">
              <WorktreeItem {...wtProps} worktree={wt("wt-1", "feat/api-auth")} label="feat/api-auth" />
            </div>
          </SectionHeader>
        </DndWrap>
      </div>
    </StoryProviders>
  ),
}

// ---------------------------------------------------------------------------
// Empty section (no children)
// ---------------------------------------------------------------------------

export const Empty: Story = {
  name: "Section — empty",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ "max-height": "400px", overflow: "auto" }}>
        <DndWrap>
          <SectionHeader section={sec("s1", 0, { name: "Unassigned", color: null })} count={0} {...sectionProps} />
        </DndWrap>
      </div>
    </StoryProviders>
  ),
}

// ---------------------------------------------------------------------------
// Color variations — all 8 palette colors
// ---------------------------------------------------------------------------

export const AllColors: Story = {
  name: "Section — all color variations",
  render: () => {
    const colors = ["Red", "Orange", "Yellow", "Green", "Cyan", "Blue", "Purple", "Magenta"] as const
    return (
      <StoryProviders noPadding>
        <div style={{ "max-height": "600px", overflow: "auto" }}>
          <DndWrap>
            {colors.map((color, i) => (
              <SectionHeader section={sec(`s-${color}`, i, { name: color, color })} count={1} {...sectionProps}>
                <div class="am-section-group-body">
                  <WorktreeItem
                    {...wtProps}
                    worktree={wt(`wt-${color}`, `feat/${color.toLowerCase()}`)}
                    label={`feat/${color.toLowerCase()}`}
                  />
                </div>
              </SectionHeader>
            ))}
          </DndWrap>
        </div>
      </StoryProviders>
    )
  },
}

// ---------------------------------------------------------------------------
// Default color (null) — uses panel border
// ---------------------------------------------------------------------------

export const DefaultColor: Story = {
  name: "Section — default color (no color set)",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ "max-height": "400px", overflow: "auto" }}>
        <DndWrap>
          <SectionHeader section={sec("s1", 0, { name: "Miscellaneous", color: null })} count={2} {...sectionProps}>
            <div class="am-section-group-body">
              <WorktreeItem {...wtProps} worktree={wt("wt-1", "feat/misc-1")} label="feat/misc-1" />
              <WorktreeItem {...wtProps} worktree={wt("wt-2", "feat/misc-2")} label="feat/misc-2" />
            </div>
          </SectionHeader>
        </DndWrap>
      </div>
    </StoryProviders>
  ),
}

// ---------------------------------------------------------------------------
// Multiple sections — mixed states (sidebar layout)
// ---------------------------------------------------------------------------

export const MultipleSections: Story = {
  name: "Section — multiple sections mixed",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ "max-height": "600px", overflow: "auto" }}>
        <DndWrap>
          {/* Ungrouped worktree at the top */}
          <WorktreeItem {...wtProps} worktree={wt("wt-ungrouped", "main")} label="main" active shortcut={1} />

          {/* Expanded section with color */}
          <SectionHeader
            section={sec("s1", 0, { name: "Frontend", color: "Green" })}
            count={2}
            isFirst
            {...sectionProps}
          >
            <div class="am-section-group-body">
              <WorktreeItem
                {...wtProps}
                worktree={wt("wt-f1", "feat/dashboard")}
                label="feat/dashboard"
                stats={baseStats}
                shortcut={2}
              />
              <WorktreeItem
                {...wtProps}
                worktree={wt("wt-f2", "fix/css-grid")}
                label="fix/css-grid"
                stats={{ ...baseStats, worktreeId: "wt-f2", files: 1, additions: 2, deletions: 1, ahead: 1, behind: 0 }}
                shortcut={3}
              />
            </div>
          </SectionHeader>

          {/* Collapsed section */}
          <SectionHeader
            section={sec("s2", 1, { name: "Backend", color: "Blue", collapsed: true })}
            count={3}
            {...sectionProps}
          >
            <div class="am-section-group-body">
              <WorktreeItem {...wtProps} worktree={wt("wt-b1", "feat/api")} label="feat/api" />
            </div>
          </SectionHeader>

          {/* Empty section */}
          <SectionHeader
            section={sec("s3", 2, { name: "DevOps", color: "Orange" })}
            count={0}
            isLast
            {...sectionProps}
          />

          {/* Another ungrouped worktree at the bottom */}
          <WorktreeItem {...wtProps} worktree={wt("wt-ungrouped2", "chore/deps")} label="chore/deps" />
        </DndWrap>
      </div>
    </StoryProviders>
  ),
}

// ---------------------------------------------------------------------------
// Section with grouped (multi-version) worktrees
// ---------------------------------------------------------------------------

export const WithVersions: Story = {
  name: "Section — with multi-version group inside",
  render: () => {
    const v1 = wt("wt-v1", "feat/search-v1", { groupId: "g1" })
    const v2 = wt("wt-v2", "feat/search-v2", { groupId: "g1" })
    const v3 = wt("wt-v3", "feat/search-v3", { groupId: "g1" })
    return (
      <StoryProviders noPadding>
        <div style={{ "max-height": "400px", overflow: "auto" }}>
          <DndWrap>
            <SectionHeader section={sec("s1", 0, { name: "Search", color: "Purple" })} count={4} {...sectionProps}>
              <div class="am-section-group-body">
                <WorktreeItem
                  {...wtProps}
                  worktree={v1}
                  label="feat/search-v1"
                  grouped
                  groupStart
                  groupEnd={false}
                  groupSize={3}
                  shortcut={2}
                />
                <WorktreeItem
                  {...wtProps}
                  worktree={v2}
                  label="feat/search-v2"
                  grouped
                  groupStart={false}
                  groupEnd={false}
                  groupSize={0}
                  shortcut={3}
                />
                <WorktreeItem
                  {...wtProps}
                  worktree={v3}
                  label="feat/search-v3"
                  grouped
                  groupStart={false}
                  groupEnd
                  groupSize={0}
                  shortcut={4}
                />
                {/* Non-grouped item in the same section */}
                <WorktreeItem
                  {...wtProps}
                  worktree={wt("wt-solo", "feat/search-config")}
                  label="feat/search-config"
                  shortcut={5}
                />
              </div>
            </SectionHeader>
          </DndWrap>
        </div>
      </StoryProviders>
    )
  },
}