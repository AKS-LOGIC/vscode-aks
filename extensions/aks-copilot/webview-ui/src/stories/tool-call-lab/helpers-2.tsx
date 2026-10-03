/** @jsxImportSource solid-js */
import { createEffect, createSignal, For } from "solid-js"
import { createStore } from "solid-js/store"
import type { Meta, StoryObj } from "storybook-solidjs-vite"
import type {
  AssistantMessage as SDKAssistantMessage,
  Part as SDKPart,
  ReasoningPart,
  TextPart,
  ToolPart,
} from "@aks-copilot/sdk/v2"
import { StoryProviders, defaultMockData, mockSessionValue } from "../StoryProviders"
import { AssistantMessage } from "../../components/chat/AssistantMessage"
import { ErrorDisplay } from "../../components/chat/ErrorDisplay"
import { PermissionDock } from "../../components/chat/PermissionDock"
import { QuestionDock } from "../../components/chat/QuestionDock"
import { RevertBanner } from "../../components/chat/RevertBanner"
import { StartupErrorBanner } from "../../components/chat/StartupErrorBanner"
import { SuggestBar } from "../../components/chat/SuggestBar"
import { registerExpandedTaskTool } from "../../components/chat/TaskToolExpanded"
import { TranscriptRowView } from "../../components/chat/TranscriptRow"
import { registerVscodeToolOverrides } from "../../components/chat/VscodeToolOverrides"
import { TurnOutcome } from "../../components/shared/TurnOutcome"
import { WorkingIndicator } from "../../components/shared/WorkingIndicator"
import { ServerContext } from "../../context/server"
import { SessionContext } from "../../context/session"
import type { TranscriptDiffRow } from "../../context/transcript-rows"
import type { PermissionRequest, QuestionRequest, SuggestionRequest } from "../../types/messages"
import { writeToolOpen } from "../../../../../aks-copilot-ui/src/components/tool-open-state"
import { SID, tool, MID, gapPatch, CHILD } from "./helpers-1"


export const server = {
  connectionState: () => "connected" as const,
  serverInfo: () => undefined,
  extensionVersion: () => "7.3.50",
  errorMessage: () => undefined,
  errorDetails: () => undefined,
  isConnected: () => true,
  profileData: () => null,
  deviceAuth: () => ({ status: "idle" as const }),
  startLogin: () => undefined,
  goToLogin: () => undefined,
  vscodeLanguage: () => "en",
  languageOverride: () => undefined,
  workspaceDirectory: () => "/project",
  gitInstalled: () => true,
}

export const diff: TranscriptDiffRow = {
  type: "diff",
  key: "matrix-diff",
  turn: "matrix-turn",
  partial: false,
  queued: false,
  live: false,
  message: {
    id: "matrix-diff-message",
    sessionID: SID,
    role: "assistant",
    createdAt: "2026-06-21T12:00:00.000Z",
  },
  diffs: [
    { file: "src/app.ts", before: "", after: "", additions: 4, deletions: 1, status: "modified" },
    { file: "src/theme.css", before: "", after: "", additions: 8, deletions: 0, status: "added" },
  ],
}

export const permissions: PermissionRequest[] = [
  {
    id: "matrix-permission-bash",
    sessionID: SID,
    toolName: "bash",
    patterns: ["bun test"],
    always: ["bun *"],
    args: {
      command: "bun test packages/aks-copilot-vscode/tests/unit",
      description: "Run extension unit tests",
      rules: ["bun *", "bun test *"],
    },
    tool: { messageID: MID, callID: "matrix-call-permission-bash" },
  },
  {
    id: "matrix-permission-edit",
    sessionID: SID,
    toolName: "edit",
    patterns: ["packages/aks-copilot-ui/src/components/message-part.css"],
    always: ["packages/aks-copilot-ui/src/components/*"],
    args: {
      filediff: {
        file: "packages/aks-copilot-ui/src/components/message-part.css",
        patch: gapPatch,
        additions: 1,
        deletions: 1,
      },
    },
    tool: { messageID: MID, callID: "matrix-call-permission-edit" },
  },
  {
    id: "matrix-permission-child",
    sessionID: CHILD,
    toolName: "bash",
    patterns: ["git status"],
    always: ["git status *"],
    args: { command: "git status", rules: ["git *", "git status"] },
    tool: { messageID: "matrix-task-child-message", callID: "matrix-call-permission-child" },
  },
]