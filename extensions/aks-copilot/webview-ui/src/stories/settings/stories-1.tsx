/** @jsxImportSource solid-js */
/**
 * Stories for Settings and ProvidersTab components.
 */

import { onMount, createSignal } from "solid-js"
import type { Meta, StoryObj } from "storybook-solidjs-vite"
import { StoryProviders, mockSessionValue, t } from "../StoryProviders"
import { SessionContext } from "../../context/session"
import { aks_copilot_embedding_models_context } from "../../context/aks-copilot-embedding-models"
import Settings from "../../components/settings/Settings"
import ProvidersTab from "../../components/settings/ProvidersTab"
import ModelsTab from "../../components/settings/ModelsTab"
import DisplayTab from "../../components/settings/DisplayTab"
import AgentBehaviourTab from "../../components/settings/AgentBehaviourTab"
import AutoApproveTab from "../../components/settings/AutoApproveTab"
import ModeEditView from "../../components/settings/ModeEditView"
import McpEditView from "../../components/settings/McpEditView"
import type { AgentConfig, CommandConfig, Config } from "../../types/messages"
import IndexingTab from "../../components/settings/IndexingTab"
import CustomProviderDialog from "../../components/settings/CustomProviderDialog"
import { useDialog } from "@aks-copilot/ui/context/dialog"
import { SidebarEmptyState } from "../../components/chat/SidebarEmptyState"
import { WorkStyleContext, type WorkStyleContextValue } from "../../context/work-style"
import { OpenDisabledProviders, OpenModelPicker, ScrollToSpeechModels, WorkStyleOnboarding, MOCK_AGENTS, noop, EditModeWrapper, MOCK_COMMANDS, SubtabWrapper } from "./helpers-1"
type Story = StoryObj


export const SettingsPanel: Story = {
  name: "Settings — full panel",
  render: () => (
    <StoryProviders>
      <div style={{ height: "700px", display: "flex", "flex-direction": "column" }}>
        <Settings />
      </div>
    </StoryProviders>
  ),
}

export const AutoApproveBashOnly: Story = {
  name: "AutoApproveTab — Bash-only config defaults",
  render: () => (
    <StoryProviders config={{ permission: { bash: { "*": "ask", "git status *": "allow" } } } as any}>
      <div style={{ "max-height": "700px", overflow: "auto" }}>
        <AutoApproveTab />
      </div>
    </StoryProviders>
  ),
}

export const SandboxingPanel: Story = {
  name: "Settings — sandboxing controls",
  render: () => (
    <StoryProviders config={{ sandbox: { network: "deny" } }} features={{ sandboxControls: true }}>
      <div style={{ height: "700px", display: "flex", "flex-direction": "column" }}>
        <Settings tab="sandboxing" />
      </div>
    </StoryProviders>
  ),
}

export const SandboxingAllowlist: Story = {
  name: "Settings — sandboxing with network destinations",
  render: () => (
    <StoryProviders
      config={{
        sandbox: {
          enabled: true,
          network: "deny",
          allowed_hosts: ["github.com:443", "api.github.com:443"],
          writable_paths: ["~/shared-output"],
        },
      }}
      features={{ sandboxControls: true }}
    >
      <div style={{ height: "700px", display: "flex", "flex-direction": "column" }}>
        <Settings tab="sandboxing" />
      </div>
    </StoryProviders>
  ),
}

/**
 * The Display tab shows its session preview beside the controls only when the
 * `@container (min-width: 1050px)` grid rule matches. This wrapper establishes
 * the inline-size container, like the Tabs root does in the full settings panel,
 * so the two-column layout renders.
 */
export const DisplayPreview: Story = {
  name: "Display — session preview",
  render: () => (
    <StoryProviders config={{}}>
      <div style={{ width: "1200px", height: "700px", overflow: "auto", "container-type": "inline-size" }}>
        <DisplayTab />
      </div>
    </StoryProviders>
  ),
}

export const ProvidersConfigure: Story = {
  name: "ProvidersTab — no providers configured",
  render: () => (
    <StoryProviders>
      <div style={{ "max-height": "700px", overflow: "auto" }}>
        <ProvidersTab />
      </div>
    </StoryProviders>
  ),
}

export const ProvidersDisabledExpanded: Story = {
  name: "ProvidersTab — disabled providers expanded",
  render: () => (
    <StoryProviders config={{ disabled_providers: ["openai", "anthropic"] } as any}>
      <OpenDisabledProviders />
    </StoryProviders>
  ),
}

export const ModelsAutocompleteOpen: Story = {
  name: "ModelsTab — autocomplete model picker open",
  render: () => (
    <StoryProviders config={{} as any}>
      <OpenModelPicker>
        <ModelsTab />
      </OpenModelPicker>
    </StoryProviders>
  ),
}

export const ModelsAccessibleLabels: Story = {
  name: "ModelsTab — accessible model labels",
  render: () => (
    <StoryProviders config={{} as any}>
      <div style={{ "max-height": "700px", overflow: "auto" }}>
        <ModelsTab />
      </div>
    </StoryProviders>
  ),
}

export const ModelsSpeechToText: Story = {
  name: "ModelsTab — speech-to-text model",
  render: () => (
    <StoryProviders kiloAuth config={{ experimental: { speech_to_text_model: "google/chirp-3" } } as any}>
      <ScrollToSpeechModels />
    </StoryProviders>
  ),
}

export const WorkStyleOnboardingDefault: Story = {
  name: "Work style onboarding — default width",
  render: () => <WorkStyleOnboarding />,
}

export const WorkStyleOnboarding200: Story = {
  name: "Work style onboarding — narrow width",
  render: () => <WorkStyleOnboarding />,
}

export const AgentBehaviourAgents: Story = {
  name: "AgentBehaviourTab — available agents list",
  render: () => {
    const session = {
      ...mockSessionValue({ id: "agents-story", status: "idle" }),
      agents: () => MOCK_AGENTS,
      allAgents: () => MOCK_AGENTS,
      removeAgent: noop,
      removeMcp: noop,
      skills: () => [],
      refreshSkills: noop,
      removeSkill: noop,
    }
    return (
      <StoryProviders sessionID="agents-story" status="idle">
        <SessionContext.Provider value={session as any}>
          <div style={{ "max-height": "700px", overflow: "auto" }}>
            <AgentBehaviourTab />
          </div>
        </SessionContext.Provider>
      </StoryProviders>
    )
  },
}

export const AgentBehaviourEditCustomMode: Story = {
  name: "AgentBehaviourTab — edit custom mode",
  render: () => {
    const session = {
      ...mockSessionValue({ id: "edit-mode-story", status: "idle" }),
      agents: () => MOCK_AGENTS,
      allAgents: () => MOCK_AGENTS,
      removeAgent: noop,
      removeMcp: noop,
      skills: () => [],
      refreshSkills: noop,
      removeSkill: noop,
    }
    const cfg: Record<string, AgentConfig> = {
      reviewer: {
        description: "Review code for quality and best practices",
        prompt: "You are a code reviewer. Focus on code quality, best practices, and potential bugs.",
        model: "kilo/anthropic/claude-sonnet-4-6",
        variant: "high",
        temperature: 0.3,
        permission: {
          read: "allow",
          grep: "allow",
          glob: "allow",
          edit: "deny",
          bash: "deny",
          task: "ask",
        },
      },
    }
    return (
      <StoryProviders sessionID="edit-mode-story" status="idle" config={{ agent: cfg } as any}>
        <SessionContext.Provider value={session as any}>
          <EditModeWrapper />
        </SessionContext.Provider>
      </StoryProviders>
    )
  },
}

export const AgentBehaviourWorkflows: Story = {
  name: "AgentBehaviourTab — workflows with commands",
  render: () => {
    const session = {
      ...mockSessionValue({ id: "workflows-story", status: "idle" }),
      agents: () => MOCK_AGENTS,
      allAgents: () => MOCK_AGENTS,
      removeAgent: noop,
      removeMcp: noop,
      skills: () => [],
      refreshSkills: noop,
      removeSkill: noop,
    }
    return (
      <StoryProviders sessionID="workflows-story" status="idle" config={{ command: MOCK_COMMANDS } as any}>
        <SessionContext.Provider value={session as any}>
          <SubtabWrapper tab="workflows" />
        </SessionContext.Provider>
      </StoryProviders>
    )
  },
}