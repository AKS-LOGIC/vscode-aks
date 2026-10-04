/**
 * Extracts the engine model and reasoning level the user picked in the workbench
 * model picker.
 *
 * Models are exposed one vendor per provider (`llmgateway`, `commandcode`), so
 * the request's vendor IS the engine's provider id and the model id is the
 * engine's model id. Nothing is parsed out of the id, which is what kept working
 * when model ids contain slashes (`accounts/fireworks/models/x`).
 *
 * Older builds stored the provider inside the id as `<providerID>/<modelID>` and
 * registered everything under one `aks-copilot` / `devpass` vendor. Those ids
 * still show up in saved chat sessions, so they are recognised rather than
 * dropped on the floor — a stale selection should still pick the model the user
 * chose, not silently fall back to the engine default.
 */

export interface aks_copilot_model_selection {
	readonly providerID: string
	readonly modelID: string
	/** Reasoning level from the picker, sent to the engine as the model variant. */
	readonly variant?: string
}

export interface aks_copilot_model_request {
	readonly model?: {
		readonly vendor?: string
		readonly id?: string
	}
	/** Per-model picker configuration; `thinkingLevel` holds the reasoning level. */
	readonly modelConfiguration?: Readonly<Record<string, unknown>>
}

/** Vendor ids this fork registers, plus the ones an earlier build saved. */
const LEGACY_VENDOR: Readonly<Record<string, string>> = {
	devpass: "llmgateway",
	"aks-copilot": "llmgateway",
}

/** The vendors we register today. Anything else is not ours to route. */
const OUR_VENDORS: ReadonlySet<string> = new Set(["llmgateway", "commandcode"])

function normalize_vendor(vendor: string | undefined): string | undefined {
	if (!vendor) {
		return undefined
	}
	const id = LEGACY_VENDOR[vendor] ?? vendor
	return OUR_VENDORS.has(id) ? id : undefined
}

/**
 * Reasoning level the picker chose, from the model configuration the workbench
 * sends alongside the request. `thinkingLevel` is the key the picker writes;
 * `reasoningEffort` is accepted because agent-host providers use that name.
 */
export function aks_copilot_variant(request: aks_copilot_model_request): string | undefined {
	const config = request.modelConfiguration
	if (!config) {
		return undefined
	}
	for (const key of ["thinkingLevel", "reasoningEffort"] as const) {
		const value = config[key]
		if (typeof value === "string" && value.length > 0) {
			return value
		}
	}
	return undefined
}

export function aks_copilot_model_selection(request: aks_copilot_model_request): aks_copilot_model_selection | undefined {
	const model = request.model
	if (!model?.id) {
		return undefined
	}
	const providerID = normalize_vendor(model.vendor)
	if (!providerID) {
		return undefined
	}

	// Legacy `<providerID>/<modelID>`: drop a leading segment that names a provider
	// we know, so an old saved id still resolves to the same engine model. A model
	// id may itself contain slashes, so only a recognised provider prefix is
	// stripped — never a generic "first segment".
	let modelID = model.id
	const slash = modelID.indexOf("/")
	if (slash > 0) {
		const head = modelID.slice(0, slash)
		const normalized_head = normalize_vendor(head) ?? LEGACY_VENDOR[head]
		if (normalized_head === providerID) {
			modelID = modelID.slice(slash + 1)
		}
	}
	if (!modelID) {
		return undefined
	}

	return { providerID, modelID, variant: aks_copilot_variant(request) }
}
