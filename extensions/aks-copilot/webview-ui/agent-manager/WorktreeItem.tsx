/**
 * Sidebar worktree item with inline delete confirmation, HoverCard, rename, and stats.
 * Split into `WorktreeItem/` subcomponents; this path stays a stable barrel so imports don't change.
 */
export { WorktreeItem } from "./WorktreeItem/item"
export type { WorktreeItemProps } from "./WorktreeItem/types"
export { actionable, prBadgeIndicator, prChecksRunning } from "./WorktreeItem/helpers"
export type { PRBadgeIndicator } from "./WorktreeItem/helpers"
