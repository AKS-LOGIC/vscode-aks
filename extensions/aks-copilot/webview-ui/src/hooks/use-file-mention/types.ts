import type { Accessor } from "solid-js"
import type { FileAttachment, SessionSearchItem, WebviewMessage, ExtensionMessage } from "../../types/messages"
import type { MentionResult, PromptMentionDrop, WorktreeReference } from "../file-mention-utils"

export interface VSCodeContext {
  postMessage: (message: WebviewMessage) => void
  onMessage: (handler: (message: ExtensionMessage) => void) => () => void
}

export interface FileMention {
  mentionedPaths: Accessor<Set<string>>
  /** Mentioned past chats, keyed by their `@title` token in the text. */
  mentionedSessions: Accessor<Map<string, SessionSearchItem>>
  /** Mentioned model references, keyed by their `@providerID/modelID` token. */
  mentionedModels: Accessor<Set<string>>
  /** Whether the past-chat session picker (AM-style search) is open. */
  sessionPicker: Accessor<boolean>
  /** Directory-scoped past chats shown in the session picker. */
  sessionCandidates: Accessor<SessionSearchItem[]>
  /** Whether the inline model reference picker is open. */
  modelPicker: Accessor<boolean>
  worktreePicker: Accessor<boolean>
  worktreeCandidates: Accessor<WorktreeReference[]>
  selectWorktree: (
    worktree: WorktreeReference,
    textarea: HTMLTextAreaElement,
    setText: (text: string) => void,
    onSelect?: () => void,
  ) => void
  mentionResults: Accessor<MentionResult[]>
  mentionIndex: Accessor<number>
  /** The in-progress query, or null when the menu is closed. Empty for a bare "@". */
  mentionQuery: Accessor<string | null>
  showMention: Accessor<boolean>
  onInput: (val: string, cursor: number) => void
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
  setMentionIndex: (index: number) => void
  closeMention: () => void
  parseFileAttachments: (text: string) => FileAttachment[]
  /** Register paths as active mentions (used by drag-and-drop). Pass cwd to ensure buildFileAttachments resolves correctly. */
  addPaths: (paths: string[], cwd: string) => void
  /**
   * Handle backspace for atomic mention removal. Returns true if the
   * event was consumed.
   */
  handleBackspace: (
    e: KeyboardEvent,
    textarea: HTMLTextAreaElement | undefined,
    setText: (text: string) => void,
    adjust?: () => void,
  ) => boolean
  /**
   * Skip the cursor over a mention when pressing ArrowLeft/ArrowRight.
   * Returns true if the event was consumed.
   */
  handleArrowKey: (e: KeyboardEvent, textarea: HTMLTextAreaElement | undefined) => boolean
  /**
   * Snap a partial text selection so it fully covers any mention that is
   * only partially selected. Call from the textarea's onSelect handler.
   */
  snapSelection: (textarea: HTMLTextAreaElement) => void
  /** Seed known paths from existing text (e.g. after undo restores a draft). */
  seedFromText: (text: string) => void
  /** Insert a file-picker result at the stored cursor position. Ignored unless requestId matches the pending request. */
  insertFilePickerResult: (path: string, requestId: string) => void
  /**
   * Seed known paths from a set of already-confirmed exact paths (e.g. a
   * reverted message's file attachments), then prune against `text`. Prefer
   * this over seedFromText when exact paths are available, since seedFromText
   * cannot correctly rediscover paths containing spaces from raw text alone.
   */
  seedFromParts: (paths: string[], text: string) => void
  /**
   * Seed mentioned past chats (e.g. from a reverted message's session
   * attachments), then prune against `text`.
   */
  seedSessions: (sessions: SessionSearchItem[], text: string) => void
  /** Insert a session picked from the past-chat picker as an @-mention. */
  selectSession: (
    session: SessionSearchItem,
    textarea: HTMLTextAreaElement,
    setText: (text: string) => void,
    onSelect?: () => void,
  ) => void
  /** Insert a model reference picked from the model picker as an @-mention. */
  selectModelReference: (providerID: string, modelID: string, onSelect?: () => void) => void
  /** Insert a dragged reference at the caret (no open @ query). Returns true when inserted. */
  insertDrop: (
    drop: PromptMentionDrop,
    textarea: HTMLTextAreaElement,
    setText: (text: string) => void,
    cwd: string,
    onSelect?: () => void,
  ) => boolean
}
