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
// Sections with PR badges on worktrees
// ---------------------------------------------------------------------------

export const WithPRBadges: Story = {
  name: "Section — worktrees with PR badges",
  render: () => (
    <StoryProviders noPadding>
      <div style={{ "max-height": "560px", overflow: "auto" }}>
        <DndWrap>
          <SectionHeader section={sec("s1", 0, { name: "In Review", color: "Blue" })} count={8} {...sectionProps}>
            <div class="am-section-group-body">
              {/* Open + passing + approved → green badge, green check */}
              <WorktreeItem
                {...wtProps}
                worktree={wt("wt-1", "feat/api-v2")}
                label="feat/api-v2"
                subtitle="feat/api-v2"
                stats={baseStats}
                pr={{
                  number: 42,
                  title: "feat: api v2",
                  url: "#",
                  state: "open",
                  review: "approved",
                  additions: 120,
                  deletions: 30,
                  files: 5,
                  reviewers: [],
                  checks: { status: "success", total: 5, passed: 5, failed: 0, pending: 0, checks: [] },
                }}
              />
              {/* Open + failing checks → green badge, red ✗ (no longer confusable with closed) */}
              <WorktreeItem
                {...wtProps}
                worktree={wt("wt-2", "fix/race-cond")}
                label="fix/race-cond"
                subtitle="fix/race-cond"
                pr={{
                  number: 87,
                  title: "fix: race condition",
                  url: "#",
                  state: "open",
                  review: null,
                  additions: 15,
                  deletions: 8,
                  files: 3,
                  reviewers: [],
                  checks: { status: "failure", total: 5, passed: 3, failed: 2, pending: 0, checks: [] },
                }}
              />
              {/* Open + changes requested → green badge, amber warning */}
              <WorktreeItem
                {...wtProps}
                worktree={wt("wt-3", "feat/search")}
                label="feat/search"
                subtitle="feat/search"
                pr={{
                  number: 91,
                  title: "feat: search",
                  url: "#",
                  state: "open",
                  review: "changes_requested",
                  additions: 60,
                  deletions: 12,
                  files: 4,
                  reviewers: [],
                  checks: { status: "success", total: 5, passed: 5, failed: 0, pending: 0, checks: [] },
                }}
              />
              {/* Open + checks running → pulsing amber badge (animation disabled in snapshots) */}
              <WorktreeItem
                {...wtProps}
                worktree={wt("wt-4", "feat/cache")}
                label="feat/cache"
                subtitle="feat/cache"
                pr={{
                  number: 103,
                  title: "feat: cache layer",
                  url: "#",
                  state: "open",
                  review: null,
                  additions: 200,
                  deletions: 0,
                  files: 8,
                  reviewers: [],
                  checks: { status: "pending", total: 5, passed: 2, failed: 0, pending: 3, checks: [] },
                }}
              />
              {/* Draft → gray badge */}
              <WorktreeItem
                {...wtProps}
                worktree={wt("wt-5", "wip/refactor")}
                label="wip/refactor"
                subtitle="wip/refactor"
                pr={{
                  number: 110,
                  title: "wip: refactor",
                  url: "#",
                  state: "draft",
                  review: null,
                  additions: 30,
                  deletions: 5,
                  files: 2,
                  reviewers: [],
                  checks: { status: "none", total: 0, passed: 0, failed: 0, pending: 0, checks: [] },
                }}
              />
              {/* Merged → purple badge, no status icon */}
              <WorktreeItem
                {...wtProps}
                worktree={wt("wt-6", "feat/done")}
                label="feat/done"
                subtitle="feat/done"
                pr={{
                  number: 70,
                  title: "feat: done",
                  url: "#",
                  state: "merged",
                  review: "approved",
                  additions: 90,
                  deletions: 20,
                  files: 6,
                  reviewers: [],
                  checks: { status: "success", total: 5, passed: 5, failed: 0, pending: 0, checks: [] },
                }}
              />
              {/* Closed → red badge, no status icon (distinct from a failing open PR) */}
              <WorktreeItem
                {...wtProps}
                worktree={wt("wt-7", "spike/idea")}
                label="spike/idea"
                subtitle="spike/idea"
                pr={{
                  number: 65,
                  title: "spike: idea",
                  url: "#",
                  state: "closed",
                  review: null,
                  additions: 10,
                  deletions: 4,
                  files: 1,
                  reviewers: [],
                  checks: { status: "failure", total: 5, passed: 1, failed: 4, pending: 0, checks: [] },
                }}
              />
            </div>
          </SectionHeader>
        </DndWrap>
      </div>
    </StoryProviders>
  ),
}