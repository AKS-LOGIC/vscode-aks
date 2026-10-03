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


export function noop() {}

export const MOCK_AGENTS = [
  { name: "code", description: "General-purpose coding agent", mode: "primary" as const, native: true },
  { name: "debug", description: "Diagnose and fix bugs", mode: "primary" as const, native: true },
  { name: "architect", description: "Design systems and plan features", mode: "all" as const, native: true },
  {
    name: "reviewer",
    description: "Review code for quality and best practices",
    mode: "primary" as const,
    native: false,
  },
]

/** Opens the Disabled Providers collapsible on mount so the expanded list has coverage. */
export function OpenDisabledProviders() {
  let ref: HTMLDivElement | undefined
  onMount(() => {
    requestAnimationFrame(() => {
      ref?.querySelector<HTMLButtonElement>('[data-slot="collapsible-trigger"]')?.click()
    })
  })
  return (
    <div ref={ref} style={{ "max-height": "700px", overflow: "auto" }}>
      <ProvidersTab />
    </div>
  )
}

/**
 * Scrolls the clipped ModelsTab to the speech-to-text rows on mount. The added
 * rows push the model row below the 700px capture area otherwise.
 */
export function ScrollToSpeechModels() {
  let ref: HTMLDivElement | undefined
  onMount(() => {
    requestAnimationFrame(() => {
      const rows = Array.from(ref?.querySelectorAll<HTMLElement>('[data-slot="settings-row"]') ?? [])
      const title = t("settings.models.speechToTextModel.title")
      for (const row of rows) {
        if (!row.textContent?.includes(title)) continue
        row.scrollIntoView({ block: "center" })
        return
      }
    })
  })
  return (
    <div ref={ref} style={{ "max-height": "700px", overflow: "auto" }}>
      <ModelsTab />
    </div>
  )
}

export function OpenModelPicker(props: { children: any }) {
  let ref: HTMLDivElement | undefined
  onMount(() => {
    requestAnimationFrame(() => {
      ref?.querySelector<HTMLButtonElement>('button[title="mistralai/codestral-2508"]')?.click()
    })
  })
  return (
    <div ref={ref} style={{ "max-height": "700px", overflow: "auto" }}>
      {props.children}
    </div>
  )
}

export const work: WorkStyleContextValue = {
  style: () => "unset",
  loading: () => false,
  applying: () => false,
  shouldShowOnboarding: () => true,
  apply: noop,
}

export function WorkStyleOnboarding() {
  return (
    <StoryProviders noPadding>
      <WorkStyleContext.Provider value={work}>
        <div style={{ height: "700px", overflow: "auto" }}>
          <SidebarEmptyState />
        </div>
      </WorkStyleContext.Provider>
    </StoryProviders>
  )
}

/**
 * Renders AgentBehaviourTab and clicks into the "reviewer" custom mode's
 * edit view on mount. Uses requestAnimationFrame to ensure the DOM is
 * fully rendered before querying for the list item.
 */
export function EditModeWrapper() {
  let ref: HTMLDivElement | undefined
  onMount(() => {
    requestAnimationFrame(() => {
      if (!ref) return
      const items = Array.from(ref.querySelectorAll<HTMLDivElement>("[style*='cursor: pointer']"))
      for (const item of items) {
        if (item.textContent?.includes("reviewer")) {
          item.click()
          return
        }
      }
    })
  })
  return (
    <div ref={ref} style={{ height: "700px", overflow: "auto" }}>
      <AgentBehaviourTab />
    </div>
  )
}

/** Clicks the given subtab button on mount. */
export function SubtabWrapper(props: { tab: string }) {
  let ref: HTMLDivElement | undefined
  onMount(() => {
    requestAnimationFrame(() => {
      if (!ref) return
      const buttons = Array.from(ref.querySelectorAll<HTMLButtonElement>("button"))
      for (const btn of buttons) {
        if (btn.textContent?.toLowerCase().includes(props.tab.toLowerCase())) {
          btn.click()
          return
        }
      }
    })
  })
  return (
    <div ref={ref} style={{ height: "700px", overflow: "auto" }}>
      <AgentBehaviourTab />
    </div>
  )
}

export const MOCK_COMMANDS: Record<string, CommandConfig> = {
  review: {
    template: "Review the changes in the current branch and provide feedback on code quality.",
    description: "Run a code review on the current branch",
  },
  deploy: {
    template: "Build and deploy the application to the staging environment.",
    description: "Deploy to staging",
  },
  test: {
    template: "Run the full test suite and report any failures.",
  },
}

export function CustomProviderDialogMount(props: { existing?: Parameters<typeof CustomProviderDialog>[0]["existing"] }) {
  const dialog = useDialog()
  onMount(() => dialog.show(() => <CustomProviderDialog existing={props.existing} />))
  return null
}