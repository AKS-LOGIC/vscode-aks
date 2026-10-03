import type { FileAttachment, SessionSearchItem } from "../../types/messages"
import { syncMentionedPaths } from "./paths"

/** Single-line, safe display/filename forms for a session mention. */
export function sessionMentionText(title: string) {
  return title.replace(/\s+/g, " ").trim()
}

/** Return a stable visible token, adding a suffix only when titles collide. */
export function sessionMentionToken(session: SessionSearchItem, known: Map<string, SessionSearchItem>) {
  const existing = [...known].find(([, item]) => item.id === session.id)
  if (existing) return existing[0]

  const title = sessionMentionText(session.title)
  if (!known.has(title)) return title

  for (let index = 2; ; index++) {
    const token = `${title} (${index})`
    if (!known.has(token)) return token
  }
}

export function sessionMentionFilename(title: string, id: string) {
  const slug = sessionMentionText(title)
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 50)
  return `${slug || id}.md`
}

/** The inline token for referencing a model: `@providerID/modelID`. */
export function modelReferenceToken(providerID: string, modelID: string) {
  return `${providerID}/${modelID}`
}

/**
 * Sync mentioned sessions against the current text: drop entries whose
 * `@title` token is no longer present.
 */
export function syncMentionedSessions(
  prev: Map<string, SessionSearchItem>,
  text: string,
): Map<string, SessionSearchItem> {
  const kept = syncMentionedPaths(new Set(prev.keys()), text)
  return new Map([...prev].filter(([token]) => kept.has(token)))
}

/**
 * Build FileAttachment objects for mentioned past chats. The `session:` URL
 * is resolved server-side at prompt time into the session's transcript.
 */
export function buildSessionAttachments(text: string, mentioned: Map<string, SessionSearchItem>): FileAttachment[] {
  const result: FileAttachment[] = []
  for (const [token, session] of mentioned) {
    const mention = `@${token}`
    const idx = text.indexOf(mention)
    if (idx === -1) continue
    const url = `session:${session.id}`
    result.push({
      mime: "text/plain",
      url,
      filename: sessionMentionFilename(token, session.id),
      source: {
        type: "file",
        path: url,
        text: { value: mention, start: idx, end: idx + mention.length },
      },
    })
  }
  return result
}
