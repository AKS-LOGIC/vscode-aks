// Icon/label maps shared by the conversation cards and timeline rows.
import type { PREventKind, ReviewerState } from "../../../../src/webview-shared/pr-types.ts"

export const REVIEWER_ICON: Record<ReviewerState, string> = {
  approved: "circle-check",
  changes_requested: "refresh",
  commented: "edit",
  pending: "dash",
}

export const REVIEWER_LABEL: Record<ReviewerState, string> = {
  approved: "Approved",
  changes_requested: "Changes requested",
  commented: "Commented",
  pending: "Pending",
}

export const EVENT_ICON: Record<PREventKind, string> = {
  merged: "git-merge",
  closed: "circle-x-outline",
  reopened: "circle-check",
  force_pushed: "arrow-right",
}
