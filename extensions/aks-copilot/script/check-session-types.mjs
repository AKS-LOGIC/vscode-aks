#!/usr/bin/env node
// Typechecks the native-chat session module against the *workbench* declarations
// in src/vscode-dts, not node_modules/@types/vscode.
//
// Why: @types/vscode is a published snapshot (1.125.0) that predates the
// `chatSessionsProvider` proposal, so `tsc -p tsconfig.json` cannot see
// `vscode.chat.createChatSessionItemController` or `vscode.ChatSessionStatus`.
// Those "errors" are artifacts of the stale package, not defects. The build
// (esbuild) strips types without checking them, so nothing else validates
// proposed-API usage.
//
// This probe points tsc at the authoritative d.ts files the fork actually ships
// and asserts the native-chat modules compile against them.
//
// Run: npm run check:session-types

import { spawnSync } from "node:child_process"
import { existsSync, mkdtempSync, writeFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const here = dirname(fileURLToPath(import.meta.url))
const extRoot = resolve(here, "..")
const dts = resolve(extRoot, "../../src/vscode-dts")

if (!existsSync(dts)) {
	console.error(`check-session-types: workbench d.ts not found at ${dts}`)
	process.exit(1)
}

const MODULES = [
	{ rel: "src/chat/aks-copilot-sessions.ts", proposals: ["vscode.proposed.chatSessionsProvider.d.ts"] },
	{ rel: "src/chat/aks-copilot-usage-status.ts", proposals: ["vscode.proposed.chatStatusItem.d.ts"] },
]

const dir = mkdtempSync(join(tmpdir(), "aks-session-types-"))
const failures = []

try {
	for (const mod of MODULES) {
		const files = [
			join(dts, "vscode.d.ts"),
			...mod.proposals.map((p) => join(dts, p)),
			join(extRoot, mod.rel),
		]
		for (const f of files) {
			if (!existsSync(f)) {
				failures.push(`${mod.rel}: missing declaration ${f}`)
			}
		}
		if (failures.length) continue

		const tsconfig = join(dir, "tsconfig.json")
		writeFileSync(
			tsconfig,
			JSON.stringify(
				{
					compilerOptions: {
						module: "ESNext",
						moduleResolution: "bundler",
						target: "ES2022",
						lib: ["ES2023", "ES2024.Promise", "DOM", "DOM.Iterable"],
						strict: true,
						skipLibCheck: true,
						noEmit: true,
						typeRoots: [],
						types: ["node"],
					},
					files,
				},
				null,
				2,
			),
		)

		const res = spawnSync("npx", ["tsc", "-p", tsconfig], { encoding: "utf8" })
		const out = `${res.stdout ?? ""}${res.stderr ?? ""}`
			.split("\n")
			.filter((l) => l.includes(mod.rel))
			.map((l) => l.trim())
		if (out.length) {
			failures.push(...out)
		}
	}
} finally {
	rmSync(dir, { recursive: true, force: true })
}

if (failures.length) {
	for (const f of failures) console.error(`FAIL ${f}`)
	console.error(`check-session-types: ${failures.length} error(s)`)
	process.exit(1)
}
console.log(`check-session-types: ok (${MODULES.length} module(s) against src/vscode-dts)`)
