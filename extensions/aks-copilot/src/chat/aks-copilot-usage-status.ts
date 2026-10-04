/**
 * Native chat status for provider plans and usage.
 *
 * Part of the webview->native migration tracked by script/check-native-surfaces.mjs.
 * Replaces the quota/usage half of the webview `profile` panel
 * (components/profile/ProviderUsageCards.tsx) with a `chatStatusItem`, so plan
 * state and quota windows appear in the workbench's own chat status UI.
 *
 * Scope: this covers *reporting* only. Device authorisation
 * (components/profile/DeviceAuthCard.tsx and device-auth/*) has no workbench
 * primitive and stays in the webview panel, so `profile` is a partial migration
 * and the gate tracks it as such.
 *
 * Data comes from the engine's providerUsage endpoint — the same call the
 * webview path makes — so the two cannot report different numbers.
 */

import * as vscode from "vscode"
import type { ProviderUsage, ProviderUsageSnapshot, ProviderUsageWindow } from "@aks-copilot/sdk/v2/client"
import { formatWindow, windowLabel, windowProgress, type UsageLabels } from "@aks-copilot/gateway/provider-usage"

/** Status item ids, one per provider snapshot so rows update independently. */
const statusId = (providerID: string) => `aks-copilot.usage.${providerID}`

/** What the extension needs in order to read plan/usage state. */
export interface AksUsageSource {
	/** Directory to scope the lookup to (sessions may be per-project). */
	directory(): string | undefined
	/** Reads the current usage snapshot. */
	fetch(directory: string | undefined): Promise<ProviderUsage | undefined>
}

interface Row {
	title: string | { label: string; link: string; helpText?: string }
	description: string
	detail: string | undefined
	tooltip: string | undefined
}

/**
 * Renders one snapshot as a status row.
 *
 * Prefers the most constrained window: an exhausted or nearly-spent quota is the
 * actionable fact, so it outranks a healthy daily window.
 */
function rowFor(snapshot: ProviderUsageSnapshot, labels: UsageLabels): Row {
	const windows = snapshot.windows ?? []
	const title = snapshot.planLabel || snapshot.providerLabel || snapshot.providerID

	const constrained =
		windows.find((w) => w.state === "exhausted") ??
		windows.find((w) => w.state !== "unlimited" && w.state !== "not_in_plan" && w.state !== "unknown")

	if (!constrained) {
		// No limits at all: say so plainly rather than showing an empty row.
		if (windows.length === 0) {
			return {
				title,
				description: vscode.l10n.t("No usage limits reported."),
				detail: undefined,
				tooltip: snapshot.sourceLabel || undefined,
			}
		}
		return {
			title,
			description: vscode.l10n.t("Unlimited"),
			detail: undefined,
			tooltip: snapshot.sourceLabel || undefined,
		}
	}

	const window = constrained as ProviderUsageWindow
	const progress = windowProgress(window)
	const detail = progress === undefined ? undefined : vscode.l10n.t("{0}% used", Math.round(progress))

	// Surface plan problems as a clickable link to account management.
	const needsAttention = snapshot.planState !== "active" || snapshot.fetchState === "error"
	return {
		title: needsAttention && snapshot.managementUrl ? { label: title, link: snapshot.managementUrl } : title,
		description: windowLabel(window, labels),
		detail,
		tooltip: formatWindow(window, labels) || undefined,
	}
}

/**
 * Registers one chat status item per provider snapshot and keeps them in sync.
 *
 * Items are hidden (not disposed) when a snapshot disappears so that ids stay
 * stable across refreshes and the workbench does not flicker rows.
 */
export function registerAksCopilotUsageStatus(
	source: AksUsageSource,
	labels: UsageLabels,
	refreshMs = 5 * 60 * 1000,
): vscode.Disposable {
	const items = new Map<string, vscode.ChatStatusItem>()

	const itemFor = (id: string) => {
		let item = items.get(id)
		if (!item) {
			item = vscode.window.createChatStatusItem(id)
			items.set(id, item)
		}
		return item
	}

	const apply = (usage: ProviderUsage | undefined) => {
		const snapshots = usage?.items ?? []
		const seen = new Set<string>()

		for (const snapshot of snapshots) {
			const id = statusId(snapshot.providerID)
			seen.add(id)
			const row = rowFor(snapshot, labels)
			const item = itemFor(id)
			item.title = row.title
			item.description = row.description
			item.detail = row.detail
			item.tooltip = row.tooltip
			item.show()
		}

		for (const [id, item] of items) {
			if (seen.has(id)) continue
			item.hide()
		}
	}

	const refresh = async () => {
		const directory = source.directory()
		try {
			apply(await source.fetch(directory))
		} catch (err) {
			console.warn("[aks-copilot] provider usage status refresh failed:", err)
			apply(undefined)
		}
	}

	void refresh()
	const interval = setInterval(() => void refresh(), refreshMs)

	return new vscode.Disposable(() => {
		clearInterval(interval)
		for (const item of items.values()) {
			item.dispose()
		}
		items.clear()
	})
}
