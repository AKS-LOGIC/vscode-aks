import { createContext, createSignal, onCleanup, useContext, type Accessor, type ParentComponent } from "solid-js"
import {
  EMPTY_KILO_EMBEDDING_MODEL_CATALOG,
  type aks_copilot_embedding_model_catalog,
} from "@aks-copilot/indexing/embedding-models"
import { useVSCode } from "./vscode"
import type { ExtensionMessage } from "../types/messages"

type aks_copilot_embedding_models_context_value = {
  catalog: Accessor<aks_copilot_embedding_model_catalog>
}

export const aks_copilot_embedding_models_context = createContext<aks_copilot_embedding_models_context_value>()

export const aks_copilot_embedding_models_provider: ParentComponent = (props) => {
  const vscode = useVSCode()
  const [catalog, setCatalog] = createSignal<aks_copilot_embedding_model_catalog>(EMPTY_KILO_EMBEDDING_MODEL_CATALOG)

  const unsubscribe = vscode.onMessage((message: ExtensionMessage) => {
    if (message.type !== "kiloEmbeddingModelsLoaded") return
    setCatalog(message.catalog)
  })

  vscode.postMessage({ type: "requestKiloEmbeddingModels" })

  onCleanup(unsubscribe)

  return <aks_copilot_embedding_models_context.Provider value={{ catalog }}>{props.children}</aks_copilot_embedding_models_context.Provider>
}

export function useKiloEmbeddingModels(): aks_copilot_embedding_models_context_value {
  const context = useContext(aks_copilot_embedding_models_context)
  if (!context) {
    throw new Error("useKiloEmbeddingModels must be used within a aks_copilot_embedding_models_provider")
  }
  return context
}
