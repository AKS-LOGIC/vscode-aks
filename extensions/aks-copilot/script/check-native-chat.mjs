#!/usr/bin/env node
// Static gate for the native-chat migration: asserts the webview chat surface
// is gone, the aks-copilot participant is the default, and the native wiring
// (modes, models, approvals, edits) exists. Run: npm run check:native

import { readFileSync, readdirSync, statSync } from "node:fs"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const failures = []

function assert(condition, message) {
	if (!condition) failures.push(message)
}

function walk(dir) {
	const out = []
	for (const entry of readdirSync(dir)) {
		if (entry === "node_modules" || entry.startsWith(".")) continue
		const full = join(dir, entry)
		if (statSync(full).isDirectory()) out.push(...walk(full))
		else if (full.endsWith(".ts")) out.push(full)
	}
	return out
}

const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"))
const contributes = manifest.contributes ?? {}

const participants = contributes.chatParticipants ?? []
const aks = participants.find((p) => p.id === "aks-copilot")
assert(!!aks, "contributes.chatParticipants must declare id 'aks-copilot'")
assert(aks?.isDefault === true, "the aks-copilot participant must be the default agent")

assert(!("views" in contributes), "contributes.views must be removed (webview sidebar chat)")
assert(!("viewsContainers" in contributes), "contributes.viewsContainers must be removed")

const vendors = contributes.languageModelChatProviders ?? []
assert(
	vendors.some((v) => v.vendor === "aks-copilot"),
	"contributes.languageModelChatProviders must declare the aks-copilot vendor",
)

const sources = walk(join(root, "src"))
const contents = sources.map((file) => [file, readFileSync(file, "utf8")])

const banned = ["registerWebviewViewProvider", "SidebarProvider.focus", "openKiloInNewTab", "aks-copilot.new.TabPanel"]
for (const [file, text] of contents) {
	for (const token of banned) {
		if (text.includes(token)) failures.push(`${file}: forbidden webview-chat token '${token}'`)
	}
}

const nativeCalls = contents.reduce((count, [, text]) => {
	const matches = text.match(/workbench\.action\.(openChat|chat\.open)/g)
	return count + (matches ? matches.length : 0)
}, 0)
assert(nativeCalls > 0, "expected chat commands to route to workbench.action.openChat / workbench.action.chat.open")

const required = [
	"chat/aks-copilot-engine-modes.ts",
	"chat/aks-copilot-mode-provider.ts",
	"chat/aks-copilot-model-provider.ts",
	"chat/aks-copilot-model-catalog.ts",
	"chat/aks-copilot-approvals.ts",
	"chat/aks-copilot-edits.ts",
	"aks-copilot-chat-participant.ts",
]
for (const rel of required) {
	assert(sources.some((file) => file.endsWith(rel)), `missing native-chat module: ${rel}`)
}

if (failures.length) {
	for (const failure of failures) console.error(`FAIL ${failure}`)
	console.error(`check-native-chat: ${failures.length} violation(s)`)
	process.exit(1)
}
console.log("check-native-chat: ok")
