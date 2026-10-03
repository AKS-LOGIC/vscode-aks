/** @jsxImportSource solid-js */
/**
 * Stories for SectionHeader — collapsible, color-coded section groups
 * in the Agent Manager sidebar, with WorktreeItem children.
 */

import type { Meta, StoryObj } from "storybook-solidjs-vite"
import { StoryProviders } from "./StoryProviders"
import SectionHeader from "../../agent-manager/SectionHeader"
import { WorktreeItem } from "../../agent-manager/WorktreeItem"
import type { SectionState, WorktreeState, WorktreeGitStats } from "../types/messages"
import { DragDropProvider, DragDropSensors } from "@thisbeyond/solid-dnd"
import "../../agent-manager/agent-manager.css"


// ---------------------------------------------------------------------------
// Meta
// ---------------------------------------------------------------------------

const meta: Meta = {
  title: "AgentManager/Sections",
  parameters: { layout: "padded" },
}
export default meta
export { ExpandedWithItems, Collapsed, Empty, AllColors, DefaultColor, MultipleSections, WithVersions } from "./section-header/stories-1"
export { WithActiveWorktree, WithBusyWorktree, LongSectionName, FirstAndLastSection, DenseSidebar, WithStaleWorktree } from "./section-header/stories-2"
export { WithPRBadges } from "./section-header/stories-3"
