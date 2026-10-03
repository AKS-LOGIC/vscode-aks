/**
 * Extracts the engine model the user picked in the workbench model picker.
 *
 * Models are exposed through the aks-copilot language-model provider with an
 * id of `<providerID>/<modelID>`, which is exactly the engine's model tuple.
 */

export interface aks_copilot_model_selection {
	readonly providerID: string
	readonly modelID: string
}

export interface aks_copilot_model_request {
	readonly model?: {
		readonly vendor?: string
		readonly id?: string
	}
}

export function aks_copilot_model_selection(request: aks_copilot_model_request): aks_copilot_model_selection | undefined {
	const model = request.model
	if (!model?.id || model.vendor !== "aks-copilot") {
		return undefined
	}
	const slash = model.id.indexOf("/")
	if (slash <= 0 || slash === model.id.length - 1) {
		return undefined
	}
	return { providerID: model.id.slice(0, slash), modelID: model.id.slice(slash + 1) }
}
