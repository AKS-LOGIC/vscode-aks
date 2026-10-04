/**
 * Provider login / credential entry for aks-copilot.
 *
 * Presents the engine's own authentication methods for a provider and lets the
 * user supply an API key (or OAuth inputs) from a native quick pick + input
 * boxes, then persists the credential through the engine's auth API.
 */

import * as vscode from "vscode"
import { PROVIDER_TEMPLATES } from "../shared/provider-templates"
import { MANAGED_ENGINE_PROVIDERS } from "../shared/provider-model"
import {
	aks_copilot_enabled_providers,
	aks_copilot_set_enabled_providers,
	aks_copilot_set_provider_authenticated,
	aks_copilot_clear_provider_authenticated,
} from "./aks-copilot-provider-settings"
import type { aks_copilot_connection_service } from "../services/cli-backend"

interface auth_prompt {
	readonly type?: string
	readonly key: string
	readonly message?: string
	readonly placeholder?: string
	readonly options?: ReadonlyArray<{ readonly label?: string; readonly value?: string }>
}

interface auth_method {
	readonly type: "oauth" | "api"
	readonly label: string
	readonly prompts?: readonly auth_prompt[]
}

interface auth_client {
	readonly provider: {
		list(
			input: unknown,
			options?: unknown,
		): Promise<{ data?: { all?: Array<{ id: string; models?: Record<string, { api?: { url?: string } }> }> } }>
		auth(input: unknown, options?: unknown): Promise<{ data?: Record<string, readonly auth_method[]> }>
		readonly oauth: {
			authorize(input: unknown, options?: unknown): Promise<{ data?: { url?: string; method?: string; instructions?: string } }>
			callback(input: unknown, options?: unknown): Promise<{ data?: unknown }>
		}
	}
	readonly auth: {
		set(input: unknown, options?: unknown): Promise<{ error?: unknown }>
		remove(input: unknown, options?: unknown): Promise<{ error?: unknown }>
	}
	readonly global: {
		readonly config: {
			get(options?: unknown): Promise<{ data?: { disabled_providers?: string[] } }>
			update(input: unknown, options?: unknown): Promise<{ data?: unknown; error?: unknown }>
		}
	}
}


/**
 * Register a template provider with the engine so it becomes a real provider.
 *
 * Storing a credential is not enough: the engine only instantiates providers it
 * has a definition for, and it implements none of the template providers
 * (devpass, commandcode). Without this the key sits on a provider the engine
 * does not know, so no provider, no models, and no working requests appear.
 *
 * Mirrors saveCustomProvider, which is how the custom-provider dialog makes a
 * provider known to the engine.
 */
async function register_template_provider(client: auth_client, id: string, apiKey?: string): Promise<void> {
	const template = PROVIDER_TEMPLATES[id as keyof typeof PROVIDER_TEMPLATES]
	if (!template) {
		return
	}
	const existing = (await client.global.config.get({})).data ?? {}
	const disabled = (existing.disabled_providers ?? []).filter((item) => item !== id)
	await client.global.config.update(
		{
			config: {
				provider: {
					[id]: {
						name: template.name,
						npm: template.npm,
						options: { baseURL: template.baseURL },
						env: template.env,
						// Kept alongside the credential so the extension can read it
						// back: the SDK exposes auth.set/remove but no auth.get, so
						// this is the only way to fetch the gateway's model list.
						...(apiKey ? { api_key: apiKey } : {}),
					},
				},
				disabled_providers: disabled,
			},
		},
		{ throwOnError: true },
	)
}

/**
 * Authenticate the engine provider that serves a custom provider's base URL.
 *
 * The engine only runs providers it implements. A custom provider (devpass) is
 * the extension's own, so a key stored only under it leaves the engine with no
 * usable provider and every prompt fails with `ProviderNoProvidersError`. When
 * the custom provider shares a base URL with an engine provider (llmgateway,
 * name "DevPass (LLM Gateway)"), store the key there too.
 */
async function authenticate_engine_equivalent(
	client: auth_client,
	provider_id: string,
	apiKey: string | undefined,
	directory: string,
): Promise<void> {
	if (!apiKey) return
	const template = PROVIDER_TEMPLATES[provider_id as keyof typeof PROVIDER_TEMPLATES]
	if (!template) return
	const base = template.baseURL.replace(/\/+$/, "")
	let engine_id: string | undefined
	try {
		const { data } = await client.provider.list({ directory }, { throwOnError: true })
		for (const provider of data?.all ?? []) {
			for (const model of Object.values(provider.models ?? {})) {
				if ((model.api?.url ?? "").replace(/\/+$/, "") === base) {
					engine_id = provider.id
					break
				}
			}
			if (engine_id) break
		}
	} catch {
		return
	}
	if (!engine_id || engine_id === provider_id) return
	await client.auth.set({ providerID: engine_id, auth: { type: "api", key: apiKey } })
}

function workspace_directory(): string {
	return vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? process.cwd()
}

/** Gather values for an auth method's prompt list. */
async function collect_inputs(method: auth_method): Promise<Record<string, string> | undefined> {
	const inputs: Record<string, string> = {}
	for (const prompt of method.prompts ?? []) {
		if (prompt.type === "select" && prompt.options?.length) {
			const picked = await vscode.window.showQuickPick(
				prompt.options.map((option) => ({
					label: option.label ?? option.value ?? "",
					value: option.value ?? option.label ?? "",
				})),
				{ title: prompt.message },
			)
			if (!picked) return undefined
			inputs[prompt.key] = picked.value
			continue
		}
		const answer = await vscode.window.showInputBox({
			title: prompt.message,
			placeHolder: prompt.placeholder,
			ignoreFocusOut: true,
		})
		if (answer === undefined) return undefined
		inputs[prompt.key] = answer
	}
	return inputs
}

async function login_api(client: auth_client, providerID: string, method: auth_method): Promise<string | undefined> {
	let key: string | undefined
	if (method.prompts?.length) {
		const inputs = await collect_inputs(method)
		if (inputs === undefined) return undefined
		key = inputs[method.prompts[0].key] ?? Object.values(inputs)[0]
	} else {
		key = await vscode.window.showInputBox({
			title: `API key for ${providerID}`,
			prompt: method.label,
			password: true,
			ignoreFocusOut: true,
		})
	}
	if (!key) {
		return undefined
	}
	const { error } = await client.auth.set({ providerID, auth: { type: "api", key } })
	if (error) {
		throw new Error(`Could not save the key: ${String(error)}`)
	}
	return key
}

async function login_oauth(client: auth_client, providerID: string, method: auth_method, method_id: number): Promise<boolean> {
	const inputs = await collect_inputs(method)
	if (inputs === undefined) return false
	const { data } = await client.provider.oauth.authorize({ providerID, method: method_id, inputs })
	if (!data?.url) {
		throw new Error("The engine did not return an authorization URL.")
	}
	// Device flows ("auto") hand the user a code in `instructions` that they must
	// enter on the provider's page; without showing it the flow cannot complete.
	// "code" flows instead redirect back with a code the user pastes below.
	if (data.instructions) {
		await vscode.window.showInformationMessage(data.instructions, { modal: true })
	}
	await vscode.env.openExternal(vscode.Uri.parse(data.url))
	if (data.method === "code") {
		const code = await vscode.window.showInputBox({
			title: `Finish signing in to ${providerID}`,
			prompt: "Paste the authorization code",
			ignoreFocusOut: true,
		})
		if (!code) return false
		await client.provider.oauth.callback({ providerID, method: method_id, code })
	}
	return true
}


/**
 * Change or clear a stored provider credential.
 *
 * Before this, the only way to replace a key was to re-run sign-in and know that
 * auth.set overwrites - there was no dedicated affordance, and no sign-out at
 * all. Both are offered here per provider.
 */
export async function aks_copilot_manage_credentials(
	context: vscode.ExtensionContext,
	connection_service: aks_copilot_connection_service,
): Promise<void> {
	const directory = workspace_directory()
	let client: Awaited<ReturnType<aks_copilot_connection_service["getClientAsync"]>>
	try {
		client = await connection_service.getClientAsync(directory)
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error)
		void vscode.window.showErrorMessage(`aks-copilot could not reach its engine: ${message}`)
		return
	}
	const engine = client as never as auth_client
	// This fork ships exactly two providers; the engine's own catalog (including
	// the Kilo Gateway) is never offered.
	const ids = Object.values(PROVIDER_TEMPLATES).map((template) => template.id)
	if (!ids.length) {
		void vscode.window.showInformationMessage("aks-copilot: no providers are configured.")
		return
	}

	const provider = await vscode.window.showQuickPick(ids, {
		title: "aks-copilot: manage provider credentials",
		placeHolder: "Select a provider",
	})
	if (!provider) return

	const action = await vscode.window.showQuickPick(
		[
			{ label: "$(key) Replace API key", action: "replace" as const },
			{ label: "$(sign-out) Sign out", action: "signout" as const },
		],
		{ title: `Credentials for ${provider}` },
	)
	if (!action) return

	if (action.action === "replace") {
		const key = await vscode.window.showInputBox({
			title: `API key for ${provider}`,
			password: true,
			ignoreFocusOut: true,
		})
		if (!key) return
		const { error } = await engine.auth.set({ providerID: provider, auth: { type: "api", key } })
		if (error) {
			void vscode.window.showErrorMessage(`aks-copilot: could not save the key: ${String(error)}`)
			return
		}
		await authenticate_engine_equivalent(engine, provider, key, directory)
		void vscode.window.showInformationMessage(`aks-copilot: API key replaced for ${provider}.`)
		return
	}

	const { error } = await engine.auth.remove({ providerID: provider })
	if (error) {
		void vscode.window.showErrorMessage(`aks-copilot: could not sign out: ${String(error)}`)
		return
	}
	// Signing out must also drop it from the enabled set, or it stays listed
	// with no usable credential.
	const enabled = aks_copilot_enabled_providers(context).filter((id) => id !== provider)
	await aks_copilot_set_enabled_providers(context, enabled)
	await aks_copilot_clear_provider_authenticated(context, provider)
	void vscode.window.showInformationMessage(`aks-copilot: signed out of ${provider}.`)
}

export async function aks_copilot_login_provider(
	context: vscode.ExtensionContext,
	connection_service: aks_copilot_connection_service,
): Promise<void> {
	const directory = workspace_directory()
	let client: Awaited<ReturnType<aks_copilot_connection_service["getClientAsync"]>>
	try {
		client = await connection_service.getClientAsync(directory)
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error)
		void vscode.window.showErrorMessage(`aks-copilot could not reach its engine: ${message}`)
		return
	}
	const engine = client as never as auth_client
	// Two providers only: the engine's llmgateway (with its own auth methods) and
	// the extension-defined templates. Everything else is never offered.
	const { data: auth_methods } = await engine.provider
		.auth({ directory }, { throwOnError: true })
		.catch(() => ({ data: undefined }))
	const engine_entries: Array<[string, readonly auth_method[]]> = Object.entries(auth_methods ?? {}).filter(
		([id, methods]) => methods.length > 0 && (MANAGED_ENGINE_PROVIDERS as readonly string[]).includes(id),
	)
	const template_entries: Array<[string, readonly auth_method[]]> = Object.values(PROVIDER_TEMPLATES).map((template) => [
		template.id,
		[{ type: "api" as const, label: `${template.name} API key` }] as readonly auth_method[],
	])
	const entries = [...engine_entries, ...template_entries]
	if (!entries.length) {
		void vscode.window.showInformationMessage("aks-copilot: no providers expose login methods.")
		return
	}

	const provider_pick = await vscode.window.showQuickPick(
		entries.map(([id, methods]) => ({
			label: id,
			description: methods.map((method) => method.label).join(", "),
			id,
			methods,
		})),
		{ title: "aks-copilot: sign in to a provider", placeHolder: "Select a provider" },
	)
	if (!provider_pick) return

	let method_index = 0
	let method = provider_pick.methods[0]
	if (provider_pick.methods.length > 1) {
		const method_pick = await vscode.window.showQuickPick(
			provider_pick.methods.map((entry, index) => ({ label: entry.label, description: entry.type, index })),
			{ title: `Sign in to ${provider_pick.id}` },
		)
		if (!method_pick) return
		method_index = method_pick.index
		method = provider_pick.methods[method_pick.index]
	}

	try {
		const api_key = method.type === "api" ? await login_api(engine, provider_pick.id, method) : undefined
		const done = method.type === "api" ? api_key !== undefined : await login_oauth(engine, provider_pick.id, method, method_index)
		if (done) {
			// Make the provider real to the engine, then enable it. Both are
			// required: without the definition the key belongs to a provider the
			// engine never instantiates, and without enabling it the provider is
			// filtered out of everything the extension renders.
			await register_template_provider(engine, provider_pick.id, api_key)
			// Also authenticate the engine provider serving the same base URL, or
			// the engine has no provider and every prompt fails.
			await authenticate_engine_equivalent(engine, provider_pick.id, api_key, directory)
			// The extension owns authentication for custom providers: the engine
			// neither lists nor connects them, so record the sign-in here - the
			// only point at which the key is in hand.
			await aks_copilot_set_provider_authenticated(context, provider_pick.id, api_key)
			// Signing in must also ENABLE the provider. Otherwise the credential is
			// stored but the provider is filtered out of the model list, so its
			// models never appear and the user sees nothing after a successful
			// sign-in. Models themselves stay off until chosen individually.
			const enabled = aks_copilot_enabled_providers(context)
			if (!enabled.includes(provider_pick.id)) {
				await aks_copilot_set_enabled_providers(context, [...enabled, provider_pick.id])
			}
			void vscode.window.showInformationMessage(
				`aks-copilot: signed in to ${provider_pick.id}. Use "aks-copilot: Choose Models" to enable its models.`,
			)
		}
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error)
		void vscode.window.showErrorMessage(`aks-copilot sign-in failed for ${provider_pick.id}: ${message}`)
	}
}
