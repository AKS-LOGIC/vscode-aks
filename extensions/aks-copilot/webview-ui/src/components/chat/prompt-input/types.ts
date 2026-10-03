import type { WorktreeReference } from "../../../hooks/file-mention-utils"

interface PromptInputProps {
  blocked?: () => boolean
  edit?: { sessionID: string; messageID: string }
  onEditReady?: (ready: boolean) => void
  onEditComplete?: () => void
  /** When true, session is busy only because a suggestion is pending — treat as idle for input */
  suggesting?: () => boolean
  /** When true, session is busy only because a question is pending — treat as idle for input */
  questioning?: () => boolean
  /** When true, defer prompt focus while switching to a pending question */
  deferFocusToQuestion?: () => boolean
  worktree?: boolean
  onUpdateBase?: () => void
  boxId?: string
  terminalContext?: () => string | undefined
  worktrees?: () => WorktreeReference[]
  pendingSessionID?: string
  /** Agent Manager can suppress automatic prompt focus when this session last
   *  used its side terminal instead. Other callers retain the old behavior. */
  focusOnDraftChange?: () => boolean
  onFocusChange?: (focused: boolean) => void
  resolveEmbeddedTerminal?: (context?: string) => Promise<string | undefined>
}

export type { PromptInputProps }
