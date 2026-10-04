import { running, strongest } from "../../../src/shared/session-activity"
import type { WorktreeGitStats } from "../../src/types/messages"
import type { WorktreeItemProps } from "./types"

export const hasStats = (s: WorktreeGitStats | undefined): s is WorktreeGitStats =>
  !!s && (s.files > 0 || s.additions > 0 || s.deletions > 0 || s.ahead > 0 || s.behind > 0)

/** Reactive presentation facts derived from a worktree's props. */
export function createWorktreeVisuals(props: WorktreeItemProps) {
  const state = () =>
    strongest([
      props.activity,
      !props.completed && (props.busy || props.runStatus?.state === "running") ? "busy" : "idle",
    ])
  /** Any health problem worth surfacing on the row, actionable or merely indeterminate. */
  const problem = () => props.stale || props.health !== undefined
  /** `unavailable` is "not checked", so it gets a question mark rather than a warning triangle. */
  const badge = () => (props.health === "unavailable" ? "help" : "warning")
  const blocked = () =>
    props.completed ||
    props.busy ||
    props.blocked ||
    running(state()) ||
    props.runStatus?.state === "running" ||
    props.runStatus?.state === "stopping"
  /** Worktree directory basename shown in the hover card (e.g. "decorous-taker"). */
  const name = () => {
    const p = props.worktree.path.replace(/[\\/]+$/, "")
    const i = Math.max(p.lastIndexOf("/"), p.lastIndexOf("\\"))
    return i >= 0 ? p.slice(i + 1) : p
  }
  return { state, problem, badge, blocked, name }
}
