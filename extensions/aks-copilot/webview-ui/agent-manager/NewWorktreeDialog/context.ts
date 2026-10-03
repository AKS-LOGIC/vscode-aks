import type { NewWorktreeProps } from "./types"

/**
 * Shared mutable surface for the New Worktree dialog. Each install module
 * attaches its slice of state and behavior to this object during setup, so the
 * registration order can mirror the original component body exactly.
 */
export interface NewWorktreeContext {
  props: NewWorktreeProps
  [key: string]: any
}
