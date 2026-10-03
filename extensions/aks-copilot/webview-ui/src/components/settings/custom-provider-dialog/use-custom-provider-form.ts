import { createSignal, onCleanup } from "solid-js"
import { createStore, reconcile } from "solid-js/store"
import { useDialog } from "@aks-copilot/ui/context/dialog"
import { showToast } from "@aks-copilot/ui/toast"

import { useConfig } from "../../../context/config"
import { useLanguage } from "../../../context/language"
import { useProvider } from "../../../context/provider"
import { useVSCode } from "../../../context/vscode"
import { createProviderAction } from "../../../utils/provider-action"
import { validateCustomProvider } from "../CustomProviderValidation"
import type { FormErrors, FormState } from "../CustomProviderValidation"
import type { ModelEntry } from "../CustomProviderModelCard"
import {
  getProviderTemplate,
  initForm,
  resolveAuth,
  type CustomProviderDialogProps,
} from "./helpers"
import { useModelFetch } from "./use-model-fetch"

/** Form state, fetch wiring and submit handling for the custom provider dialog. */
export function useCustomProviderForm(props: CustomProviderDialogProps) {
  const dialog = useDialog()
  const { config } = useConfig()
  const provider = useProvider()
  const language = useLanguage()
  const vscode = useVSCode()
  const action = createProviderAction(vscode)
  onCleanup(action.dispose)

  const editing = () => !!props.existing

  const auth = resolveAuth(props.existing, provider.authStates())
  const template = props.existing ? undefined : getProviderTemplate(props.template)
  const [form, setForm] = createStore<FormState>(initForm(props.existing, auth, template))

  const [errors, setErrors] = createStore<FormErrors>({
    providerID: undefined,
    name: undefined,
    baseURL: undefined,
    models: form.models.map((m) => ({ variants: m.variants.map(() => ({})) })),
    headers: form.headers.map(() => ({})),
  })
  const [apiTouched, setApiTouched] = createSignal(false)

  const applyModels = (merged: ModelEntry[]) => {
    setForm("models", merged)
    setErrors(
      "models",
      merged.map((m) => ({ variants: m.variants.map(() => ({})) })),
    )
  }

  const fetchCtx = useModelFetch({
    models: () => form.models,
    headers: () => form.headers,
    providerID: () => props.existing?.providerID,
    initialPackage: form.npm,
    initialURL: form.baseURL,
    t: (key, options) => language.t(key, options),
    postMessage: (message) => vscode.postMessage(message),
    onMessage: (handler) => vscode.onMessage(handler),
    applyModels,
  })

  function goBack() {
    if (props.onBack) {
      props.onBack()
      return
    }
    dialog.close()
  }

  function addModel() {
    setForm("models", (v) => [
      ...v,
      { id: "", name: "", reasoning: false, supportsImages: false, modalities: {}, variants: [] },
    ])
    setErrors("models", (v) => [...v, { variants: [] }])
  }

  function removeModel(index: number) {
    if (form.models.length <= 1) return
    setForm("models", (v) => v.filter((_, i) => i !== index))
    setErrors("models", (v) => v.filter((_, i) => i !== index))
  }

  function toggleAllReasoning() {
    const all = form.models.length > 0 && form.models.every((m) => m.reasoning)
    const target = !all
    form.models.forEach((_, i) => setForm("models", i, "reasoning", target))
  }

  function toggleAllImages() {
    const all = form.models.length > 0 && form.models.every((m) => m.supportsImages)
    const target = !all
    form.models.forEach((_, i) => setForm("models", i, "supportsImages", target))
  }

  function addHeader() {
    setForm("headers", (v) => [...v, { key: "", value: "" }])
    setErrors("headers", (v) => [...v, {}])
  }

  function removeHeader(index: number) {
    if (form.headers.length <= 1) return
    setForm("headers", (v) => v.filter((_, i) => i !== index))
    setErrors("headers", (v) => v.filter((_, i) => i !== index))
  }

  function validate() {
    const output = validateCustomProvider({
      form,
      t: language.t,
      editing: editing(),
      disabledProviders: config().disabled_providers ?? [],
      existingProviderIDs: new Set(Object.keys(provider.providers())),
      existingEnv: props.existing?.config?.env,
    })
    setErrors(reconcile(output.errors))
    return output.result
  }

  function save(e: SubmitEvent) {
    e.preventDefault()
    if (form.saving) return

    const result = validate()
    if (!result) return

    setForm("saving", true)

    action.send(
      {
        type: "saveCustomProvider",
        providerID: result.providerID,
        config: result.config,
        apiKey: apiTouched() ? result.key : undefined,
        apiKeyChanged: apiTouched(),
      },
      {
        onConnected: () => {
          setForm("saving", false)
          dialog.close()
          showToast({
            variant: "success",
            icon: "circle-check",
            title: language.t("provider.connect.toast.connected.title", { provider: result.name }),
            description: language.t("provider.connect.toast.connected.description", { provider: result.name }),
          })
        },
        onError: (message) => {
          setForm("saving", false)
          showToast({ title: language.t("common.requestFailed"), description: message.message })
        },
      },
    )
  }

  return {
    language,
    vscode,
    editing,
    form,
    setForm,
    errors,
    apiTouched,
    setApiTouched,
    fetchCtx,
    goBack,
    addModel,
    removeModel,
    toggleAllReasoning,
    toggleAllImages,
    addHeader,
    removeHeader,
    save,
  }
}

export type CustomProviderFormContext = ReturnType<typeof useCustomProviderForm>
