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
import { SESSION_ID, githubApiError, fileError, baseAssistantMessage, ASST_MSG_ID, now } from "./helpers-1"
import { dataWith } from "./helpers-2"
import { bashManyRulesPermission, subagentPermission, bashConfigPermission, heredocPermission, board, mcpCompleted, mcpShort } from "./helpers-3"
type Story = StoryObj


export const PermissionDockBashManyRules: Story = {
  name: "Permission Dock — bash many rules",
  render: () => {
    const perms = [bashManyRulesPermission]
    const session = {
      ...mockSessionValue({ id: SESSION_ID, status: "busy", permissions: perms }),
      messages: () => [{ id: "msg-001" }] as any[],
    }
    return (
      <StoryProviders permissions={perms} sessionID={SESSION_ID} status="busy" noPadding>
        <SessionContext.Provider value={session as any}>
          <div style={{ width: "100%", height: "400px", display: "flex", "flex-direction": "column" }}>
            <ChatView />
          </div>
        </SessionContext.Provider>
      </StoryProviders>
    )
  },
}

export const PermissionDockSubagent: Story = {
  name: "Permission Dock — subagent",
  render: () => {
    const perms = [subagentPermission]
    const session = {
      ...mockSessionValue({ id: SESSION_ID, status: "busy", permissions: perms }),
      messages: () => [{ id: "msg-001" }] as any[],
      // Override scopedPermissions to include child session permissions in the family
      scopedPermissions: () => perms,
    }
    return (
      <StoryProviders permissions={perms} sessionID={SESSION_ID} status="busy" noPadding>
        <SessionContext.Provider value={session as any}>
          <div style={{ width: "100%", height: "300px", display: "flex", "flex-direction": "column" }}>
            <ChatView />
          </div>
        </SessionContext.Provider>
      </StoryProviders>
    )
  },
}

export const PermissionDockConfigPreloaded: Story = {
  name: "Permission Dock — config pre-populated",
  render: () => {
    const perms = [bashConfigPermission]
    const session = {
      ...mockSessionValue({ id: SESSION_ID, status: "busy", permissions: perms }),
      messages: () => [{ id: "msg-001" }] as any[],
    }
    return (
      <StoryProviders
        permissions={perms}
        sessionID={SESSION_ID}
        status="busy"
        noPadding
        config={{
          permission: {
            bash: {
              "*": "ask",
              "npm *": "allow",
              "npm install": "allow",
              "git *": "deny",
            },
          },
        }}
      >
        <SessionContext.Provider value={session as any}>
          <div style={{ width: "100%", height: "400px", display: "flex", "flex-direction": "column" }}>
            <ChatView />
          </div>
        </SessionContext.Provider>
      </StoryProviders>
    )
  },
}

export const PermissionDockHeredoc: Story = {
  name: "Permission Dock — bash heredoc (long command)",
  render: () => {
    const perms = [heredocPermission]
    const session = {
      ...mockSessionValue({ id: SESSION_ID, status: "busy", permissions: perms }),
      messages: () => [{ id: "msg-001" }] as any[],
    }
    return (
      <StoryProviders permissions={perms} sessionID={SESSION_ID} status="busy" noPadding>
        <SessionContext.Provider value={session as any}>
          <div style={{ width: "100%", height: "400px", display: "flex", "flex-direction": "column" }}>
            <ChatView />
          </div>
        </SessionContext.Provider>
      </StoryProviders>
    )
  },
}

export const ToolErrors: Story = {
  name: "Tool Errors — HTTP and filesystem",
  render: () => {
    const data = dataWith([githubApiError, fileError])
    return (
      <StoryProviders data={data} sessionID={SESSION_ID}>
        <AssistantMessage message={baseAssistantMessage} />
      </StoryProviders>
    )
  },
}

export const ToolErrors200: Story = {
  name: "Tool Errors — HTTP and filesystem (200px)",
  render: () => {
    const data = dataWith([githubApiError, fileError])
    return (
      <StoryProviders data={data} sessionID={SESSION_ID}>
        <AssistantMessage message={baseAssistantMessage} />
      </StoryProviders>
    )
  },
}

export const AgentMessages: Story = {
  name: "Agent messages",
  render: () => {
    const parts = board()
    return (
      <StoryProviders data={dataWith(parts)} sessionID={SESSION_ID}>
        <AgentAvatarPalette ids={["ses_serializer", "ses_parser"]}>
          <For each={parts}>{(part) => <Part part={part} message={baseAssistantMessage} defaultOpen />}</For>
        </AgentAvatarPalette>
      </StoryProviders>
    )
  },
}

export const AgentMessages200: Story = {
  ...AgentMessages,
  name: "Agent messages with long titles (200px)",
}

// A post that is still streaming: the route is derived from the session store
// (sender title, recipient resolved to main) and the arrow animates.
export const AgentMessagePending: Story = {
  name: "Agent message, sending",
  render: () => {
    const parts: ToolPart[] = [
      {
        id: "part_board_pending",
        sessionID: SESSION_ID,
        messageID: ASST_MSG_ID,
        type: "tool",
        callID: "call_board_pending",
        tool: "board_post",
        state: {
          status: "running",
          input: { to: "main", type: "RESULT", body: "Parser checks are complete." },
          title: "Post agent message",
          metadata: {},
          time: { start: now - 1000 },
        },
      },
      {
        id: "part_board_partial",
        sessionID: SESSION_ID,
        messageID: ASST_MSG_ID,
        type: "tool",
        callID: "call_board_partial",
        tool: "board_post",
        state: { status: "pending", input: { to: "ses_ser" }, raw: "" },
      },
    ]
    const data = {
      ...dataWith(parts),
      session: [
        { id: "ses_root", title: "Fix comment UI cutoff issue" },
        { id: SESSION_ID, parentID: "ses_root", title: "Find PR comment overflow (@explore subagent)" },
        { id: "ses_serializer", parentID: "ses_root", title: "Check serializer compatibility" },
      ],
    }
    return (
      <StoryProviders data={data} sessionID={SESSION_ID}>
        <For each={parts}>{(part) => <Part part={part} message={baseAssistantMessage} />}</For>
      </StoryProviders>
    )
  },
}

export const McpToolCards: Story = {
  name: "MCP Tool Cards — collapsed",
  render: () => {
    const data = dataWith([mcpCompleted, mcpShort])
    return (
      <StoryProviders data={data} sessionID={SESSION_ID}>
        <AssistantMessage message={baseAssistantMessage} />
      </StoryProviders>
    )
  },
}

// ---------------------------------------------------------------------------
// 18. MCP tool card — expanded (defaultOpen)
// ---------------------------------------------------------------------------

export const McpToolExpanded: Story = {
  name: "MCP Tool Card — expanded",
  render: () => {
    const data = dataWith([mcpCompleted])
    return (
      <StoryProviders data={data} sessionID={SESSION_ID}>
        <div data-component="tool-part-wrapper" data-part-type="tool">
          <Part part={mcpCompleted} message={baseAssistantMessage as any} defaultOpen />
        </div>
      </StoryProviders>
    )
  },
}