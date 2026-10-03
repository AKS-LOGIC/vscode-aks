/**
 * Shared in-memory set of engine agent names that the mode provider discovered.
 * The chat participant consults it so a workspace `.agent.md` that is not an
 * aks-copilot engine mode is never forwarded as `agent` (which would fail with
 * "Agent not found"). Before the first successful discovery the set is unknown,
 * and lookups optimistically allow the mode.
 */

let known_engine_modes: ReadonlySet<string> | undefined

export function aks_copilot_set_known_modes(modes: readonly string[]): void {
	known_engine_modes = new Set(modes)
}

export function aks_copilot_is_known_engine_mode(mode: string): boolean {
	return known_engine_modes ? known_engine_modes.has(mode) : true
}
