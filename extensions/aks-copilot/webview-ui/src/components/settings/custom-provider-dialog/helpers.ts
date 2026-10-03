import type { ProviderAuthState, ProviderConfig } from "../../../types/messages"
import { MASKED_CUSTOM_PROVIDER_KEY, resolveCustomProviderKey } from "../../../../../src/shared/custom-provider"
import {
  CUSTOM_PROVIDER_PACKAGE,
  isCustomProviderPackage,
  type CustomProviderPackage,
} from "../../../../../src/shared/provider-model"
import { getProviderTemplate, type ProviderTemplate } from "../../../../../src/shared/provider-templates"
import type {
  ChatTemplateArgsValue,
  Modalities,
  Modality,
  ModelEntry,
  OutputEffortValue,
  ReasoningEffortValue,
  ThinkingTypeValue,
  VariantEntry,
} from "../CustomProviderModelCard"
import type { FormState, HeaderRow } from "../CustomProviderValidation"

export const DEBOUNCE_MS = 500
export const SEARCH_DEBOUNCE_MS = 150

export const PACKAGE_OPTIONS: Array<{ value: CustomProviderPackage; label: string }> = [
  { value: "@ai-sdk/openai-compatible", label: "OpenAI Compatible" },
  { value: "@ai-sdk/openai", label: "OpenAI Responses" },
  { value: "@ai-sdk/anthropic", label: "Anthropic Messages" },
]

export { CUSTOM_PROVIDER_PACKAGE }
export { isCustomProviderPackage }
export { MASKED_CUSTOM_PROVIDER_KEY }
export { getProviderTemplate }
export type { ProviderTemplate }
export type { ProviderAuthState, ProviderConfig }
export type { FormState, HeaderRow }

/** Subsequence fuzzy match — "gpt4o" matches "gpt-4o-mini". */
export function fuzzy(query: string, target: string) {
  const q = query.toLowerCase()
  const t = target.toLowerCase()
  let qi = 0
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) qi++
  }
  return qi === q.length
}

export type FetchedModel = { id: string; name: string }
export type RawModel = {
  name?: string
  reasoning?: boolean
  modalities?: { input?: unknown; output?: unknown }
  variants?: Record<string, Record<string, unknown>>
}

// Keep this aligned with the CLI provider schema; the UI only exposes image.
const MODES = new Set<Modality>(["text", "audio", "image", "video", "pdf"])

function list(raw: unknown): Modality[] | undefined {
  if (!Array.isArray(raw)) return
  const set = new Set<Modality>()
  raw.forEach((item) => {
    if (typeof item === "string" && MODES.has(item as Modality)) set.add(item as Modality)
  })
  return set.size ? [...set] : undefined
}

function modes(raw: unknown): Modalities {
  if (!raw || typeof raw !== "object") return {}
  const obj = raw as { input?: unknown; output?: unknown }
  const input = list(obj.input)
  const output = list(obj.output)
  return {
    ...(input ? { input } : {}),
    ...(output ? { output } : {}),
  }
}

function parseVariant([name, cfg]: [string, Record<string, unknown>]): VariantEntry {
  return {
    name,
    raw: cfg,
    enableThinking: typeof cfg.enable_thinking === "boolean" ? cfg.enable_thinking : undefined,
    thinking:
      typeof cfg.thinking === "object" && cfg.thinking !== null
        ? ((cfg.thinking as { type?: string }).type as ThinkingTypeValue)
        : undefined,
    splitReasoning: typeof cfg.reasoning_split === "boolean" ? cfg.reasoning_split : undefined,
    reasoningEffort:
      typeof cfg.reasoningEffort === "string" ? (cfg.reasoningEffort as ReasoningEffortValue) : undefined,
    outputEffort: typeof cfg.effort === "string" ? (cfg.effort as OutputEffortValue) : undefined,
    chatTemplateArgs:
      typeof cfg.chat_template_args === "object" && cfg.chat_template_args !== null
        ? ((cfg.chat_template_args as { enable_thinking?: boolean }).enable_thinking as ChatTemplateArgsValue)
        : undefined,
  }
}

export function initModels(cfg: ProviderConfig | undefined): ModelEntry[] {
  const empty = { id: "", name: "", reasoning: false, supportsImages: false, modalities: {}, variants: [] }
  if (!cfg?.models || typeof cfg.models !== "object") return [{ ...empty }]
  const entries = Object.entries(cfg.models)
  if (entries.length === 0) return [{ ...empty }]
  return entries.map(([id, model]) => {
    const raw = model as RawModel
    const modalities = modes(raw.modalities)
    const input = modalities.input ?? []
    return {
      id,
      name: raw.name ?? id,
      reasoning: raw.reasoning ?? false,
      supportsImages: input.includes("image"),
      modalities,
      variants: Object.entries(raw.variants ?? {}).map(parseVariant),
    }
  })
}

export function initHeaders(cfg: ProviderConfig | undefined): HeaderRow[] {
  const opts = cfg?.options as { headers?: Record<string, string> } | undefined
  const headers = opts?.headers
  if (!headers || typeof headers !== "object") return [{ key: "", value: "" }]
  const entries = Object.entries(headers)
  if (entries.length === 0) return [{ key: "", value: "" }]
  return entries.map(([key, value]) => ({ key, value }))
}

export type ExistingProvider = {
  providerID: string
  name: string
  config: ProviderConfig
}

export function resolveAuth(existing: ExistingProvider | undefined, states: Record<string, ProviderAuthState>) {
  if (!existing || existing.config.env?.length) return
  return states[existing.providerID]
}

export function initNewForm(template: ProviderTemplate | undefined): FormState {
  const env = template?.env.at(0)
  return {
    providerID: template?.id ?? "",
    name: template?.name ?? "",
    npm: template?.npm ?? CUSTOM_PROVIDER_PACKAGE,
    baseURL: template?.baseURL ?? "",
    apiKey: env ? `{env:${env}}` : "",
    models: initModels(undefined),
    headers: initHeaders(undefined),
    saving: false,
  }
}

export function initEditForm(existing: ExistingProvider | undefined, auth: ProviderAuthState | undefined): FormState {
  const npm = existing?.config?.npm
  return {
    providerID: existing?.providerID ?? "",
    name: existing?.name ?? "",
    npm: isCustomProviderPackage(npm) ? npm : CUSTOM_PROVIDER_PACKAGE,
    baseURL: (existing?.config?.options as { baseURL?: string } | undefined)?.baseURL ?? "",
    apiKey: resolveCustomProviderKey(auth),
    models: initModels(existing?.config),
    headers: initHeaders(existing?.config),
    saving: false,
  }
}

export function initForm(
  existing: ExistingProvider | undefined,
  auth: ProviderAuthState | undefined,
  template: ProviderTemplate | undefined,
): FormState {
  return existing ? initEditForm(existing, auth) : initNewForm(template)
}

export interface CustomProviderDialogProps {
  onBack?: () => void
  /** When set, the dialog opens in edit mode with pre-filled values. */
  existing?: ExistingProvider
  /** Preset id that pre-fills a new provider config. Ignored when editing. */
  template?: string
}
