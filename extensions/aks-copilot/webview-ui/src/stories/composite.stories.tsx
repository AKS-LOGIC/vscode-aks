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
import { StoryProviders, defaultMockData, mockSessionValue } from "./StoryProviders"
import { AssistantMessage } from "../components/chat/AssistantMessage"
import { For } from "solid-js"
import { createStore } from "solid-js/store"
import { TranscriptRowView } from "../components/chat/TranscriptRow"
import { messageTurns } from "../context/session-queue"
import { transcriptRows } from "../context/transcript-rows"
import { ChatView } from "../components/chat/ChatView"
import { Part } from "@aks-copilot/ui/message-part"
import { AgentAvatarPalette } from "@aks-copilot/ui/agent-avatar"
import { registerVscodeToolOverrides } from "../components/chat/VscodeToolOverrides"
import { SessionContext } from "../context/session"
import { ServerContext } from "../context/server"
import type { PermissionRequest, QuestionRequest } from "../types/messages"


// ---------------------------------------------------------------------------
// Meta
// ---------------------------------------------------------------------------

const meta: Meta = {
  title: "Composite/Webview",
  parameters: { layout: "padded" },
}
export default meta
export { GlobWithPermission, BashWithPermission, PermissionDockSkillShell, PermissionDockWrite, PermissionDockTodo, QuestionAboveChatbox, ToolCards, TimelineHighlightedTool, TitleOnlyReasoning, StreamingReasoning, BackgroundProcessToolCards } from "./composite/stories-1"
export { ChatIdle, ChatBusy, MultipleToolCalls, QuestionDismissed, TodoWriteWithPermission, TodoWriteCompleted, TodoWriteDocsOverview, TodoWriteCompactUpdate, PermissionDockEdit, PermissionDockApplyPatch, PermissionDockWebsearch, PermissionDockExternalDir } from "./composite/stories-2"
export { PermissionDockBashManyRules, PermissionDockSubagent, PermissionDockConfigPreloaded, PermissionDockHeredoc, ToolErrors, ToolErrors200, AgentMessages, AgentMessages200, AgentMessagePending, McpToolCards, McpToolExpanded } from "./composite/stories-3"
export { DiffSummaryCollapsed } from "./composite/stories-4"
