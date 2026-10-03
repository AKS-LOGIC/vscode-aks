import type { Accessor } from "solid-js"
import type { WorktreeReference } from "../file-mention-utils"
import type { VSCodeContext, FileMention } from "./types"
import type { Ctx } from "./context"
import { setupState } from "./state"
import { setupSearch } from "./search"
import { setupMentionList } from "./mention-list"
import { setupMentions } from "./mentions"
import { setupInsert } from "./insert"
import { setupInput } from "./input"
import { setupLifecycle } from "./lifecycle"

export function useFileMention(
  vscode: VSCodeContext,
  sessionID?: Accessor<string | undefined>,
  git?: Accessor<boolean>,
  worktrees?: Accessor<WorktreeReference[]>,
  modelKeys?: Accessor<Set<string>>,
): FileMention {
  const $ctx: Ctx = { vscode, sessionID, git, worktrees, modelKeys }
  setupState($ctx)
  setupSearch($ctx)
  setupMentionList($ctx)
  setupMentions($ctx)
  setupInsert($ctx)
  setupInput($ctx)
  setupLifecycle($ctx)
  return {
    mentionedPaths: $ctx.mentionedPaths,
    mentionedSessions: $ctx.mentionedSessions,
    mentionedModels: $ctx.mentionedModels,
    sessionPicker: $ctx.sessionPicker,
    sessionCandidates: $ctx.sessionCandidates,
    modelPicker: $ctx.modelPicker,
    worktreePicker: $ctx.worktreePicker,
    worktreeCandidates: $ctx.worktreeCandidates,
    selectWorktree: $ctx.selectWorktree,
    mentionResults: $ctx.mentionResults,
    mentionIndex: $ctx.mentionIndex,
    showMention: $ctx.showMention,
    onInput: $ctx.onInput,
    onKeyDown: $ctx.onKeyDown,
    selectMention: $ctx.selectMention,
    mentionQuery: $ctx.mentionQuery,
    setMentionIndex: $ctx.chooseIndex,
    closeMention: $ctx.closeMention,
    parseFileAttachments: $ctx.parseFileAttachments,
    addPaths: $ctx.addPaths,
    handleBackspace: $ctx.handleBackspace,
    handleArrowKey: $ctx.handleArrowKey,
    snapSelection: $ctx.snapSelection,
    seedFromText: $ctx.seedFromText,
    insertFilePickerResult: $ctx.insertFilePickerResult,
    seedFromParts: $ctx.seedFromParts,
    seedSessions: $ctx.seedSessions,
    selectSession: $ctx.selectSession,
    selectModelReference: $ctx.selectModelReference,
    insertDrop: $ctx.insertDrop,
  }
}
