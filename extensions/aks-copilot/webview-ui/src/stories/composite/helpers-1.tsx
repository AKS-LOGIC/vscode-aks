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


// Register VS Code tool overrides (bash expanded by default, etc.)
registerVscodeToolOverrides()

// ---------------------------------------------------------------------------
// Shared constants
// ---------------------------------------------------------------------------

export const SESSION_ID = "story-session-001"
export const ASST_MSG_ID = "asst-msg-001"
export const now = Date.now()

export const baseAssistantMessage: SDKAssistantMessage = {
  id: ASST_MSG_ID,
  sessionID: SESSION_ID,
  role: "assistant",
  parentID: "user-msg-001",
  time: { created: now - 9000, completed: now - 5000 },
  modelID: "claude-sonnet-4-20250514",
  providerID: "anthropic",
  mode: "default",
  agent: "default",
  path: { cwd: "/project", root: "/project" },
  cost: 0.0023,
  tokens: { total: 512, input: 256, output: 256, reasoning: 0, cache: { read: 0, write: 0 } },
}

export const titleOnlyReasoning: ReasoningPart = {
  id: "part-reasoning-title-only",
  sessionID: SESSION_ID,
  messageID: ASST_MSG_ID,
  type: "reasoning",
  text: "**Assessing search behavior**\n\n<!-- -->",
  time: { start: now - 7000, end: now - 6500 },
}

// ---------------------------------------------------------------------------
// Tool parts
// ---------------------------------------------------------------------------

export const globPending = {
  id: "part-glob-001",
  sessionID: SESSION_ID,
  messageID: ASST_MSG_ID,
  type: "tool",
  callID: "call-glob-001",
  tool: "glob",
  state: {
    status: "pending",
    input: { pattern: "**/*.md", path: "." },
    metadata: {},
    time: { start: now - 3000 },
  },
}

export const readCompleted: ToolPart = {
  id: "part-read-001",
  sessionID: SESSION_ID,
  messageID: ASST_MSG_ID,
  type: "tool",
  callID: "call-read-001",
  tool: "read",
  state: {
    status: "completed",
    input: { filePath: "src/main.tsx" },
    output: 'import { render } from "solid-js/web"\nrender(() => <App />, document.getElementById("root")!)',
    title: "Read file",
    metadata: {},
    time: { start: now - 8000, end: now - 7500 },
  },
}

export const grepCompleted: ToolPart = {
  id: "part-grep-001",
  sessionID: SESSION_ID,
  messageID: ASST_MSG_ID,
  type: "tool",
  callID: "call-grep-001",
  tool: "grep",
  state: {
    status: "completed",
    input: { pattern: "TODO", path: "src/" },
    output: "src/main.tsx:12: // TODO: add error boundary\nsrc/utils.ts:5: // TODO: refactor",
    title: "Search",
    metadata: {},
    time: { start: now - 7000, end: now - 6500 },
  },
}

export const globCompleted: ToolPart = {
  id: "part-glob-002",
  sessionID: SESSION_ID,
  messageID: ASST_MSG_ID,
  type: "tool",
  callID: "call-glob-002",
  tool: "glob",
  state: {
    status: "completed",
    input: { pattern: "src/**/*.ts", path: "." },
    output: "src/main.ts\nsrc/utils.ts\nsrc/types.ts",
    title: "Found 3 files",
    metadata: {},
    time: { start: now - 6000, end: now - 5800 },
  },
}

export const lsCompleted: ToolPart = {
  id: "part-ls-001",
  sessionID: SESSION_ID,
  messageID: ASST_MSG_ID,
  type: "tool",
  callID: "call-ls-001",
  tool: "ls",
  state: {
    status: "completed",
    input: { path: "." },
    output: "src/\npackage.json\ntsconfig.json\nREADME.md",
    title: "List directory",
    metadata: {},
    time: { start: now - 5500, end: now - 5400 },
  },
}

export const bashPending = {
  id: "part-bash-001",
  sessionID: SESSION_ID,
  messageID: ASST_MSG_ID,
  type: "tool",
  callID: "call-bash-001",
  tool: "bash",
  state: {
    status: "pending",
    input: { description: "Run tests", command: "bun test" },
    metadata: {},
    time: { start: now - 2000 },
  },
}

export const backgroundStartPending: ToolPart = {
  id: "part-background-start-001",
  sessionID: SESSION_ID,
  messageID: ASST_MSG_ID,
  type: "tool",
  callID: "call-background-start-001",
  tool: "background_process",
  state: {
    status: "running",
    input: {
      action: "start",
      command: "bun run dev --host 127.0.0.1",
      description: "Dev server",
      workdir: "/project/web",
      ready: { port: 5173, pattern: "ready in", timeout: 30000 },
    },
    metadata: {},
    time: { start: now - 2500 },
  },
}

export const backgroundStartCompleted: ToolPart = {
  id: "part-background-start-002",
  sessionID: SESSION_ID,
  messageID: ASST_MSG_ID,
  type: "tool",
  callID: "call-background-start-002",
  tool: "background_process",
  state: {
    status: "completed",
    input: {
      action: "start",
      command: "bun run dev --host 127.0.0.1",
      description: "Dev server",
      workdir: "/project/web",
      ready: { port: 5173, pattern: "ready in", timeout: 30000 },
    },
    output: [
      "id: bgp_01hv8devserver",
      "status: ready",
      "pid: 42817",
      "cwd: /project/web",
      "command: bun run dev --host 127.0.0.1",
      "last_output: VITE v5.4.0 ready in 318 ms",
    ].join("\n"),
    title: "Started background process",
    metadata: { processID: "bgp?", status: "ready" },
    time: { start: now - 2400, end: now - 1800 },
  },
}

export const backgroundLogsCompleted: ToolPart = {
  id: "part-background-logs-001",
  sessionID: SESSION_ID,
  messageID: ASST_MSG_ID,
  type: "tool",
  callID: "call-background-logs-001",
  tool: "background_process",
  state: {
    status: "completed",
    input: { action: "logs", id: "bgp_01hv8devserver" },
    output: ["VITE v5.4.0 ready in 318 ms", "Local: http://127.0.0.1:5173/"].join("\n"),
    title: "Logs: Dev server",
    metadata: { processID: "bgp_01hv8devserver", status: "ready" },
    time: { start: now - 1800, end: now - 1200 },
  },
}

export const githubApiError: ToolPart = {
  id: "part-github-error-001",
  sessionID: SESSION_ID,
  messageID: ASST_MSG_ID,
  type: "tool",
  callID: "call-github-error-001",
  tool: "github-pr-search",
  state: {
    status: "error",
    input: { query: "status-inline-self-test" },
    error: "GitHub API error: 401 Unauthorized",
    time: { start: now - 3000, end: now - 2500 },
  },
}

export const fileError: ToolPart = {
  id: "part-file-error-001",
  sessionID: SESSION_ID,
  messageID: ASST_MSG_ID,
  type: "tool",
  callID: "call-file-error-001",
  tool: "edit",
  state: {
    status: "error",
    input: { filePath: "src/missing-file.tsx" },
    error: "ENOENT: no such file or directory 'src/missing-file.tsx'",
    time: { start: now - 2000, end: now - 1500 },
  },
}

export const textPart: TextPart = {
  id: "part-text-001",
  sessionID: SESSION_ID,
  messageID: ASST_MSG_ID,
  type: "text",
  text: "I found the relevant files and will now update them.",
}

// ---------------------------------------------------------------------------
// Permission fixtures
// ---------------------------------------------------------------------------

export const globPermission: PermissionRequest = {
  id: "perm-glob-001",
  sessionID: SESSION_ID,
  toolName: "glob",
  patterns: ["**/*.md"],
  always: ["*"],
  args: { pattern: "**/*.md" },
  tool: { messageID: ASST_MSG_ID, callID: "call-glob-001" },
}

export const bashPermission: PermissionRequest = {
  id: "perm-bash-001",
  sessionID: SESSION_ID,
  toolName: "bash",
  patterns: ['if [[ -f ".env" ]]; then source ".env"; fi\nbun test'],
  always: ["bun *"],
  args: {
    command: 'if [[ -f ".env" ]]; then source ".env"; fi\nbun test',
    description: "Load environment and run tests",
    rules: ["bun *", "bun test"],
  },
  tool: { messageID: ASST_MSG_ID, callID: "call-bash-001" },
}