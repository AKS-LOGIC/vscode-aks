import { createMemo, onCleanup, onMount } from "solid-js"
import { createStore } from "solid-js/store"
import { useDialog } from "@aks-copilot/ui/context/dialog"
import { showToast } from "@aks-copilot/ui/toast"
import type { ProviderAuthMethod } from "@aks-copilot/sdk/v2/client"

import { useLanguage } from "../../../context/language"
import { useProvider } from "../../../context/provider"
import { useVSCode } from "../../../context/vscode"
import { createProviderAction } from "../../../utils/provider-action"
import {
  buildFallbackMethods,
  optionText as optionTextFor,
  promptLabel as promptLabelFor,
  promptPlaceholder as promptPlaceholderFor,
  type Prompt,
  type ViewState,
} from "./logic"

export interface ProviderConnectDialogProps {
  providerID: string
  oauthOnly?: boolean
}

/** State and actions for the provider connect dialog. */
export function useProviderConnect(props: ProviderConnectDialogProps) {
  const dialog = useDialog()
  const language = useLanguage()
  const provider = useProvider()
  const vscode = useVSCode()
  const action = createProviderAction(vscode)

  const [state, setState] = createStore<ViewState>({})

  const item = createMemo(() => provider.providers()[props.providerID])
  const name = () => item()?.name ?? props.providerID
  const methods = createMemo<ProviderAuthMethod[]>(() => {
    const fallback = () => buildFallbackMethods(props.providerID, language.t)
    const list = provider.authMethods()[props.providerID] ?? fallback()
    if (props.oauthOnly) return list.filter((item) => item.type === "oauth")
    return list
  })
  const method = createMemo(() => {
    const index = state.methodIndex
    return index === undefined ? undefined : methods()[index]
  })
  const bedrockKeys = () =>
    props.providerID === "amazon-bedrock" && method()?.prompts?.some((prompt) => prompt.key === "secretAccessKey")
  const vertexCredentials = () => props.providerID === "google-vertex" && method()?.type === "api"

  function optional(prompt: Prompt) {
    if (bedrockKeys() && prompt.key === "sessionToken") return true
    if (vertexCredentials() && prompt.key === "project") return true
    return false
  }

  const promptLabel = (prompt: Prompt) => promptLabelFor(language.t, props.providerID, prompt)
  const promptPlaceholder = (prompt: Prompt) => promptPlaceholderFor(language.t, props.providerID, prompt)
  const optionText = (prompt: Prompt, option: { label: string; value: string; hint?: string }) =>
    optionTextFor(language.t, props.providerID, prompt, option)

  onCleanup(action.dispose)

  onMount(() => {
    if (methods().length !== 1) return
    selectMethod(0)
  })

  function openExternal(url: string) {
    vscode.postMessage({ type: "openExternal", url })
  }

  function reset() {
    action.clear()
    setState({
      methodIndex: undefined,
      authorization: undefined,
      phase: undefined,
      error: undefined,
      field: undefined,
      failed: undefined,
    })
  }

  function back() {
    if (methods().length === 1) {
      dialog.close()
      return
    }
    reset()
  }

  function fail(message: string) {
    const failed = state.authorization?.method === "auto" || state.phase === "authorizing"
    setState({
      ...state,
      phase: undefined,
      error: failed ? undefined : message,
      field: undefined,
      failed: failed ? message : undefined,
    })
  }

  function succeed() {
    showToast({
      variant: "success",
      icon: "circle-check",
      title: language.t("provider.connect.toast.connected.title", { provider: name() }),
      description: language.t("provider.connect.toast.connected.description", { provider: name() }),
    })
    dialog.close()
  }

  function selectMethod(index: number) {
    const current = methods()[index]
    action.clear()
    setState({
      methodIndex: index,
      authorization: undefined,
      phase: current?.type === "oauth" ? "authorizing" : undefined,
      error: undefined,
      field: undefined,
      failed: undefined,
    })
    if (current?.type !== "oauth") return

    action.send(
      {
        type: "authorizeProviderOAuth",
        providerID: props.providerID,
        method: index,
      },
      {
        onOAuthReady: (message) => {
          setState({
            ...state,
            authorization: message.authorization,
            phase: undefined,
            error: undefined,
            failed: undefined,
          })
        },
        onError: (message) => fail(message.message),
      },
    )
  }

  function connect(apiKey: string, metadata?: Record<string, string>) {
    setState({
      ...state,
      phase: "connecting",
      error: undefined,
      field: undefined,
      failed: undefined,
    })
    action.send(
      {
        type: "connectProvider",
        providerID: props.providerID,
        apiKey,
        metadata,
      },
      {
        onConnected: succeed,
        onError: (message) => fail(message.message),
      },
    )
  }

  function complete(code?: string) {
    const index = state.methodIndex
    if (index === undefined) return

    setState({
      ...state,
      phase: "connecting",
      error: undefined,
      field: undefined,
      failed: undefined,
    })
    action.send(
      {
        type: "completeProviderOAuth",
        providerID: props.providerID,
        method: index,
        code,
      },
      {
        onConnected: succeed,
        onError: (message) => fail(message.message),
      },
    )
  }

  const title = () => language.t("provider.connect.title", { provider: name() })

  return {
    props,
    language,
    dialog,
    state,
    setState,
    name,
    methods,
    method,
    bedrockKeys,
    vertexCredentials,
    optional,
    promptLabel,
    promptPlaceholder,
    optionText,
    openExternal,
    reset,
    back,
    fail,
    succeed,
    selectMethod,
    connect,
    complete,
    title,
  }
}

export type ProviderConnectContext = ReturnType<typeof useProviderConnect>
