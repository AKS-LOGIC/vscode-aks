/** @jsxImportSource solid-js */
/**
 * Stories for Settings and ProvidersTab components.
 */

import { onMount, createSignal } from "solid-js"
import type { Meta, StoryObj } from "storybook-solidjs-vite"
import { StoryProviders, mockSessionValue, t } from "./StoryProviders"
import { SessionContext } from "../context/session"
import { aks_copilot_embedding_models_context } from "../context/aks-copilot-embedding-models"
import Settings from "../components/settings/Settings"
import ProvidersTab from "../components/settings/ProvidersTab"
import ModelsTab from "../components/settings/ModelsTab"
import DisplayTab from "../components/settings/DisplayTab"
import AgentBehaviourTab from "../components/settings/AgentBehaviourTab"
import AutoApproveTab from "../components/settings/AutoApproveTab"
import ModeEditView from "../components/settings/ModeEditView"
import McpEditView from "../components/settings/McpEditView"
import type { AgentConfig, CommandConfig, Config } from "../types/messages"
import IndexingTab from "../components/settings/IndexingTab"
import CustomProviderDialog from "../components/settings/CustomProviderDialog"
import { useDialog } from "@aks-copilot/ui/context/dialog"
import { SidebarEmptyState } from "../components/chat/SidebarEmptyState"
import { WorkStyleContext, type WorkStyleContextValue } from "../context/work-style"


const meta: Meta = {
  title: "Settings",
  parameters: { layout: "fullscreen" },
}
export default meta
export { SettingsPanel, AutoApproveBashOnly, SandboxingPanel, SandboxingAllowlist, DisplayPreview, ProvidersConfigure, ProvidersDisabledExpanded, ModelsAutocompleteOpen, ModelsAccessibleLabels, ModelsSpeechToText, WorkStyleOnboardingDefault, WorkStyleOnboarding200, AgentBehaviourAgents, AgentBehaviourEditCustomMode, AgentBehaviourWorkflows } from "./settings/stories-1"
export { AgentBehaviourWorkflowsEmpty, AgentBehaviourSkillsOverflow, McpEditViewLocal, McpEditViewLocalWithEnv, McpEditViewRemote, ModeEditExport, ModeEditPermissions } from "./settings/stories-2"
export { IndexingProviderBlurRace, IndexingScopeSwitch, IndexingKiloModelPreset, IndexingKiloCatalogLoading, CustomProviderCreateDialog, CustomProviderEditDialog } from "./settings/stories-3"
