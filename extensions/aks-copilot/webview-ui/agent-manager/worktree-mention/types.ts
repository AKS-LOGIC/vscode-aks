import type { Accessor } from "solid-js"
import type {
  ExtensionMessage,
  FileAttachment,
  SessionSearchItem,
  WebviewMessage,
} from "../../src/types/messages"
import type { MentionResult, WorktreeReference } from "../../src/hooks/file-mention-utils"

export interface VSCodeContext {
  postMessage: (message: WebviewMessage) => void
  onMessage: (handler: (message: ExtensionMessage) => void) => () => void
}

export interface WorktreeMention {
  /** Mentioned past chats, keyed by their `@title` token in the text. */
  mentionedSessions: Accessor<Map<string, SessionSearchItem>>
  sessionPicker: Accessor<boolean>
  sessionCandidates: Accessor<SessionSearchItem[]>
  modelPicker: Accessor<boolean>
  worktreePicker: Accessor<boolean>
  worktreeCandidates: Accessor<WorktreeReference[]>
  mentionResults: Accessor<MentionResult[]>
  mentionIndex: Accessor<number>
  showMention: Accessor<boolean>
  /** Tokens already inserted in the text, for the prompt highlight overlay. */
  highlightTokens: Accessor<Set<string>>
  onInput: (text: string, cursor: number) => void
  onKeyDown: (
    e: KeyboardEvent,
    textarea: HTMLTextAreaElement | undefined,
    setText: (text: string) => void,
    onSelect?: () => void,
  ) => boolean
  selectMention: (
    result: MentionResult,
    textarea: HTMLTextAreaElement,
    setText: (text: string) => void,
    onSelect?: () => void,
  ) => void
  selectSession: (
    session: SessionSearchItem,
    textarea: HTMLTextAreaElement,
    setText: (text: string) => void,
    onSelect?: () => void,
  ) => void
  selectWorktree: (
    worktree: WorktreeReference,
    textarea: HTMLTextAreaElement,
    setText: (text: string) => void,
    onSelect?: () => void,
  ) => void
  selectModelReference: (providerID: string, modelID: string) => void
  setMentionIndex: (index: number) => void
  closeMention: () => void
  /** Attachments for the prompt text the user is about to send. */
  parseAttachments: (text: string) => FileAttachment[]
}
