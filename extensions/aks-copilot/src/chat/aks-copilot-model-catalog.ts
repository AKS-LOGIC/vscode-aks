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
		readonly reasoning?: boolean
		readonly input?: { readonly image?: boolean }
	}
	/** The wire protocol the engine will use for this model. */
	readonly api?: { readonly id?: string; readonly url?: string; readonly npm?: string }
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
		/** LanguageModelChatApiType: 1 ChatCompletions, 2 Responses, 3 Messages. */
		readonly apiType?: 1 | 2 | 3
		/** Messages API models that accept adaptive thinking. */
		readonly adaptiveThinking?: boolean
	}
	readonly isUserSelectable: boolean
}


/**
 * Map the engine's AI SDK package to LanguageModelChatApiType.
 * 1 ChatCompletions, 2 Responses, 3 Messages. Undefined when unknown, which the
 * API treats as "not declared".
 */
function api_type(model: aks_copilot_engine_model): 1 | 2 | 3 | undefined {
	const npm = model.api?.npm ?? ""
	if (npm.includes("anthropic")) {
		return 3
	}
	if (npm.includes("openai") || npm.includes("openai-compatible")) {
		// openai-compatible speaks Chat Completions; the native openai package
		// prefers the Responses API.
		return npm.includes("compatible") ? 1 : 2
	}
	return undefined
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
			apiType: api_type(model),
			// A model that reports reasoning can accept adaptive thinking.
			...(model.capabilities?.reasoning ? { adaptiveThinking: true } : {}),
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
		// Hidden from the PICKER unless chosen, so it is not overwhelmed by every
		// model of every gateway. The Language Models editor does not filter on
		// isUserSelectable, so the models stay listed and choosable there.
		// An empty enabled set means "nothing chosen yet", not "hide everything
		// forever".
		void enabledModels
		for (const model of Object.values(provider.models ?? {})) {
			// Always selectable so models reach the picker. Hiding is owned by the
			// native eye / hiddenModels list, which is a separate mechanism - an
			// open eye showed an empty picker while this flag was false.
			models.push(aks_copilot_model_info(model, provider, true))
		}
	}
	return models
}
