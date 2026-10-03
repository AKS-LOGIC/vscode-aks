import { createStore } from "solid-js/store"
import type { Draft, ReviewEvent } from "./types"

// Keep drafts and in-flight replies across thread collapse and panel remounts.
export const [drafts, setDrafts] = createStore<Record<string, Draft | undefined>>({})

export const blank: Draft = { body: "", open: false }

export const decisions: ReadonlyArray<{ event: ReviewEvent; action: string; label: string }> = [
  { event: "COMMENT", action: "review-comment", label: "agentManager.pr.review.comment" },
  { event: "APPROVE", action: "review-approve", label: "agentManager.pr.review.approve" },
  { event: "REQUEST_CHANGES", action: "review-request-changes", label: "agentManager.pr.review.requestChanges" },
]
