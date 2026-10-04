/**
 * Pure mapping from the aks-copilot engine's provider catalog to the shape the
 * workbench model picker consumes. Kept free of the `vscode` module so it can
 * be unit-tested outside the extension host.
 */

const DEFAULT_MAX_INPUT_TOKENS = 128_000
const DEFAULT_MAX_OUTPUT_TOKENS = 16_384

export interface aks_copilot_engine_model {
	readonly id: string
	readonly name?: string
	readonly family?: string
	readonly status?: string
	readonly limit?: { readonly context?: number; readonly input?: number; readonly output?: number }
	readonly capabilities?: {
		readonly toolcall?: boolean
		readonly input?: { readonly image?: boolean }
	}
}

export interface aks_copilot_engine_provider {
	readonly id: string
	readonly name?: string
	readonly models?: Record<string, aks_copilot_engine_model>
}

export interface aks_copilot_model_info {
	readonly id: string
	readonly name: string
	readonly family: string
	readonly detail?: string
	readonly version: string
	readonly maxInputTokens: number
	readonly maxOutputTokens: number
	readonly capabilities: {
		readonly toolCalling: boolean
		readonly imageInput: boolean
	}
	readonly isUserSelectable: boolean
}

function positive(value: number | undefined): number | undefined {
	return typeof value === "number" && value > 0 ? value : undefined
}

function max_input_tokens(model: aks_copilot_engine_model): number {
	return positive(model.limit?.input) ?? positive(model.limit?.context) ?? DEFAULT_MAX_INPUT_TOKENS
}

export function aks_copilot_model_info(
	model: aks_copilot_engine_model,
	provider: aks_copilot_engine_provider,
	selectable = true,
): aks_copilot_model_info {
	return {
		id: `${provider.id}/${model.id}`,
		name: model.name ?? model.id,
		family: model.family ?? provider.id,
		detail: provider.name,
		version: "1",
		maxInputTokens: max_input_tokens(model),
		maxOutputTokens: positive(model.limit?.output) ?? DEFAULT_MAX_OUTPUT_TOKENS,
		capabilities: {
			toolCalling: model.capabilities?.toolcall ?? true,
			imageInput: model.capabilities?.input?.image ?? false,
		},
		isUserSelectable: selectable,
	}
}

/** Every model of every engine provider, as native model-picker entries. */
export function aks_copilot_model_catalog(
	providers: readonly aks_copilot_engine_provider[],
	enabledModels: Readonly<Record<string, readonly string[]>> = {},
): aks_copilot_model_info[] {
	const models: aks_copilot_model_info[] = []
	for (const provider of providers) {
		// A provider must expose its models or VS Code shows no provider at all.
		// Models the user has not enabled are exposed with isUserSelectable:false,
		// which keeps them out of the picker without making the provider vanish.
		void enabledModels
		for (const model of Object.values(provider.models ?? {})) {
			// Always user-selectable. Hiding models by default hides them from the
			// Language Models editor too, leaving no way to enable them.
			models.push(aks_copilot_model_info(model, provider, true))
		}
	}
	return models
}
