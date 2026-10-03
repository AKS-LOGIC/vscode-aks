/** @jsxImportSource solid-js */
import { createMemo, type ParentComponent } from "solid-js"
import { ProviderContext } from "../../context/provider"
import { flattenModels, findModel as _findModel } from "../../context/provider-utils"
import type { ProviderAuthState } from "../../types/messages"

const MOCK_PROVIDERS = {
  kilo: {
    id: "kilo",
    name: "aks_copilot",
    env: [] as string[],
    models: {
      "anthropic/claude-sonnet-4-6": {
        id: "anthropic/claude-sonnet-4-6",
        name: "Anthropic: Claude Sonnet 4.6",
        inputPrice: 0.003,
        outputPrice: 0.015,
        limit: { context: 200000, output: 8192 },
        variants: {
          low: { reasoningEffort: "low" },
          medium: { reasoningEffort: "medium" },
          high: { reasoningEffort: "high" },
        },
      },
    },
  },
}

const MOCK_MODELS = flattenModels(MOCK_PROVIDERS as any)

/** A synchronous mock ProviderContext — provides models without waiting for a postMessage round-trip. */
export const MockProviderProvider: ParentComponent<{ kiloAuth?: boolean; training?: boolean }> = (props) => {
  const models = createMemo(() =>
    MOCK_MODELS.map((model) => ({
      ...model,
      mayTrainOnYourPrompts: props.training === true,
    })),
  )
  const value = {
    providers: () => MOCK_PROVIDERS as any,
    connected: () => ["kilo"],
    defaults: () => ({}),
    organizationId: () => null,
    ready: () => true,
    defaultSelection: () => ({ providerID: "kilo", modelID: "anthropic/claude-sonnet-4-6" }),
    models,
    findModel: (sel: any) => _findModel(models(), sel),
    authMethods: () => ({}),
    authStates: () => (props.kiloAuth ? { kilo: "oauth" } : {}) as Record<string, ProviderAuthState>,
    isModelValid: () => true,
  }
  return <ProviderContext.Provider value={value}>{props.children}</ProviderContext.Provider>
}

/** @deprecated use MockProviderProvider; kept for callers that still call dispatchMockProviders */
function dispatchMockProviders() {}

export const defaultMockData = {
  session: [],
  session_status: {},
  session_diff: {},
  message: {} as Record<string, any[]>,
  part: {} as Record<string, any[]>,
  permission: {} as Record<string, any[]>,
  question: {},
  provider: { all: new Map(), connected: [], default: {} },
}
