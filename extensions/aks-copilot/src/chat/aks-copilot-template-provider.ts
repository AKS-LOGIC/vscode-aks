/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Models for an extension-defined provider (devpass, commandcode).
 *
 * A custom provider is a base URL and a key, exactly like any OpenAI-compatible
 * provider, so its model list comes from that base URL's `/models` endpoint.
 * The key is read back from the config written at sign-in because the SDK has no
 * `auth.get`. Shared so the native model provider and the extension's pickers
 * report the same models for the same provider.
 */

import * as vscode from "vscode"
import type { aks_copilot_connection_service } from "../services/cli-backend"
import { fetchOpenAIModels } from "../shared/fetch-models"
import { PROVIDER_TEMPLATES, type ProviderTemplate } from "../shared/provider-templates"
import { aks_copilot_catalog_cache } from "../shared/catalog-cache"
import type { aks_copilot_engine_provider } from "./aks-copilot-model-catalog"

const template_provider_cache = new aks_copilot_catalog_cache<aks_copilot_engine_provider>()

export async function aks_copilot_template_provider(
	connection_service: aks_copilot_connection_service,
	template: ProviderTemplate,
): Promise<aks_copilot_engine_provider> {
	// The /models discovery call is a network round trip to a remote API, and the
	// picker asks for the list repeatedly. Cache per provider id like the engine
	// catalog above; the key is the template id because its base URL is fixed.
	return template_provider_cache.get(`template:${template.id}`, () =>
		aks_copilot_template_provider_uncached(connection_service, template),
	)
}

async function aks_copilot_template_provider_uncached(
	connection_service: aks_copilot_connection_service,
	template: ProviderTemplate,
): Promise<aks_copilot_engine_provider> {
	const directory = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? process.cwd()
	let apiKey: string | undefined
	try {
		const client = await connection_service.getClientAsync(directory)
		const cfg = await (client as unknown as {
			global: { config: { get: (o: unknown) => Promise<{ data?: { provider?: Record<string, { api_key?: string; options?: { apiKey?: string } }> } }> } }
		}).global.config.get({})
		const entry = cfg.data?.provider?.[template.id]
		apiKey = entry?.api_key ?? entry?.options?.apiKey
	} catch {
		// A missing key is not fatal: some gateways list models unauthenticated.
	}
	const entries = await fetchOpenAIModels({ baseURL: template.baseURL, apiKey }).catch((err) => {
		console.warn(`[aks-copilot] listing models for ${template.id} failed:`, err)
		return [] as { id: string; name: string }[]
	})
	return {
		id: template.id,
		name: template.name,
		models: Object.fromEntries(entries.map((entry) => [entry.id, { id: entry.id, name: entry.name }])),
	}
}

/**
 * Every template the engine does not already implement, with its models. The
 * engine neither lists nor implements these, so the extension supplies them.
 */
export async function aks_copilot_template_providers(
	connection_service: aks_copilot_connection_service,
	engineIds: ReadonlySet<string>,
): Promise<aks_copilot_engine_provider[]> {
	const templates = Object.values(PROVIDER_TEMPLATES).filter((template) => !engineIds.has(template.id))
	return Promise.all(templates.map((template) => aks_copilot_template_provider(connection_service, template)))
}
