/**
 * Pure helpers that map a native chat mode selection to an aks-copilot engine
 * agent name.
 *
 * The workbench passes the selected mode through `ChatRequest.modeInstructions2`
 * (the proposed `chatParticipantPrivate` API). Built-in kinds (`Ask`, `Edit`,
 * `Agent`) carry `isBuiltin`, custom agents carry the `.agent.md` URI we
 * generated in mode-agent-files.ts, whose basename is the engine agent name.
 */

export interface aks_copilot_mode_instructions {
	readonly name?: string
	readonly uri?: { toString(): string }
	readonly isBuiltin?: boolean
}

export interface aks_copilot_mode_request {
	readonly modeInstructions2?: aks_copilot_mode_instructions
}

/** Built-in VS Code chat kinds mapped to their default engine agent. */
const BUILTIN_MODE_TO_ENGINE: Readonly<Record<string, string>> = {
	ask: "ask",
	edit: "code",
	agent: "code",
}

/** Lowercase, hyphenated identifier suitable for a file name. */
export function aks_copilot_slugify_mode_name(name: string): string {
	return name
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
}

/**
 * Recover the engine agent name from a generated `.agent.md` URI. The writer
 * names each file `<engine-agent>.agent.md`, so this is a lossless round trip.
 */
export function aks_copilot_engine_mode_from_uri(uri: string | undefined): string | undefined {
	if (!uri) {
		return undefined
	}
	const without_query = uri.split(/[?#]/)[0]
	const base = without_query.split("/").pop()
	if (!base) {
		return undefined
	}
	const stripped = base.replace(/\.agent\.md$/i, "").replace(/\.md$/i, "")
	return stripped || undefined
}

/**
 * Resolve the engine agent for a chat request, or `undefined` to use the
 * engine's default. Returns `undefined` for an unrecognized built-in so we
 * never forward a display label as an engine agent name.
 */
export function aks_copilot_resolve_engine_mode(request: aks_copilot_mode_request): string | undefined {
	const mode = request.modeInstructions2
	if (!mode) {
		return undefined
	}
	if (mode.isBuiltin) {
		const key = mode.name?.trim().toLowerCase()
		return key ? BUILTIN_MODE_TO_ENGINE[key] : undefined
	}
	const from_uri = aks_copilot_engine_mode_from_uri(mode.uri?.toString())
	if (from_uri) {
		return from_uri
	}
	return mode.name ? aks_copilot_slugify_mode_name(mode.name) : undefined
}
