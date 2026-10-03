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
import { CustomProviderDialogMount } from "./helpers-1"
type Story = StoryObj


export const IndexingProviderBlurRace: Story = {
  name: "IndexingTab",
  render: () => {
    const [saved, setSaved] = createSignal<Record<string, unknown>>({})
    const cfg: Config = {
      indexing: {
        provider: "openai",
        model: "text-embedding-3-large",
        dimension: 3072,
        openai: { apiKey: "" },
        gemini: { apiKey: "" },
      },
    }
    return (
      <>
        <StoryProviders
          config={cfg}
          onConfigChange={(next: Config) => setSaved((next.indexing ?? {}) as Record<string, unknown>)}
        >
          <div style={{ width: "420px", "max-height": "700px", overflow: "auto" }}>
            <IndexingTab />
          </div>
        </StoryProviders>
        <pre data-testid="indexing-provider-save">{JSON.stringify(saved(), null, 2)}</pre>
      </>
    )
  },
}

export const IndexingScopeSwitch: Story = {
  name: "IndexingTab - global and local scopes",
  render: () => {
    const [global, setGlobal] = createSignal<Record<string, unknown>>({})
    const [project, setProject] = createSignal<Record<string, unknown>>({})
    const globalConfig: Config = {
      indexing: {
        enabled: true,
        provider: "openai",
        model: "text-embedding-3-large",
        dimension: 3072,
        vectorStore: "qdrant",
        openai: { apiKey: "global-secret" },
        qdrant: { url: "http://global:6333", apiKey: "global-qdrant" },
        searchMinScore: 0.4,
      },
    }
    const projectConfig: Config = {
      indexing: {
        model: null,
        qdrant: { apiKey: "project-qdrant" },
      },
    }
    return (
      <>
        <StoryProviders
          config={globalConfig}
          globalConfig={globalConfig}
          projectConfig={projectConfig}
          onGlobalConfigChange={(next) => setGlobal((next.indexing ?? {}) as Record<string, unknown>)}
          onProjectConfigChange={(next) => setProject((next.indexing ?? {}) as Record<string, unknown>)}
        >
          <div style={{ width: "420px", "max-height": "700px", overflow: "auto" }}>
            <IndexingTab />
          </div>
        </StoryProviders>
        <pre data-testid="indexing-global-save">{JSON.stringify(global(), null, 2)}</pre>
        <pre data-testid="indexing-project-save">{JSON.stringify(project(), null, 2)}</pre>
      </>
    )
  },
}

export const IndexingKiloModelPreset: Story = {
  name: "IndexingTab - aks_copilot stale custom model fallback",
  render: () => {
    const cfg: Config = {
      indexing: {
        provider: "kilo",
        model: "custom/model",
        dimension: 2048,
      },
    }
    const catalog = {
      defaultModel: "provider/model",
      models: [
        { id: "provider/model", name: "Provider Model", dimension: 1024, scoreThreshold: 0.4 },
        { id: "provider/compact", name: "Provider Compact", dimension: 512, scoreThreshold: 0.35 },
      ],
      aliases: {},
    }
    return (
      <StoryProviders config={cfg}>
        <aks_copilot_embedding_models_context.Provider value={{ catalog: () => catalog }}>
          <div style={{ "max-height": "700px", overflow: "auto" }}>
            <IndexingTab />
          </div>
        </aks_copilot_embedding_models_context.Provider>
      </StoryProviders>
    )
  },
}

export const IndexingKiloCatalogLoading: Story = {
  name: "IndexingTab - aks_copilot catalog loading",
  render: () => {
    const [saved, setSaved] = createSignal<Record<string, unknown>>({})
    const cfg: Config = {
      indexing: {},
    }
    return (
      <>
        <StoryProviders
          config={cfg}
          kiloAuth
          onConfigChange={(next: Config) => setSaved((next.indexing ?? {}) as Record<string, unknown>)}
        >
          <div style={{ "max-height": "700px", overflow: "auto" }}>
            <IndexingTab />
          </div>
        </StoryProviders>
        <pre data-testid="indexing-aks-copilot-loading-save">{JSON.stringify(saved(), null, 2)}</pre>
      </>
    )
  },
}

export const CustomProviderCreateDialog: Story = {
  name: "Custom Provider — create dialog",
  render: () => (
    <StoryProviders>
      <CustomProviderDialogMount />
    </StoryProviders>
  ),
}

export const CustomProviderEditDialog: Story = {
  name: "Custom Provider — edit dialog",
  render: () => (
    <StoryProviders>
      <CustomProviderDialogMount
        existing={{
          providerID: "custom-ollama",
          name: "Local Ollama",
          config: {
            npm: "@ai-sdk/openai-compatible",
            options: { baseURL: "http://localhost:11434/v1" },
            models: {
              "qwen2.5-coder:32b": {
                name: "Qwen 2.5 Coder 32B",
                reasoning: true,
                modalities: { input: ["text", "image"] },
              },
              "llama3.3:70b": { name: "Llama 3.3 70B", reasoning: false },
            },
          },
        }}
      />
    </StoryProviders>
  ),
}