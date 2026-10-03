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
import { reasoning, bash, done, hits, tool, gapPatch, stamp, writePatch, tailPatch, CHILD, SID, running, RUNNING, STARTING, proc, blockQuestions, blockSuggestions, text, failed } from "./helpers-1"
import { diff } from "./helpers-2"
export const blocksD: SDKPart[] = [

  done(
    "question-answered",
    "question",
    { questions: blockQuestions[0].questions },
    "Question answered",
    'User has answered your questions: "Which visual family should this new block follow?"="Tool row".',
    { answers: [["Tool row"]] },
  ),
  done(
    "question-dismissed",
    "question",
    { questions: blockQuestions[0].questions },
    "Question dismissed",
    "User dismissed the question.",
    { answers: [], dismissed: true },
  ),
  tool(
    "matrix-suggest-active",
    "matrix-call-suggest-active",
    "suggest",
    running({ suggest: blockSuggestions[0].text, actions: blockSuggestions[0].actions }, "Suggest follow-up"),
  ),
  done(
    "suggest-accepted",
    "suggest",
    { suggest: "Run a local review.", actions: [{ label: "Review UI", prompt: "/review uncommitted" }] },
    "Review suggestion accepted",
    "User accepted the suggestion. Run /review uncommitted.",
    { accepted: { label: "Review UI", prompt: "/review uncommitted" }, dismissed: false },
  ),
  done(
    "suggest-dismissed",
    "suggest",
    { suggest: "Run a local review.", actions: [{ label: "Review UI", prompt: "/review uncommitted" }] },
    "Review suggestion dismissed",
    "User dismissed the suggestion.",
    { dismissed: true },
  ),
  done("plan-exit", "plan_exit", { path: "docs/plans/tool-call-polish.md" }, "Plan ready", "", {
    plan: "docs/plans/tool-call-polish.md",
  }),
  done(
    "invalid",
    "invalid",
    { tool: "READ", error: "filePath is required" },
    "Invalid tool arguments",
    "The arguments provided to the tool are invalid: filePath is required",
  ),
  done(
    "task-status",
    "task_status",
    { task_id: CHILD, wait: false },
    "Check subagent status",
    `task_id: ${CHILD}\nstate: running\n\n<task_result>Task is still running.</task_result>`,
    { task_id: CHILD, state: "running", timed_out: false },
  ),
  done(
    "repo-clone",
    "repo_clone",
    { repository: "aks_copilot-Org/aks-copilot" },
    "Clone repository",
    "Repository ready: aks_copilot-Org/aks-copilot\nStatus: cached\nLocal path: /cache/aks-copilot",
    { repository: "aks_copilot-Org/aks-copilot", status: "cached", localPath: "/cache/aks-copilot" },
  ),
  done(
    "repo-overview",
    "repo_overview",
    { path: "/project", depth: 2 },
    "Inspect repository",
    "Repository structure:\npackages/\n  aks-copilot-vscode/\n  aks-copilot-ui/",
    { ecosystems: ["TypeScript"], dependency_files: ["package.json"], depth: 2, truncated: false },
  ),
  done(
    "semantic-search",
    "semantic_search",
    { query: "tool renderer selection", path: "packages/aks-copilot-ui" },
    "Semantic code search",
    "Found 1 result in packages/aks-copilot-ui/src/components/message-part.tsx",
    {
      results: [
        {
          filePath: "packages/aks-copilot-ui/src/components/message-part.tsx",
          score: 0.92,
          startLine: 1210,
          endLine: 1220,
          codeChunk: "const render = ToolRegistry.render(part.tool)",
        },
      ],
    },
  ),
  done(
    "local-recall",
    "aks_copilot_local_recall",
    { mode: "search", query: "tool renderer", limit: 20 },
    "Search past conversations",
    "- **Tool renderer audit**\n  ID: ses_story | Updated: Today | Dir: /project",
  ),
  done(
    "agent-manager",
    "agent_manager",
    { mode: "local", tasks: [{ name: "Renderer audit", prompt: "Audit the chat renderer." }] },
    "Start Agent Manager task",
    "Requested 1 Agent Manager local session.\nrequest_id: am-story",
    { requestID: "am-story", count: 1 },
  ),
  done(
    "lsp",
    "lsp",
    { operation: "hover", filePath: "src/index.ts", line: 1, character: 1 },
    "Inspect symbol",
    '[{"contents":"function main(): void"}]',
    { result: [{ contents: "function main(): void" }] },
  ),
  done(
    "mcp",
    "linear_search_documentation",
    { query: "Linear attachments", page: 1 },
    "Search Linear docs",
    '## Linear attachments\n\nUse uploaded asset URLs to create issue attachments.\n\n```json\n{\n  "status": "ready"\n}\n```',
  ),
  done("list", "list", { path: "/project/src" }, "List directory", "components/\nindex.ts"),
  done(
    "codesearch",
    "codesearch",
    { query: "tool renderer selection" },
    "Legacy code search",
    "https://github.com/aks_copilot-Org/aks-copilot/blob/main/packages/aks-copilot-ui/src/components/message-part.tsx",
  ),]