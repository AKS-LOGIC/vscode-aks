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


// ---------------------------------------------------------------------------
// Shared mock data
// ---------------------------------------------------------------------------

export const noop = () => {}

export function sec(id: string, order: number, opts: Partial<SectionState> = {}): SectionState {
  return { id, name: `Section ${id}`, color: null, order, collapsed: false, ...opts }
}

export function wt(id: string, branch: string, opts: Partial<WorktreeState> = {}): WorktreeState {
  return {
    id,
    branch,
    path: `/tmp/worktrees/${branch}`,
    parentBranch: "main",
    remote: "origin",
    createdAt: new Date(Date.now() - 3600_000).toISOString(),
    ...opts,
  }
}

export const baseStats: WorktreeGitStats = {
  worktreeId: "wt-1",
  files: 4,
  additions: 32,
  deletions: 8,
  ahead: 2,
  behind: 0,
}

export const wtProps = {
  active: false,
  pendingDelete: false,
  busy: false,
  activity: "idle" as const,
  stale: false,
  sessions: 1,
  grouped: false,
  groupStart: false,
  groupEnd: false,
  groupSize: 0,
  renaming: false,
  renameValue: "",
  closeKeybind: "⌘⇧W",
  openKeybind: "⌘⇧O",
  onClick: noop,
  onDelete: noop,
  onStartRename: noop,
  onRenameInput: noop,
  onCommitRename: noop,
  onCancelRename: noop,
  onRemoveStale: noop,
  onCopyPath: noop,
  onOpen: noop,
}

export const sectionProps = {
  onToggle: noop,
  onRename: noop,
  onDelete: noop,
  onSetColor: noop,
  onRenameEnd: noop,
  onMoveUp: noop,
  onMoveDown: noop,
}

/** DnD wrapper required by SectionHeader's createDroppable */
export function DndWrap(props: { children: any }) {
  return (
    <DragDropProvider>
      <DragDropSensors />
      {props.children}
    </DragDropProvider>
  )
}