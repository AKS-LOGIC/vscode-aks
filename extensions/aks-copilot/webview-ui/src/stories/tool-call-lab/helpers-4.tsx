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
import { tool, completed, hits, CHILD, RUNNING, SID, base, STARTING, MID } from "./helpers-1"
import { blocks } from "./helpers-3"


export function children(id: string): ToolPart[] {
  return Array.from({ length: 45 }, (_, index) => {
    const grep = index % 4 === 1
    const name = grep ? "grep" : "read"
    const input = grep
      ? { pattern: `timeout: ${index}|timeout: [0-9]+.*delayed|delayedBodyServer`, path: "packages" }
      : { filePath: `packages/opencode/test/provider/provider-${index + 1}.test.ts` }
    return {
      id: `matrix-task-${id}-${index}`,
      sessionID: id,
      messageID: `matrix-task-${id}-message`,
      type: "tool",
      callID: `matrix-task-${id}-call-${index}`,
      tool: name,
      state: completed(input, grep ? "Search provider tests" : "Read provider test", grep ? hits : ""),
    }
  })
}

export const child = children(CHILD)
export const active = children(RUNNING)

export const data = {
  ...defaultMockData,
  message: { [SID]: [base], [CHILD]: [], [RUNNING]: [], [STARTING]: [] },
  part: { [MID]: blocks },
}

for (const key of [
  "glob:matrix-call-glob",
  "grep:matrix-call-grep",
  "task:matrix-call-task-explore",
  "task:matrix-task-explore",
  "task:matrix-call-task-running",
  "task:matrix-task-running",
  "task:matrix-call-task-starting",
  "task:matrix-task-starting",
  "edit:matrix-call-edit",
  "write:matrix-call-write",
  "write:matrix-call-write-content",
  "apply_patch:matrix-call-patch",
  "apply_patch:matrix-call-patch-operations",
  "todowrite:matrix-call-todos",
  "todowrite:matrix-call-todos-compact",
  "background_process:matrix-call-background-starting",
  "background_process:matrix-call-background-start",
  "background_process:matrix-call-background-list",
  "background_process:matrix-call-background-status",
  "background_process:matrix-call-background-logs",
  "background_process:matrix-call-background-stop",
  "background_process:matrix-call-background-restart",
  "question:matrix-call-question-answered",
  "question:matrix-call-question-dismissed",
  "suggest:matrix-call-suggest-accepted",
  "suggest:matrix-call-suggest-dismissed",
  "invalid:matrix-call-invalid",
  "task_status:matrix-call-task-status",
  "repo_clone:matrix-call-repo-clone",
  "repo_overview:matrix-call-repo-overview",
  "semantic_search:matrix-call-semantic-search",
  "aks_copilot_local_recall:matrix-call-local-recall",
  "agent_manager:matrix-call-agent-manager",
  "lsp:matrix-call-lsp",
  "linear_search_documentation:matrix-call-mcp",
  "list:matrix-call-list",
  "codesearch:matrix-call-codesearch",
]) {
  writeToolOpen(key, true)
}

export const css = `
.tool-call-lab-search-previews {
  box-sizing: border-box;
  width: min(1180px, 100%);
  padding: 16px;
}

.tool-call-lab-search-previews * {
  box-sizing: border-box;
}

.tool-call-lab-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(360px, 1fr));
  gap: 16px;
  align-items: start;
}

.tool-call-lab-panel {
  min-width: 0;
  border: 1px solid var(--vscode-panel-border, var(--border-weak-base));
  background: color-mix(in srgb, var(--vscode-sideBar-background, var(--surface-base)) 96%, transparent);
}

.tool-call-lab-panel-wide {
  max-width: 780px;
}

.tool-call-lab-panel-header {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--vscode-panel-border, var(--border-weak-base));
}

.tool-call-lab-panel-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--vscode-foreground, var(--text-base));
}

.tool-call-lab-panel-note {
  font-size: 11px;
  line-height: 16px;
  color: var(--vscode-descriptionForeground, var(--text-weak));
}

.tool-call-lab-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 12px;
}

.tool-call-lab-panel + .tool-call-lab-panel {
  margin-top: 16px;
}

.tool-call-lab-example {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.tool-call-lab-example-label {
  color: var(--vscode-descriptionForeground, var(--text-weak));
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
`