/** @jsxImportSource solid-js */
/**
 * Composite visual regression stories for the aks-copilot-vscode webview.
 *
 * These test the *composed* UI — how aks-copilot-ui components look together
 * in the extension webview context with extension-specific styling,
 * inline permission prompts, and tool card overrides.
 */

import type { Meta, StoryObj } from "storybook-solidjs-vite"
import type { AssistantMessage as SDKAssistantMessage, ReasoningPart, TextPart, ToolPart } from "@aks-copilot/sdk/v2"
import { StoryProviders, defaultMockData, mockSessionValue } from "../StoryProviders"
import { AssistantMessage } from "../../components/chat/AssistantMessage"
import { For } from "solid-js"
import { createStore } from "solid-js/store"
import { TranscriptRowView } from "../../components/chat/TranscriptRow"
import { messageTurns } from "../../context/session-queue"
import { transcriptRows } from "../../context/transcript-rows"
import { ChatView } from "../../components/chat/ChatView"
import { Part } from "@aks-copilot/ui/message-part"
import { AgentAvatarPalette } from "@aks-copilot/ui/agent-avatar"
import { registerVscodeToolOverrides } from "../../components/chat/VscodeToolOverrides"
import { SessionContext } from "../../context/session"
import { ServerContext } from "../../context/server"
import type { PermissionRequest, QuestionRequest } from "../../types/messages"
import { SESSION_ID, ASST_MSG_ID, now, baseAssistantMessage } from "./helpers-1"


export const dockPermission: PermissionRequest = {
  id: "perm-dock-001",
  sessionID: SESSION_ID,
  toolName: "write",
  patterns: ["src/main.tsx", "src/utils.ts"],
  always: ["*"],
  args: {},
  // No `tool` field — this is a non-tool (dock) permission
}

export const skillShellPermission: PermissionRequest = {
  id: "perm-skill-shell-001",
  sessionID: SESSION_ID,
  toolName: "bash",
  // patterns are the decomposed sub-commands (for authorization); the prompt displays the
  // verbatim per-placeholder commands from args.commands, and names the skill via args.skill.
  patterns: ["git rev-parse --abbrev-ref HEAD", "printf INJECTED_OK"],
  always: [],
  args: {
    skillShell: true,
    skill: "git-status",
    commands: ["git rev-parse --abbrev-ref HEAD", "printf INJECTED_OK"],
  },
  tool: { messageID: ASST_MSG_ID, callID: "call-skill-shell-001" },
}

// ---------------------------------------------------------------------------
// Question fixtures
// ---------------------------------------------------------------------------

export const questionRequest: QuestionRequest = {
  id: "question-001",
  sessionID: SESSION_ID,
  questions: [
    {
      question: "Which testing framework should I use for this project?",
      header: "Choose a framework",
      options: [
        { label: "Vitest", description: "Fast, Vite-native unit testing" },
        { label: "Jest", description: "Widely adopted, rich ecosystem" },
        { label: "Playwright", description: "End-to-end browser testing" },
        { label: "Bun test", description: "Built-in, zero config" },
      ],
    },
  ],
  tool: { messageID: ASST_MSG_ID, callID: "call-question-001" },
}

export const questionToolPart: ToolPart = {
  id: "part-question-001",
  sessionID: SESSION_ID,
  messageID: ASST_MSG_ID,
  type: "tool",
  callID: "call-question-001",
  tool: "question",
  state: {
    status: "running",
    input: { question: "Which testing framework?", options: [] },
    title: "Asking question",
    metadata: {},
    time: { start: now - 1000 },
  },
}

export const questionDismissedPart: ToolPart = {
  id: "part-question-dismissed-001",
  sessionID: SESSION_ID,
  messageID: ASST_MSG_ID,
  type: "tool",
  callID: "call-question-dismissed-001",
  tool: "question",
  state: {
    status: "error",
    input: { question: "Which testing framework?", options: [] },
    error: "Error: User dismissed this question",
    metadata: {},
    time: { start: now - 2000, end: now - 1500 },
  },
}

// ---------------------------------------------------------------------------
// Todo tool parts
// ---------------------------------------------------------------------------

export const todoWritePending: ToolPart = {
  id: "part-todo-001",
  sessionID: SESSION_ID,
  messageID: ASST_MSG_ID,
  type: "tool",
  callID: "call-todo-001",
  tool: "todowrite",
  state: {
    status: "pending",
    input: {
      todos: [
        { id: "1", content: "Create a haiku about Jan", status: "pending" },
        { id: "2", content: "Create a poem about Henk", status: "pending" },
      ],
    },
  } as any,
}

export const todoWriteCompleted: ToolPart = {
  id: "part-todo-002",
  sessionID: SESSION_ID,
  messageID: ASST_MSG_ID,
  type: "tool",
  callID: "call-todo-002",
  tool: "todowrite",
  state: {
    status: "completed",
    input: {
      todos: [
        { id: "1", content: "Create a haiku about Jan", status: "completed" },
        { id: "2", content: "Create a poem about Henk", status: "in_progress" },
      ],
    },
    output: "Updated 2 todos",
    title: "Updated to-dos",
    metadata: {
      todos: [
        { id: "1", content: "Create a haiku about Jan", status: "completed" },
        { id: "2", content: "Create a poem about Henk", status: "in_progress" },
      ],
    },
    time: { start: now - 3000, end: now - 2800 },
  },
}

export const docsTodos = [
  {
    id: "1",
    content: "Project setup and core architecture (package.json, tsconfig, documentation, type definitions)",
    status: "completed",
  },
  {
    id: "2",
    content: "Configuration system (scraper config, targets.json, validation utilities)",
    status: "completed",
  },
  {
    id: "3",
    content: "Core scraping engine (browser manager, orchestrator, selector engine, content extractor)",
    status: "completed",
  },
  {
    id: "4",
    content: "Utility modules (DOM utils, retry logic, URL handling, validation)",
    status: "completed",
  },
  { id: "5", content: "CLI interface implementation", status: "in_progress" },
  { id: "6", content: "Storage layer implementation (database and file storage)", status: "pending" },
  { id: "7", content: "Chart extractors for specific chart types", status: "pending" },
  { id: "8", content: "Logging and error handling systems", status: "pending" },
  { id: "9", content: "Test suites (unit and integration tests)", status: "pending" },
  { id: "10", content: "Main entry point and final integration", status: "pending" },
]

export const todoWriteDocsOverview: ToolPart = {
  id: "part-todo-docs-001",
  sessionID: SESSION_ID,
  messageID: ASST_MSG_ID,
  type: "tool",
  callID: "call-todo-docs-001",
  tool: "todowrite",
  state: {
    status: "completed",
    input: { todos: docsTodos },
    output: "Updated 10 todos",
    title: "Todo List Updated",
    metadata: { todos: docsTodos },
    time: { start: now - 3000, end: now - 2800 },
  },
}

export const compactTodos = docsTodos.map((todo, index) =>
  index < 5 ? { ...todo, status: "completed" } : { ...todo, status: index === 5 ? "pending" : todo.status },
)
export const compactViewTodos = compactTodos.slice(3, 6).map((todo, index) => ({ ...todo, changed: index === 1 }))

export const todoWriteCompactUpdate: ToolPart = {
  id: "part-todo-compact-001",
  sessionID: SESSION_ID,
  messageID: ASST_MSG_ID,
  type: "tool",
  callID: "call-todo-compact-001",
  tool: "todowrite",
  state: {
    status: "completed",
    input: { todos: compactTodos },
    output: "Updated 10 todos",
    title: "Todo List Updated",
    metadata: {
      todos: compactTodos,
      view: {
        mode: "compact",
        todos: compactViewTodos,
        hiddenBefore: 3,
        hiddenAfter: 4,
        changed: 1,
      },
    },
    time: { start: now - 3000, end: now - 2800 },
  },
}

export const todoWritePermission: PermissionRequest = {
  id: "perm-todo-001",
  sessionID: SESSION_ID,
  toolName: "todowrite",
  patterns: ["*"],
  always: ["*"],
  args: {},
  tool: { messageID: ASST_MSG_ID, callID: "call-todo-001" },
}

// ---------------------------------------------------------------------------
// Data helpers
// ---------------------------------------------------------------------------

export function dataWith(parts: any[], permissions?: PermissionRequest[]) {
  return {
    ...defaultMockData,
    message: {
      [SESSION_ID]: [baseAssistantMessage],
    },
    part: {
      [ASST_MSG_ID]: parts,
    },
    permission: permissions ? { [SESSION_ID]: permissions } : {},
  }
}

// ---------------------------------------------------------------------------
// 12. Permission dock — edit tool with file patterns
// ---------------------------------------------------------------------------

export const editPermission: PermissionRequest = {
  id: "perm-edit-001",
  sessionID: SESSION_ID,
  toolName: "edit",
  patterns: ["src/components/App.tsx", "src/utils/helpers.ts"],
  always: ["*"],
  args: {
    filediff: {
      file: "src/components/App.tsx",
      patch:
        '===================================================================\n--- src/components/App.tsx\n+++ src/components/App.tsx\n@@ -1,3 +1,4 @@\n import { Button } from "@aks-copilot/ui/button"\n+import { Card } from "@aks-copilot/ui/card"\n \n export function App() {\n',
      additions: 1,
      deletions: 0,
    },
  },
  tool: { messageID: ASST_MSG_ID, callID: "call-edit-001" },
}