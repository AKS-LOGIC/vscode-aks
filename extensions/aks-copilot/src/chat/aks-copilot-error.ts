/**
 * Extracts a human-readable message from an aks-copilot engine error.
 *
 * Engine errors are tagged unions shaped `{ name, data: { message } }`
 * (ProviderAuthError, APIError, UnknownError, ...), but may also arrive as a
 * plain string or an Error. The participant previously read `.message`
 * directly, which produced "unknown error" for every tagged engine error.
 */

export interface aks_copilot_engine_error {
	readonly name?: string
	readonly message?: string
	readonly data?: { readonly message?: string }
}

export function aks_copilot_error_message(error: unknown): string {
	if (typeof error === "string" && error) {
		return error
	}
	if (error && typeof error === "object") {
		const value = error as aks_copilot_engine_error
		if (typeof value.data?.message === "string" && value.data.message) {
			return value.data.message
		}
		if (typeof value.message === "string" && value.message) {
			return value.message
		}
		if (typeof value.name === "string" && value.name) {
			return value.name
		}
	}
	return "unknown error"
}
