import type { ProviderAuthMethod } from "@aks-copilot/sdk/v2/client"

export type Prompt = NonNullable<ProviderAuthMethod["prompts"]>[number]

export interface ViewState {
  methodIndex?: number
  authorization?: import("@aks-copilot/sdk/v2/client").ProviderAuthAuthorization
  phase?: "authorizing" | "connecting"
  error?: string
  field?: string
  failed?: string
}

export function formatError(value: unknown, fallback: string): string {
  if (value && typeof value === "object" && "message" in value) {
    const message = (value as { message?: unknown }).message
    if (typeof message === "string" && message) return message
  }
  if (typeof value === "string" && value) return value
  return fallback
}

export function visible(prompt: Prompt, values: Record<string, string>) {
  const rule = prompt.when
  if (!rule) return true
  const value = values[rule.key] ?? ""
  if (rule.op === "eq") return value === rule.value
  return value !== rule.value
}

/** Fallback auth methods when the SDK exposes none for a provider. */
export function buildFallbackMethods(providerID: string, t: (key: string) => string): ProviderAuthMethod[] {
  if (providerID === "amazon-bedrock") {
    return [
      {
        type: "api",
        label: t("provider.connect.bedrock.method.accessKeys"),
        prompts: [
          {
            type: "text",
            key: "secretAccessKey",
            message: t("provider.connect.bedrock.secretAccessKey.label"),
            placeholder: t("provider.connect.bedrock.secretAccessKey.placeholder"),
          },
          {
            type: "text",
            key: "sessionToken",
            message: t("provider.connect.bedrock.sessionToken.label"),
            placeholder: t("provider.connect.bedrock.sessionToken.placeholder"),
          },
          {
            type: "text",
            key: "region",
            message: t("provider.connect.bedrock.region.label"),
            placeholder: t("provider.connect.bedrock.region.placeholder"),
          },
        ],
      },
      { type: "api", label: t("provider.connect.bedrock.method.apiKey") },
    ]
  }
  if (providerID === "google-vertex") {
    return [
      {
        type: "api",
        label: t("provider.connect.vertex.method.serviceAccount"),
        prompts: [
          {
            type: "text",
            key: "project",
            message: t("provider.connect.vertex.project.label"),
            placeholder: t("provider.connect.vertex.project.placeholder"),
          },
          {
            type: "text",
            key: "location",
            message: t("provider.connect.vertex.location.label"),
            placeholder: t("provider.connect.vertex.location.placeholder"),
          },
        ],
      },
    ]
  }
  return [{ type: "api", label: t("provider.connect.method.apiKey") }]
}

export function promptLabel(t: (key: string) => string, providerID: string, prompt: Prompt) {
  if (providerID === "azure" && prompt.key === "endpointType") {
    return t("provider.connect.azure.endpointType.label")
  }
  if (providerID === "azure" && prompt.key === "resourceName") {
    return t("provider.connect.azure.resourceName.label")
  }
  if (providerID === "azure" && prompt.key === "baseURL") {
    return t("provider.connect.azure.baseURL.label")
  }
  return prompt.message
}

export function promptPlaceholder(t: (key: string) => string, providerID: string, prompt: Prompt) {
  if (providerID === "azure" && prompt.key === "resourceName") {
    return t("provider.connect.azure.resourceName.placeholder")
  }
  if (providerID === "azure" && prompt.key === "baseURL") {
    return t("provider.connect.azure.baseURL.placeholder")
  }
  if (prompt.type === "text") return prompt.placeholder
  return undefined
}

export function optionLabel(
  t: (key: string) => string,
  providerID: string,
  prompt: Prompt,
  option: { label: string; value: string; hint?: string },
) {
  if (providerID === "azure" && prompt.key === "endpointType" && option.value === "resourceName") {
    return t("provider.connect.azure.endpointType.resourceName.label")
  }
  if (providerID === "azure" && prompt.key === "endpointType" && option.value === "baseURL") {
    return t("provider.connect.azure.endpointType.baseURL.label")
  }
  return option.label
}

export function optionHint(
  t: (key: string) => string,
  providerID: string,
  prompt: Prompt,
  option: { label: string; value: string; hint?: string },
) {
  if (providerID === "azure" && prompt.key === "endpointType" && option.value === "resourceName") {
    return t("provider.connect.azure.endpointType.resourceName.hint")
  }
  if (providerID === "azure" && prompt.key === "endpointType" && option.value === "baseURL") {
    return t("provider.connect.azure.endpointType.baseURL.hint")
  }
  return option.hint
}

export function optionText(
  t: (key: string) => string,
  providerID: string,
  prompt: Prompt,
  option: { label: string; value: string; hint?: string },
) {
  const label = optionLabel(t, providerID, prompt, option)
  const hint = optionHint(t, providerID, prompt, option)
  return hint ? `${label} (${hint})` : label
}
