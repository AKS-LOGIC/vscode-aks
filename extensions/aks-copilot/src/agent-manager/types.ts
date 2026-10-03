/**
 * Typed message contracts for the Agent Manager extension ↔ webview boundary.
 *
 * These types must stay in sync with webview-ui/src/types/messages.ts.
 * The webview side re-uses the types directly; this file provides the
 * extension-side equivalents so onMessage() and postToWebview() are
 * type-checked rather than relying on Record<string, unknown> casts.
 */

import type { SnapshotFileDiff } from "@aks-copilot/sdk/v2/client"
import type { DiffImage } from "../diff/types"
import type { BrowserElement } from "../services/browser-automation"
import type { Worktree, ManagedSession, Section } from "./WorktreeStateManager"
import type { WorktreeStats, LocalStats } from "./GitStatsPoller"
import type { ApplyConflict } from "./GitOps"
import type { BranchListItem, WorktreeSetupErrorCode } from "./git-import"
import type { OrphanDirectory, WorktreeHealth } from "./worktree-reconcile"
import type { RunStatus } from "./run/manager"
import type { TerminalFont } from "./terminal-font"
import type { ProjectSnapshot } from "./project/contexts"
import type { SidebarTarget } from "./project/route"
import type { TerminalDestination } from "./terminal-destination"
import type { ScriptTerminalView } from "./ScriptTerminalManager"
import type { BrowserFeedbackData } from "../shared/browser-feedback"
import type { WorktreeStatsMessage, WorktreeActivityMessage, WorktreeDeletedMessage, LocalStatsMessage, WorktreeSetupMessage, StateMessage, ProjectsMessage, SelectionActivatedMessage, ProjectParentMessage, ProjectSessionsMessage, TerminalCreatedMessage, TerminalRestartedMessage, TerminalClosedMessage, TerminalErrorMessage, TerminalDestinationChangedMessage, TerminalFontChangedMessage, ScriptTerminalsMessage, ErrorOutMessage, SessionAddedMessage, SessionForkedMessage, SessionClosedMessage } from "./types/out-messages-1"
import type { MultiVersionProgressMessage, SetSessionModelMessage, SendInitialMessage, BranchesMessage, ImportResultMessage, KeybindingsMessage, RepoInfoMessage, ApplyWorktreeDiffResultMessage, WorktreeDiffLoadingMessage, WorktreeDiffNoticeMessage, WorktreeDiffMessage, WorktreeDiffFileMessage, DocumentMessage, RevertWorktreeFileResultMessage, DiffBranchesMessage, PRStatusOutMessage, PRErrorOutMessage, CommentActionResultMessage, CommentReactionResultMessage, ActionOutMessage, BrowserStateMessage, BrowserInspectionMessage, BrowserDevtoolsMessage, RunStatusMessage } from "./types/out-messages-2"
import type { CreateWorktreeIn, RequestProjectsIn, AddProjectIn, CreateProjectIn, CloneProjectIn, RequestProjectParentIn, PickProjectParentIn, RemoveProjectIn, SelectProjectIn, ActivateSelectionIn, RememberTargetIn, SetProjectExpandedIn, DeleteWorktreeIn, RemoveStaleWorktreeIn, RestoreWorktreeIn, CleanOrphanDirectoriesIn, RevealPathIn, PromoteSessionIn, OpenLocallyIn, AddSessionToWorktreeIn, OpenSessionLocallyIn } from "./types/in-messages-1"
import type { CloseSessionIn, PersistSessionIn, ForgetSessionIn, ConfigureSetupScriptIn, ConfigureRunScriptIn, RunScriptIn, StopRunScriptIn, ShowTerminalIn, ShowLocalTerminalIn, ShowWorktreeTerminalIn, OpenWorktreeIn, CopyToClipboardIn, ShowExistingLocalTerminalIn, RequestRepoInfoIn, CreateMultiVersionIn, RenameWorktreeIn, OpenSettingsPanelIn, RequestStateIn, RequestBranchesIn, SetTabOrderIn, SetPinnedTabsIn, SetWorktreeOrderIn, SetSessionsCollapsedIn, SetSidebarCollapsedIn, SetReviewDiffStyleIn, SetReviewMarkdownRenderIn, SetDefaultBaseBranchIn } from "./types/in-messages-2"
import type { ImportFromBranchIn, ImportFromPRIn, RequestWorktreeDiffIn, ApplyWorktreeDiffIn, RequestWorktreeDiffFileIn, StartDiffWatchIn, StopDiffWatchIn, RevertWorktreeFileIn, RequestDiffBranchesIn, SetDiffBaseBranchIn, RefreshPRIn, OpenPRIn, CommentActionIn, CommentReactionIn, OpenSessionsIn, VisibleSessionIn, OpenFileIn, RequestDocumentIn, GenericOpenFileIn, PreviewImageIn, SaveImageIn, LoadMessagesIn, FileSourceIn } from "./types/in-messages-3"
import type { SendMessageIn, SendCommandIn, QuestionReplyIn, RequestSandboxDefaultIn, SetSandboxDefaultIn, ToggleSandboxIn, RequestTerminalContextIn, ClearSessionIn, ForkSessionIn, AbortIn, ContinueInWorktreeIn, CreateSectionIn, RenameSectionIn, DeleteSectionIn, SetSectionColorIn, ToggleSectionCollapsedIn, MoveToSectionIn, MoveSectionIn, TerminalCreateIn, TerminalCloseIn, TerminalStopIn, TerminalResizeIn, TerminalRestartIn, TerminalDestinationSelectedIn, BrowserRequestIn } from "./types/in-messages-4"
export type { SendMessageIn, SendCommandIn, QuestionReplyIn, RequestSandboxDefaultIn, SetSandboxDefaultIn, ToggleSandboxIn, RequestTerminalContextIn, ClearSessionIn, ForkSessionIn, AbortIn, ContinueInWorktreeIn, CreateSectionIn, RenameSectionIn, DeleteSectionIn, SetSectionColorIn, ToggleSectionCollapsedIn, MoveToSectionIn, MoveSectionIn, TerminalCreateIn, TerminalCloseIn, TerminalStopIn, TerminalResizeIn, TerminalRestartIn, TerminalDestinationSelectedIn, BrowserRequestIn } from "./types/in-messages-4"
export type { ImportFromBranchIn, ImportFromPRIn, RequestWorktreeDiffIn, ApplyWorktreeDiffIn, RequestWorktreeDiffFileIn, StartDiffWatchIn, StopDiffWatchIn, RevertWorktreeFileIn, RequestDiffBranchesIn, SetDiffBaseBranchIn, RefreshPRIn, OpenPRIn, CommentActionIn, CommentReactionIn, OpenSessionsIn, VisibleSessionIn, OpenFileIn, RequestDocumentIn, GenericOpenFileIn, PreviewImageIn, SaveImageIn, LoadMessagesIn, FileSourceIn } from "./types/in-messages-3"
export type { CloseSessionIn, PersistSessionIn, ForgetSessionIn, ConfigureSetupScriptIn, ConfigureRunScriptIn, RunScriptIn, StopRunScriptIn, ShowTerminalIn, ShowLocalTerminalIn, ShowWorktreeTerminalIn, OpenWorktreeIn, CopyToClipboardIn, ShowExistingLocalTerminalIn, RequestRepoInfoIn, CreateMultiVersionIn, RenameWorktreeIn, OpenSettingsPanelIn, RequestStateIn, RequestBranchesIn, SetTabOrderIn, SetPinnedTabsIn, SetWorktreeOrderIn, SetSessionsCollapsedIn, SetSidebarCollapsedIn, SetReviewDiffStyleIn, SetReviewMarkdownRenderIn, SetDefaultBaseBranchIn } from "./types/in-messages-2"
export type { CreateWorktreeIn, RequestProjectsIn, AddProjectIn, CreateProjectIn, CloneProjectIn, RequestProjectParentIn, PickProjectParentIn, RemoveProjectIn, SelectProjectIn, ActivateSelectionIn, RememberTargetIn, SetProjectExpandedIn, DeleteWorktreeIn, RemoveStaleWorktreeIn, RestoreWorktreeIn, CleanOrphanDirectoriesIn, RevealPathIn, PromoteSessionIn, OpenLocallyIn, AddSessionToWorktreeIn, OpenSessionLocallyIn } from "./types/in-messages-1"
export type { MultiVersionProgressMessage, SetSessionModelMessage, SendInitialMessage, BranchesMessage, ImportResultMessage, KeybindingsMessage, RepoInfoMessage, ApplyWorktreeDiffResultMessage, WorktreeDiffLoadingMessage, WorktreeDiffNoticeMessage, WorktreeDiffMessage, WorktreeDiffFileMessage, DocumentMessage, RevertWorktreeFileResultMessage, DiffBranchesMessage, PRStatusOutMessage, PRErrorOutMessage, CommentActionResultMessage, CommentReactionResultMessage, ActionOutMessage, BrowserStateMessage, BrowserInspectionMessage, BrowserDevtoolsMessage, RunStatusMessage } from "./types/out-messages-2"
export type { WorktreeStatsMessage, WorktreeActivityMessage, WorktreeDeletedMessage, LocalStatsMessage, WorktreeSetupMessage, StateMessage, ProjectsMessage, SelectionActivatedMessage, ProjectParentMessage, ProjectSessionsMessage, TerminalCreatedMessage, TerminalRestartedMessage, TerminalClosedMessage, TerminalErrorMessage, TerminalDestinationChangedMessage, TerminalFontChangedMessage, ScriptTerminalsMessage, ErrorOutMessage, SessionAddedMessage, SessionForkedMessage, SessionClosedMessage } from "./types/out-messages-1"

export type { TerminalFont }
export type { ProjectSnapshot }

/** Where a terminal lives: main tab strip or right-side inspector panel. */
export type TerminalPlacement = "tab" | "side"

// ---------------------------------------------------------------------------
// Shared payload types
// ---------------------------------------------------------------------------

export type ApplyDiffStatus = "checking" | "applying" | "success" | "conflict" | "error"

export type WorktreeDiffEntry = SnapshotFileDiff & {
  before?: string
  after?: string
  tracked?: boolean
  generatedLike?: boolean
  summarized?: boolean
  stamp?: string
  kind?: "image"
  image?: DiffImage
}

// ---------------------------------------------------------------------------
// PR status types
// ---------------------------------------------------------------------------

import type {
  PRState,
  ReviewDecision,
  CheckStatus,
  AggregateCheckStatus,
  PRCheck,
  PRCommentReply,
  PRComment,
  ReviewerState,
  PRReviewer,
  PRStatus,
  PRConversationComment,
  PRCommitItem,
  PREventItem,
  PREventKind,
  PRTimelineItem,
  PRReaction,
  PRReactionContent,
  PRMergeMethod,
  PRMergeability,
  PRMergeState,
  PRMergeStatus,
} from "../../webview-ui/agent-manager/pr/pr-types"

export type {
  PRState,
  ReviewDecision,
  CheckStatus,
  AggregateCheckStatus,
  PRCheck,
  PRCommentReply,
  PRComment,
  ReviewerState,
  PRReviewer,
  PRStatus,
  PRConversationComment,
  PRCommitItem,
  PREventItem,
  PREventKind,
  PRTimelineItem,
  PRReaction,
  PRReactionContent,
  PRMergeMethod,
  PRMergeability,
  PRMergeState,
  PRMergeStatus,
}

/** All messages the Agent Manager extension sends to the webview. */
export type AgentManagerOutMessage =
  | WorktreeDeletedMessage
  | import("../shared/pr-comment-actions").PRCommentResult
  | WorktreeActivityMessage
  | WorktreeStatsMessage
  | LocalStatsMessage
  | WorktreeSetupMessage
  | StateMessage
  | ProjectsMessage
  | SelectionActivatedMessage
  | ProjectParentMessage
  | ProjectSessionsMessage
  | ErrorOutMessage
  | SessionAddedMessage
  | SessionForkedMessage
  | SessionClosedMessage
  | MultiVersionProgressMessage
  | SetSessionModelMessage
  | SendInitialMessage
  | BranchesMessage
  | ImportResultMessage
  | KeybindingsMessage
  | RepoInfoMessage
  | ApplyWorktreeDiffResultMessage
  | WorktreeDiffLoadingMessage
  | WorktreeDiffNoticeMessage
  | WorktreeDiffMessage
  | WorktreeDiffFileMessage
  | DocumentMessage
  | RevertWorktreeFileResultMessage
  | DiffBranchesMessage
  | PRStatusOutMessage
  | PRErrorOutMessage
  | CommentActionResultMessage
  | CommentReactionResultMessage
  | ActionOutMessage
  | BrowserStateMessage
  | BrowserInspectionMessage
  | BrowserDevtoolsMessage
  | RunStatusMessage
  | TerminalCreatedMessage
  | TerminalRestartedMessage
  | TerminalClosedMessage
  | TerminalErrorMessage
  | TerminalDestinationChangedMessage
  | TerminalFontChangedMessage
  | ScriptTerminalsMessage

/** All messages the Agent Manager expects from the webview (onMessage input). */
export type AgentManagerInMessage =
  | import("../shared/pr-comment-actions").PRCommentRequest
  | import("../../webview-ui/src/types/messages/agent-manager").BaseUpdateRequest
  | CreateWorktreeIn
  | RequestProjectsIn
  | AddProjectIn
  | CreateProjectIn
  | CloneProjectIn
  | RequestProjectParentIn
  | PickProjectParentIn
  | RemoveProjectIn
  | SelectProjectIn
  | ActivateSelectionIn
  | RememberTargetIn
  | SetProjectExpandedIn
  | DeleteWorktreeIn
  | RemoveStaleWorktreeIn
  | RestoreWorktreeIn
  | CleanOrphanDirectoriesIn
  | RevealPathIn
  | PromoteSessionIn
  | OpenLocallyIn
  | OpenSessionLocallyIn
  | AddSessionToWorktreeIn
  | CloseSessionIn
  | PersistSessionIn
  | ForgetSessionIn
  | ForkSessionIn
  | ConfigureSetupScriptIn
  | ConfigureRunScriptIn
  | RunScriptIn
  | StopRunScriptIn
  | ShowTerminalIn
  | ShowLocalTerminalIn
  | ShowWorktreeTerminalIn
  | OpenWorktreeIn
  | CopyToClipboardIn
  | ShowExistingLocalTerminalIn
  | RequestRepoInfoIn
  | CreateMultiVersionIn
  | RenameWorktreeIn
  | OpenSettingsPanelIn
  | RequestStateIn
  | RequestBranchesIn
  | SetTabOrderIn
  | SetPinnedTabsIn
  | SetWorktreeOrderIn
  | SetSessionsCollapsedIn
  | SetSidebarCollapsedIn
  | SetReviewDiffStyleIn
  | SetReviewMarkdownRenderIn
  | SetDefaultBaseBranchIn
  | ImportFromBranchIn
  | ImportFromPRIn
  | RequestWorktreeDiffIn
  | RequestWorktreeDiffFileIn
  | ApplyWorktreeDiffIn
  | StartDiffWatchIn
  | StopDiffWatchIn
  | RevertWorktreeFileIn
  | RequestDiffBranchesIn
  | SetDiffBaseBranchIn
  | RefreshPRIn
  | OpenPRIn
  | CommentActionIn
  | CommentReactionIn
  | OpenSessionsIn
  | VisibleSessionIn
  | OpenFileIn
  | RequestDocumentIn
  | GenericOpenFileIn
  | PreviewImageIn
  | SaveImageIn
  | LoadMessagesIn
  | SendMessageIn
  | SendCommandIn
  | QuestionReplyIn
  | RequestSandboxDefaultIn
  | SetSandboxDefaultIn
  | ToggleSandboxIn
  | RequestTerminalContextIn
  | ClearSessionIn
  | AbortIn
  | ContinueInWorktreeIn
  | CreateSectionIn
  | RenameSectionIn
  | DeleteSectionIn
  | SetSectionColorIn
  | ToggleSectionCollapsedIn
  | MoveToSectionIn
  | MoveSectionIn
  | TerminalCreateIn
  | TerminalCloseIn
  | TerminalStopIn
  | TerminalResizeIn
  | TerminalRestartIn
  | TerminalDestinationSelectedIn
  | BrowserRequestIn
