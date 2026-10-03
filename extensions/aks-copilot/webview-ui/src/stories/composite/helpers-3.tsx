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
import { SESSION_ID, ASST_MSG_ID, now } from "./helpers-1"


export const applyPatchPermission: PermissionRequest = {
  id: "perm-patch-001",
  sessionID: SESSION_ID,
  toolName: "edit",
  patterns: ["src/components/App.tsx", "src/utils/helpers.ts"],
  always: ["*"],
  args: {
    filepath: "src/components/App.tsx, src/utils/helpers.ts",
    files: [
      {
        relativePath: "src/components/App.tsx",
        type: "update",
        patch:
          '===================================================================\n--- src/components/App.tsx\n+++ src/components/App.tsx\n@@ -1,3 +1,4 @@\n import { Button } from "@aks-copilot/ui/button"\n+import { Card } from "@aks-copilot/ui/card"\n \n export function App() {\n',
        additions: 1,
        deletions: 0,
      },
      {
        relativePath: "src/utils/helpers.ts",
        type: "update",
        patch:
          "===================================================================\n--- src/utils/helpers.ts\n+++ src/utils/helpers.ts\n@@ -1,3 +1,3 @@\n export function label(value: string) {\n-  return value\n+  return value.trim()\n }\n",
        additions: 1,
        deletions: 1,
      },
    ],
  },
  tool: { messageID: ASST_MSG_ID, callID: "call-patch-001" },
}

// ---------------------------------------------------------------------------
// 13. Permission dock — websearch tool
// ---------------------------------------------------------------------------

export const websearchPermission: PermissionRequest = {
  id: "perm-websearch-001",
  sessionID: SESSION_ID,
  toolName: "aks-copilot-search_websearch",
  patterns: ["*"],
  always: ["*"],
  args: {},
  tool: { messageID: ASST_MSG_ID, callID: "call-websearch-001" },
}

// ---------------------------------------------------------------------------
// 14. Permission dock — external_directory tool
// ---------------------------------------------------------------------------

export const externalDirPermission: PermissionRequest = {
  id: "perm-extdir-001",
  sessionID: SESSION_ID,
  toolName: "external_directory",
  patterns: ["/Users/developer/projects/aks-copilot-bench/dashboard/app/routes/*"],
  always: ["/Users/developer/projects/aks-copilot-bench/dashboard/app/routes/*"],
  args: { filepath: "/Users/developer/projects/aks-copilot-bench/dashboard/app/routes/index.tsx" },
  tool: { messageID: ASST_MSG_ID, callID: "call-extdir-001" },
}

// ---------------------------------------------------------------------------
// 15. Permission dock — bash with many rules (5+ rules for overflow testing)
// ---------------------------------------------------------------------------

export const bashManyRulesPermission: PermissionRequest = {
  id: "perm-bash-many-001",
  sessionID: SESSION_ID,
  toolName: "bash",
  patterns: ["npm install"],
  always: ["npm install *"],
  args: {
    command: "npm install",
    rules: ["npm *", "npm install", "npm run *", "npm test", "npm run build", "npx *"],
  },
  tool: { messageID: ASST_MSG_ID, callID: "call-bash-many-001" },
}

// ---------------------------------------------------------------------------
// 16. Permission dock — subagent (from child session)
// ---------------------------------------------------------------------------

export const subagentPermission: PermissionRequest = {
  id: "perm-subagent-001",
  sessionID: "child-session-001",
  toolName: "bash",
  patterns: ["git status"],
  always: ["git status *"],
  args: { command: "git status", rules: ["git *", "git status"] },
  tool: { messageID: ASST_MSG_ID, callID: "call-subagent-001" },
}

// ---------------------------------------------------------------------------
// 17. Permission dock — bash with pre-populated config rules
// ---------------------------------------------------------------------------

export const bashConfigPermission: PermissionRequest = {
  id: "perm-bash-config-001",
  sessionID: SESSION_ID,
  toolName: "bash",
  patterns: ["npm install"],
  always: ["npm install *"],
  args: {
    command: "npm install",
    rules: ["npm *", "npm install", "npm run *", "npm test", "git *", "npx *"],
  },
  tool: { messageID: ASST_MSG_ID, callID: "call-bash-config-001" },
}

// ---------------------------------------------------------------------------
// 18. Permission dock — bash with very long heredoc command
// ---------------------------------------------------------------------------

export const heredocPermission: PermissionRequest = {
  id: "perm-heredoc-001",
  sessionID: SESSION_ID,
  toolName: "bash",
  patterns: ["python3"],
  always: ["python3 *"],
  args: {
    command: `python3 << 'EOF'
import json
from collections import defaultdict
from pathlib import Path

events_path = Path('test_sound/events.json')
extracted_dir = Path('test_sound/extracted')

with open(events_path) as f:
    events = json.load(f)

# Gather all expected entries and their details
expected = []  # list of (fsb, index, name, event_path, entry_obj)
for project in events.get('projects', []):
    for event in project.get('events', []):
        for region in event.get('sound_defs', []):
            for def_ in region.get('defs', []):
                for entry in def_.get('entries', []):
                    if entry.get('type') == 'wavatable':
                        expected.append((
                            entry.get('fsb'),
                            entry.get('subsound_index'),
                            entry.get('subsound_name'),
                            event.get('path'),
                            entry
                        ))

print(f"Total wavetable entries in events.json: {len(expected)}")

# Check which ones got audio_file set
found_audio = 0
for _, _, _, _, entry in expected:
    if entry.get('audio_file'):
        found_audio += 1

print(f"Entries with audio_file set: {found_audio}")
print(f"Missing audio_file: {len(expected) - found_audio}")
EOF`,
    rules: ["python3 *"],
    heredoc: true,
  },
  tool: { messageID: ASST_MSG_ID, callID: "call-heredoc-001" },
}

// ---------------------------------------------------------------------------
// 17. MCP tool cards — collapsed
// ---------------------------------------------------------------------------

export const mcpCompleted: ToolPart = {
  id: "part-mcp-001",
  sessionID: SESSION_ID,
  messageID: ASST_MSG_ID,
  type: "tool",
  callID: "call-mcp-001",
  tool: "vercel_search_vercel_documentation",
  state: {
    status: "completed",
    input: { topic: "serverless functions" },
    output:
      "## Serverless Function Configuration\n\nSource: https://vercel.com/docs/build-output-api/primitives\n\nThis TypeScript type definition (`ServerlessFunctionConfig`) specifies configuration for Vercel Serverless Functions.\n\n```ts\ntype ServerlessFunctionConfig = {\n  handler: string;\n  runtime: string;\n  memory?: number;\n  maxDuration?: number;\n}\n```",
    title: "Search Vercel docs",
    metadata: {},
    time: { start: now - 4000, end: now - 3500 },
  },
}

export const mcpShort: ToolPart = {
  id: "part-mcp-002",
  sessionID: SESSION_ID,
  messageID: ASST_MSG_ID,
  type: "tool",
  callID: "call-mcp-002",
  tool: "sentry_search_issues",
  state: {
    status: "completed",
    input: { query: "unresolved errors" },
    output:
      "Found 3 issues:\n- PROJ-123: TypeError in auth flow\n- PROJ-456: Network timeout\n- PROJ-789: Null reference",
    title: "Search issues",
    metadata: {},
    time: { start: now - 3000, end: now - 2800 },
  },
}

export function board(): ToolPart[] {
  const fromLabel =
    "Inspect parser edge cases (legacy compatibility) and preserve legitimate parenthesized task descriptions"
  const toLabel =
    "Check serializer compatibility with nested collections, Unicode identifiers, and long unbroken values"
  const rows = [
    {
      id: "board_direct",
      from: "main",
      to: "ses_serializer",
      fromLabel: "main",
      toLabel,
      type: "INFO",
      body: "The parser accepts empty input. Check whether the serializer preserves it.",
    },
    {
      id: "board_broadcast",
      from: "ses_parser",
      to: "ALL",
      fromLabel,
      type: "RESULT",
      body: "Parser checks are complete. The compatibility notes are available to all agents.",
    },
  ]
  const parts: ToolPart[] = rows.map((row, index) => ({
    id: `part_board_${index}`,
    sessionID: SESSION_ID,
    messageID: ASST_MSG_ID,
    type: "tool",
    callID: `call_board_${index}`,
    tool: "board_post",
    state: {
      status: "completed",
      input: { to: row.to, type: row.type, body: row.body },
      output: JSON.stringify(row),
      title: "Post agent message",
      metadata: { from: row.from, to: row.to, fromLabel: row.fromLabel, toLabel: row.toLabel },
      time: { start: now - 2000, end: now - 1000 },
    },
  }))
  parts.push({
    id: "part_board_read",
    sessionID: SESSION_ID,
    messageID: ASST_MSG_ID,
    type: "tool",
    callID: "call_board_read",
    tool: "board_read",
    state: {
      status: "completed",
      input: {},
      output: JSON.stringify({ messages: rows, hasMore: false }),
      title: "Read agent messages",
      metadata: {},
      time: { start: now - 1000, end: now },
    },
  })
  return parts
}

// ---------------------------------------------------------------------------
// 19. Diff summary — "Modified N files" banner (opens changes view on click)
// ---------------------------------------------------------------------------

export const USER_MSG_ID = "user-msg-diff-001"

export const mockDiffs = [
  { file: "src/components/App.tsx", before: "", after: "", additions: 12, deletions: 3, status: "modified" as const },
  { file: "src/utils/helpers.ts", before: "", after: "", additions: 5, deletions: 8, status: "modified" as const },
  { file: "src/styles/main.css", before: "", after: "", additions: 20, deletions: 0, status: "added" as const },
]