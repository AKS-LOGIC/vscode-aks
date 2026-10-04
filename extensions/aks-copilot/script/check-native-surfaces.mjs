#!/usr/bin/env node
// Migration gate for the remaining webview *panel* surfaces.
//
// check-native-chat.mjs covers the chat shell (participant, modes, models,
// approvals, edits) and asserts contributes.views is gone. This script tracks
// the surfaces that are still webview panels and classifies each as either
//
//   migratable - the workbench exposes a primitive that can replace it
//   panel-only - no workbench primitive exists; it must stay a webview
//
// Run:  npm run check:surfaces            (report, exits 0)
//       npm run check:surfaces -- --strict  (fail while migratable surfaces remain)

import { readFileSync, readdirSync, statSync } from "node:fs"
import { join, dirname, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const strict = process.argv.includes("--strict")
const failures = []
const notes = []

function assert(condition, message) {
	if (!condition) failures.push(message)
}

function walk(dir) {
	const out = []
	if (!exists(dir)) return out
	for (const entry of readdirSync(dir)) {
		if (entry === "node_modules" || entry.startsWith(".")) continue
		const full = join(dir, entry)
		if (statSync(full).isDirectory()) out.push(...walk(full))
		else if (full.endsWith(".ts") || full.endsWith(".tsx")) out.push(full)
	}
	return out
}

function exists(p) {
	try {
		statSync(p)
		return true
	} catch {
		return false
	}
}

const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"))
const contributes = manifest.contributes ?? {}
const proposals = new Set(manifest.enabledApiProposals ?? [])
const webviewUi = join(root, "webview-ui/src")
const extensionSrc = walk(join(root, "src"))
const extensionText = extensionSrc.map((f) => readFileSync(f, "utf8")).join("\n")

/**
 * Surfaces still rendered by a webview panel.
 *
 * `primitive` names the workbench API that can absorb the surface. When it is
 * null there is no equivalent and the surface is intentionally a panel.
 */
const SURFACES = [
	{
		id: "profile",
		label: "Profile / quota panel",
		dir: join(webviewUi, "components/profile"),
		panelView: "profile",
		primitive: "chatStatusItem",
		proposal: "chatStatusItem",
		// Partial migration: quota/usage reporting moved native; device auth
		// (DeviceAuthCard.tsx, device-auth/*) has no workbench primitive and
		// stays in the webview panel.
		nativeModule: "src/chat/aks-copilot-usage-status.ts",
		nativeRegistration: "registerAksCopilotUsageStatus",
		partial: true,
	},
	{
		id: "migration",
		label: "Legacy session import",
		dir: join(webviewUi, "components/migration"),
		panelView: null,
		// Corrected: this surface imports legacy sessions (src/legacy-migration,
		// roo-import). It is NOT customizations — chatSessionCustomizationProvider
		// covers skills/MCP/plugin sources, a different concept. The native target
		// is the workbench window API (withProgress + quick pick/notifications),
		// which has no proposal requirement.
		primitive: "window.withProgress / quick pick",
		proposal: null,
		// Native path exists: the same detect -> select -> runSessionBatch flow
		// driven by window APIs instead of the wizard webview.
		nativeModule: "src/chat/aks-copilot-legacy-migration.ts",
		nativeRegistration: "registerAksCopilotLegacyMigration",
	},
	{
		id: "history",
		label: "History / session list",
		dir: join(webviewUi, "components/history"),
		panelView: null,
		primitive: "registerChatSessionItemProvider",
		proposal: "chatSessionsProvider",
		nativeModule: "src/chat/aks-copilot-sessions.ts",
		nativeRegistration: "registerAksCopilotSessions",
	},
	{
		id: "settings",
		label: "Settings panel",
		dir: join(webviewUi, "components/settings"),
		panelView: "settings",
		primitive: "configuration",
		proposal: null,
		// PARTIAL. The provider and model half is native: providers.enabled,
		// models.enabled, models.default and the model.* selection settings are
		// declared in contributes.configuration and driven by quick picks, so they
		// appear in the Settings UI.
		//
		// The rest edits the ENGINE config (permission rules, default_agent,
		// instructions, skills, mcp, command, subagent_*, snapshot, retention,
		// remote_control, share, username) - 20 keys. There is no
		// contributes.configuration equivalent for arbitrary engine state, so this
		// remains a documented webview exception, like diff/document/agent-manager.
		partial: true,
	},
	{
		id: "marketplace",
		label: "Marketplace panel",
		dir: join(webviewUi, "components/marketplace"),
		panelView: null,
		// PARTIAL. The read-only management half is native: the engine's agents,
		// skills and instructions are enumerated through
		// chatSessionCustomizationProvider and appear in the workbench's own
		// aiCustomization editor, with native creation locations. Install/remove
		// and the remote catalog have no workbench primitive and stay in the
		// webview panel, like diff/document/agent-manager.
		primitive: "chatSessionCustomizationProvider",
		proposal: "chatSessionCustomizationProvider",
		nativeModule: "src/chat/aks-copilot-customizations.ts",
		nativeRegistration: "aks_copilot_register_customization_provider",
		partial: true,
	},
	// The in-editor diff for suggested edits is native. The separate "Changes"
	// panel (DiffViewerProvider, frontend webview-ui/diff-viewer) is still a
	// webview; VS Code's SCM / vscode.diff are its native target. Documents open
	// in the built-in editor; the Agent Manager panel still has no primitive.
	{
		id: "diff-virtual",
		label: "Inline diff (approval dock)",
		dir: null,
		panelView: null,
		primitive: "vscode.diff",
		proposal: null,
		nativeModule: "src/chat/aks-copilot-native-diff.ts",
		nativeRegistration: "createNativeDiff",
	},
	{
		id: "diff-viewer",
		label: "Changes diff panel",
		dir: join(root, "webview-ui", "diff-viewer"),
		panelView: null,
		primitive: "vscode.diff / SCM",
		proposal: null,
	},
	{
		id: "document-viewer",
		label: "Document viewer panel",
		dir: null,
		panelView: null,
		primitive: "vscode.open",
		proposal: null,
		nativeModule: "src/DocumentViewerProvider.ts",
		nativeRegistration: "new DocumentViewerProvider",
	},
	{
		id: "agent-manager",
		label: "Agent manager panel",
		dir: null,
		panelView: null,
		primitive: null,
		proposal: null,
	},
]

const PANEL_VIEW_KEYS = ["settings", "profile", "indexing"]

function countFiles(dir) {
	if (!dir || !exists(dir)) return 0
	return walk(dir).length
}

const rows = []

for (const surface of SURFACES) {
	const files = countFiles(surface.dir)
	if (surface.primitive === null) {
		rows.push({ ...surface, files, state: "panel-only" })
		continue
	}

	// A surface counts as migrated when its webview component directory is gone
	// AND, for panel-backed surfaces, the panel view is no longer reachable.
	let migrated = files === 0
	if (!migrated && surface.panelView && PANEL_VIEW_KEYS.includes(surface.panelView)) {
		// Still routed through the settings panel -> not migrated.
		migrated = false
	}

	if (surface.proposal) {
		assert(
			proposals.has(surface.proposal),
			`surface '${surface.id}' targets ${surface.primitive} but enabledApiProposals is missing '${surface.proposal}'`,
		)
	}

	// A surface backed by a native module counts as native even while its legacy
	// webview components linger, provided the module exists and is actually wired
	// into the extension. Without the wiring check the native path would be dead
	// code while the gate reported success.
	if (!migrated && surface.nativeModule) {
		const modulePath = join(root, surface.nativeModule)
		// The registration call must appear in a file OTHER than the module itself,
		// otherwise the module merely existing proves nothing: an unwired module
		// would still be reported as native.
		const call = `${surface.nativeRegistration}(`
		const wired =
			exists(modulePath) &&
			extensionSrc.some((f) => f !== modulePath && readFileSync(f, "utf8").includes(call))
		if (wired) {
			migrated = true
			notes.push(
				surface.partial === true
					? `${surface.id}: partial (native via ${surface.nativeModule} (${surface.nativeRegistration}); ${files} webview files retained)`
					: `${surface.id}: native via ${surface.nativeModule} (${surface.nativeRegistration})`,
			)
			// A partial surface falls through to the partial branch below.
		} else {
			// Distinguish "module absent" from "module present but never wired",
			// since they need different fixes.
			failures.push(
				exists(modulePath)
					? `${surface.id}: nativeModule '${surface.nativeModule}' exists but '${call}' is not called from any other module — the surface still depends on the webview`
					: `${surface.id}: declares nativeModule '${surface.nativeModule}' but the file is missing`,
			)
		}
	}

	if (!migrated && surface.partial === true) {
		// Partial migration: the native path covers part of the surface, while the
		// remaining webview files are deliberate residue because no workbench
		// primitive exists for them.
		migrated = true
		const via = surface.nativeModule ? `native via ${surface.nativeModule}; ` : ""
		notes.push(`${surface.id}: partial (${via}${files} webview files retained)`)
	}

	rows.push({ ...surface, files, state: migrated ? "native" : "webview" })
}

// Regression guard: the native chat surface must stay native.
assert(
	!(contributes.views && Object.keys(contributes.views).length > 0),
	"contributes.views must stay removed (chat shell is native)",
)
assert(
	!(contributes.viewsContainers && Object.keys(contributes.viewsContainers).length > 0),
	"contributes.viewsContainers must stay removed (chat shell is native)",
)

for (const token of ["registerWebviewViewProvider", "SidebarProvider.focus"]) {
	assert(!extensionText.includes(token), `forbidden webview-chat token '${token}' reappeared`)
}

const width = Math.max(...rows.map((r) => r.label.length))
console.log("webview panel surfaces\n")
for (const row of rows) {
	const target = row.primitive ? `-> ${row.primitive}` : "-> (no primitive)"
	console.log(
		`  ${row.state.padEnd(10)} ${row.label.padEnd(width)}  ${String(row.files).padStart(4)} files  ${target}`,
	)
}

for (const n of notes) console.log(`  note: ${n}`)

const remaining = rows.filter((r) => r.state === "webview")
console.log(
	`\n  ${rows.length - remaining.length - rows.filter((r) => r.state === "panel-only").length} native, ` +
		`${rows.filter((r) => r.state === "panel-only").length} panel-only, ${remaining.length} still webview`,
)
if (remaining.length) {
	console.log(`  still webview: ${remaining.map((r) => r.id).join(", ")}`)
}

// Regression guard: no second Copilot extension may be shipped.
//
// VS Code scans every directory under extensions/ and only skips names starting
// with '.', so a stale `copilot.disabled` is still loaded as a built-in
// extension and shadows aks-copilot entirely. That happened once and made every
// native-migration change invisible at runtime.
{
	const repoRoot = resolve(root, "../..")
	const extDir = join(repoRoot, "packaging/arch/src/VSCode-linux-x64/resources/app/extensions")
	if (exists(extDir)) {
		const dirs = readdirSync(extDir).filter((d) => statSync(join(extDir, d)).isDirectory())
		for (const d of dirs) {
			if (d === "aks-copilot") continue
			if (!/copilot/i.test(d)) continue
			assert(false, `packaging tree ships a second copilot extension '${d}' - it will shadow aks-copilot`)
		}
		// No extension manifest anywhere in the tree may declare the old id.
		for (const d of dirs) {
			const manifest = join(extDir, d, "package.json")
			if (!exists(manifest)) continue
			try {
				const parsed = JSON.parse(readFileSync(manifest, "utf8"))
				const id = `${parsed.publisher ?? ""}.${parsed.name ?? ""}`
				if (id === "GitHub.copilot-chat" || parsed.name === "copilot-chat") {
					assert(false, `'${d}' declares the legacy extension id ${id}`)
				}
			} catch {
				/* an unparseable manifest is caught elsewhere */
			}
		}
	}
}

if (failures.length) {
	for (const failure of failures) console.error(`FAIL ${failure}`)
	console.error(`check-surfaces: ${failures.length} regression(s)`)
	process.exit(1)
}

if (strict && remaining.length) {
	console.error(`check-surfaces: ${remaining.length} migratable surface(s) still webview (--strict)`)
	process.exit(1)
}

console.log(`\ncheck-surfaces: ok${strict ? " (strict)" : ""}`)
