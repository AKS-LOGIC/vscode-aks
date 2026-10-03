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


registerExpandedTaskTool()
registerVscodeToolOverrides()

export const SID = "tool-call-lab-session"
export const MID = "tool-call-lab-message"
export const CHILD = "tool-call-lab-explore-child"
export const RUNNING = "tool-call-lab-running-child"
export const STARTING = "tool-call-lab-starting-child"
export const stamp = Date.now()

export const base: SDKAssistantMessage = {
  id: MID,
  sessionID: SID,
  role: "assistant",
  parentID: "tool-call-lab-user-message",
  time: { created: stamp - 9000, completed: stamp - 1000 },
  modelID: "anthropic/claude-sonnet-4-6",
  providerID: "kilo",
  mode: "default",
  agent: "default",
  path: { cwd: "/project", root: "/project" },
  cost: 0.0021,
  tokens: { total: 742, input: 386, output: 356, reasoning: 0, cache: { read: 0, write: 0 } },
}

export const hits = [
  'packages/aks-copilot-ui/src/components/message-part.tsx:1847: <div data-component="tool-output">',
  'packages/aks-copilot-ui/src/components/basic-tool.css:250: [data-component="tool-output"]',
  "packages/aks-copilot-vscode/webview-ui/src/components/chat/VscodeToolOverrides.tsx:141: background process output",
].join("\n")

export const proc = [
  "pid: 48122",
  "status: running",
  "cwd: /project",
  "command: bun run --cwd packages/aks-copilot-vscode storybook",
  "last_output:",
  "Storybook 9.0.18 for solid-vite started",
  "Local: http://localhost:6007/",
].join("\n")

export function completed(
  input: Record<string, unknown>,
  title: string,
  value: string,
  metadata: Record<string, unknown> = {},
): ToolPart["state"] {
  return {
    status: "completed",
    input,
    output: value,
    title,
    metadata,
    time: { start: stamp - 5000, end: stamp - 4400 },
  }
}

export function running(
  input: Record<string, unknown>,
  title: string,
  metadata: Record<string, unknown> = {},
): ToolPart["state"] {
  return {
    status: "running",
    input,
    title,
    metadata,
    time: { start: stamp - 5000 },
  }
}

export function failed(input: Record<string, unknown>, value: string): ToolPart["state"] {
  return {
    status: "error",
    input,
    error: value,
    metadata: {},
    time: { start: stamp - 3600, end: stamp - 3400 },
  }
}

export function tool(id: string, call: string, name: string, state: ToolPart["state"]): ToolPart {
  return {
    id,
    sessionID: SID,
    messageID: MID,
    type: "tool",
    callID: call,
    tool: name,
    state,
  }
}

export function text(id: string, value: string): TextPart {
  return {
    id,
    sessionID: SID,
    messageID: MID,
    type: "text",
    text: value,
  }
}

export function reasoning(id: string, value: string): ReasoningPart {
  return {
    id,
    sessionID: SID,
    messageID: MID,
    type: "reasoning",
    text: value,
    time: { start: stamp - 6800, end: stamp - 6200 },
  }
}

export function bash(id: string, call: string, description: string, command: string, output: string): ToolPart {
  return tool(id, call, "bash", completed({ description, command }, description, output))
}

export function done(
  id: string,
  name: string,
  input: Record<string, unknown>,
  title: string,
  output = "",
  metadata: Record<string, unknown> = {},
) {
  return tool(`matrix-${id}`, `matrix-call-${id}`, name, completed(input, title, output, metadata))
}

export const gapPatch = [
  "===================================================================",
  "--- packages/aks-copilot-ui/src/components/message-part.css",
  "+++ packages/aks-copilot-ui/src/components/message-part.css",
  "@@ -560,5 +560,5 @@",
  ' html[data-theme="aks-copilot-vscode"] [data-component="reasoning-part"] {',
  '   [data-component="collapsible"].tool-collapsible {',
  "-    gap: 4px;",
  "+    gap: 8px;",
  "   }",
  " }",
].join("\n")

export const writePatch = [
  "===================================================================",
  "--- packages/aks-copilot-vscode/webview-ui/src/stories/tool-call-lab.stories.tsx",
  "+++ packages/aks-copilot-vscode/webview-ui/src/stories/tool-call-lab.stories.tsx",
  "@@ -1,3 +1,4 @@",
  " /** @jsxImportSource solid-js */",
  ' import { For } from "solid-js"',
  ' import type { Meta, StoryObj } from "storybook-solidjs-vite"',
  '+import { AssistantMessage } from "../components/chat/AssistantMessage"',
].join("\n")

export const tailPatch = [
  "===================================================================",
  "--- packages/aks-copilot-vscode/webview-ui/src/components/chat/MessageList.tsx",
  "+++ packages/aks-copilot-vscode/webview-ui/src/components/chat/MessageList.tsx",
  "@@ -1,1 +1,1 @@",
  "-const old = true",
  "+const next = true",
].join("\n")

export const blockQuestions: QuestionRequest[] = [
  {
    id: "matrix-question-request",
    sessionID: SID,
    questions: [
      {
        question: "Which visual family should this new block follow?",
        header: "Block Style",
        options: [
          { label: "Tool row", description: "Compact header with dark expanded output" },
          { label: "Inline card", description: "Standalone VS Code prompt-style card" },
        ],
      },
    ],
    tool: { messageID: MID, callID: "matrix-call-question-active" },
  },
]

export const blockSuggestions: SuggestionRequest[] = [
  {
    id: "matrix-suggestion-request",
    sessionID: SID,
    text: "Run a local visual review after checking this block matrix.",
    actions: [
      { label: "Review UI", prompt: "/review uncommitted" },
      { label: "Open Storybook", prompt: "Inspect the Tool Call Lab Block Matrix story" },
    ],
    tool: { messageID: MID, callID: "matrix-call-suggest-active" },
  },
]

export const standaloneQuestion: QuestionRequest = {
  id: "matrix-question-standalone",
  sessionID: SID,
  questions: [
    {
      question: "Which targets should this review include?",
      header: "Targets",
      multiple: true,
      custom: true,
      options: [
        { label: "CLI", description: "Core agent runtime" },
        { label: "VS Code", description: "Extension webview" },
      ],
    },
  ],
}

export const failedSuggestion: SuggestionRequest = {
  id: "matrix-suggestion-failed",
  sessionID: SID,
  text: "Re-run the failed visual review.",
  actions: [{ label: "Retry review", prompt: "/review uncommitted" }],
}

export const genericError: NonNullable<SDKAssistantMessage["error"]> = {
  name: "UnknownError",
  data: { message: "Provider request failed before the assistant could finish." },
}

export const paidError: NonNullable<SDKAssistantMessage["error"]> = {
  name: "APIError",
  data: {
    message: "Unauthorized",
    statusCode: 401,
    isRetryable: false,
    responseBody: '{"error":{"code":"PAID_MODEL_AUTH_REQUIRED"}}',
  },
}

export const limitError: NonNullable<SDKAssistantMessage["error"]> = {
  name: "APIError",
  data: {
    message: "Promotion limit reached",
    statusCode: 429,
    isRetryable: false,
    responseBody: '{"error":{"code":"PROMOTION_MODEL_LIMIT_REACHED"}}',
  },
}