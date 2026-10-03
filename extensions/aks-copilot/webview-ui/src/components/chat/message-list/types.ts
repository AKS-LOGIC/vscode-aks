/**
 * Shared prop types for the MessageList split. Declared in one place so the
 * view and the row factory can import it without a dependency cycle.
 */

import type { Accessor, JSX } from "solid-js"
import type { QuestionRequest, SuggestionRequest } from "../../../types/messages"

export interface MessageListProps {
  onSelectSession?: (id: string) => boolean | void
  isSessionOpen?: (id: string) => boolean
  onShowHistory?: () => void
  onForkMessage?: (sessionId: string, messageId: string) => void
  onEditMessage?: (sessionID: string, messageID: string) => void
  onScrollToBottomReady?: (handler: (() => void) | undefined) => void
  /** Non-tool question requests to render inline at the bottom of the message list */
  questions?: () => QuestionRequest[]
  /** Non-tool suggestion requests to render inline at the bottom of the message list */
  suggestions?: () => SuggestionRequest[]
  /** When true (subagent viewer), replace the welcome screen with an initializing indicator */
  readonly?: boolean
  /** Whether inline questions and suggestions are actionable on this surface. */
  interactivePrompts?: boolean
  queuedDisabled?: boolean
  editDisabled?: boolean
  /** Optionally replace the standard welcome content while the conversation is empty. */
  emptyState?: () => JSX.Element
  introduction?: boolean
  /** Announce transcript changes as a live log. Disable for multi-session surfaces with concurrent streams. */
  announce?: boolean
  sessionID?: Accessor<string | undefined>
}
