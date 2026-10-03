import type { FileAttachment, Message, MessageLoadMode, Part } from "../../types/messages"
import { Identifier } from "../../utils/id"
import {
  feedbackMetadata,
  partFeedback,
  type BrowserFeedbackData,
  type BrowserReference,
} from "../../../../src/shared/browser-feedback"
import type { ReviewCommentEntry, ReviewMessageData } from "../../../../src/shared/review-comments"
import { partInjected } from "../../../../src/shared/injected-prompt"

export const SNAPSHOT_PROGRESS_TEXT = "Initializing snapshot..."

export type MessageMutation = Exclude<MessageLoadMode, "focus"> | "append" | "update"

export interface MessagePageState {
  loadingInitial: boolean
  loadingOlder: boolean
  before?: string
  hasMore: boolean
  lastMutation?: MessageMutation
}

export const emptyPageState: MessagePageState = {
  loadingInitial: false,
  loadingOlder: false,
  hasMore: false,
}

/** Remove ids from a Set immutably, returning the original when nothing changed. */
export function dropSet(prev: Set<string>, ids: Iterable<string>): Set<string> {
  const next = new Set(prev)
  for (const id of ids) next.delete(id)
  return next.size === prev.size ? prev : next
}

export function messageParts(messages: Message[]): Record<string, Part[]> {
  const parts: Record<string, Part[]> = {}
  for (const msg of messages) {
    if (msg.parts && msg.parts.length > 0) parts[msg.id] = msg.parts
  }
  return parts
}

export function optimistic(
  id: string,
  text: string,
  files?: FileAttachment[],
  review?: ReviewMessageData,
  browser?: BrowserFeedbackData,
): Part[] {
  const parts: Part[] = []
  if (text) {
    parts.push({
      type: "text",
      id: Identifier.ascending("part"),
      messageID: id,
      text,
      metadata: feedbackMetadata(review, browser),
    })
  }
  for (const file of files ?? []) {
    parts.push({
      type: "file",
      id: Identifier.ascending("part"),
      messageID: id,
      mime: file.mime,
      url: file.url,
      filename: file.filename,
      source: file.source,
    })
  }
  return parts
}

/** Prompt input state rebuilt from a reverted user message's parts. */
export interface RevertPromptState {
  text: string
  paths: string[]
  sessions: Array<{ id: string; title: string; updated: number }>
  images: Array<{ dataUrl: string; mime: string; filename?: string }>
  review: ReviewCommentEntry[]
  browser: BrowserReference[]
}

/**
 * Extract the prompt content of a user message for restoration into the input
 * box after a revert. Inline images are returned as data URLs so PromptInput
 * can re-attach them without re-uploading.
 */
export function revertPromptState(parts: readonly Part[]): RevertPromptState {
  const files = parts.filter((p): p is Extract<Part, { type: "file" }> => p.type === "file")
  const feedback = parts
    .filter((p): p is Extract<Part, { type: "text" }> => p.type === "text" && !p.synthetic)
    .map((p) => partFeedback(p.metadata, p.text))
    .filter((p): p is NonNullable<typeof p> => p !== undefined)
  return {
    text: parts
      .filter((p) => p.type === "text" && !(p as { synthetic?: boolean }).synthetic)
      .map((p) => {
        if (p.type !== "text") return ""
        const injected = partInjected(p.metadata)
        if (injected) return injected.title.startsWith("/") ? injected.title : ""
        return partFeedback(p.metadata, p.text)?.body ?? p.text
      })
      .join(""),
    paths: files.map((p) => p.source?.path).filter((p): p is string => !!p && !p.startsWith("session:")),
    sessions: files
      .filter((p) => p.url.startsWith("session:"))
      .map((p) => ({
        id: p.url.slice("session:".length),
        title: p.source?.text?.value.replace(/^@/, "") ?? p.filename ?? p.url,
        updated: 0,
      })),
    images: files
      .filter((p) => p.mime.startsWith("image/") && p.url.startsWith("data:"))
      .map((p) => ({ dataUrl: p.url, mime: p.mime, filename: p.filename })),
    review: feedback.flatMap((p) => p.review?.comments ?? []),
    browser: feedback.flatMap((p) => p.browserFeedback?.references ?? []),
  }
}

type SnapshotPart = {
  type?: string
  text?: string
  synthetic?: boolean
}

export function snapshotProgress(part: SnapshotPart | undefined): boolean {
  if (part?.type !== "text") return false
  if (!part.synthetic) return false
  return (part.text ?? "").includes("Initializing snapshot")
}
