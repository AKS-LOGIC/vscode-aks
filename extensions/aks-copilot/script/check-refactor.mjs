#!/usr/bin/env node
/**
 * Health gate for the aks-copilot tree.
 *
 * Reports three independent signals for the whole extension source so a
 * modularization/refactor change can be validated in one command:
 *
 *   1. LOC budget   — files over MAX pure code lines (comments/blank excluded)
 *   2. parse errors — real TypeScript parse diagnostics (not type errors)
 *   3. unresolved   — relative imports that do not resolve to a real file
 *
 * Usage:
 *   node script/check-refactor.mjs
 *   node script/check-refactor.mjs --loc|--parse|--imports   (one signal)
 *   node script/check-refactor.mjs --json
 *
 * Exit code is non-zero when any signal fails, so CI can gate on it.
 */
import * as fs from "node:fs"
import * as path from "node:path"
import { createRequire } from "node:module"

const require = createRequire(import.meta.url)
const root = process.cwd()
const MAX_PURE_LOC = Number(process.env.AKS_MAX_PURE_LOC ?? 300)

// The reference TypeScript is the version this tree is built against.
const TS_CANDIDATES = [
	path.join(root, "node_modules", "typescript"),
	path.resolve(root, "..", "..", "reference-extensions", "kilocode", "packages", "kilo-vscode", "node_modules", "typescript"),
]
const tsPath = TS_CANDIDATES.find((p) => fs.existsSync(p))
const ts = tsPath ? require(tsPath) : null

const ROOTS = ["src", "webview-ui"]
const IGNORE = new Set(["node_modules", "dist", "out", "build", "coverage", ".git"])
const EXTS = [".ts", ".tsx", ".d.ts", ".js", ".mjs", ".cjs", ".json", ".css"]

/** Count non-blank code lines after stripping block and line comments. */
function pureLoc(source) {
	return source
		.replace(/\/\*[\s\S]*?\*\//g, "")
		.replace(/(^|[^:])\/\/[^\n]*/g, "$1")
		.split("\n")
		.filter((line) => line.trim().length > 0).length
}

function walk(dir, out = []) {
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		if (IGNORE.has(entry.name)) continue
		const full = path.join(dir, entry.name)
		if (entry.isDirectory()) walk(full, out)
		else if (/\.tsx?$/.test(entry.name)) out.push(full)
	}
	return out
}

const parseErrors = []
const unresolved = []
const resolutionCache = new Set()
const specs = []

const files = []
for (const dir of ROOTS) {
	const full = path.join(root, dir)
	if (fs.existsSync(full)) walk(full, files)
}

for (const file of files) {
	const source = fs.readFileSync(file, "utf8")

	if (ts) {
		const kind = file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
		const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, kind)
		for (const d of sf.parseDiagnostics ?? []) {
			const pos = sf.getLineAndCharacterOfPosition(d.start)
			parseErrors.push(`${path.relative(root, file)}:${pos.line + 1} ${ts.flattenDiagnosticMessageText(d.messageText, " ")}`)
		}
		// Collect module specifiers from the AST so string literals in samples
		// (e.g. story code blocks) are never mistaken for real imports.
		const visit = (node) => {
			const spec = ts.isImportDeclaration(node) || ts.isExportDeclaration(node) ? node.moduleSpecifier : undefined
			if (spec && ts.isStringLiteral(spec) && spec.text.startsWith(".")) specs.push({ file, spec: spec.text })
			ts.forEachChild(node, visit)
		}
		visit(sf)
	} else {
		const re = /(?:from|import)\s+["'](\.[^"']+)["']/g
		let match
		while ((match = re.exec(source))) specs.push({ file, spec: match[1] })
	}
}

const locViolations = files
	.map((file) => ({ file: path.relative(root, file), lines: pureLoc(fs.readFileSync(file, "utf8")) }))
	.filter((e) => e.lines > MAX_PURE_LOC)
	.sort((a, b) => b.lines - a.lines)

for (const { file, spec: raw } of specs) {
	const spec = raw.replace(/\.(js|mjs|cjs)$/, "")
	const base = path.resolve(path.dirname(file), spec)
	const key = base
	if (resolutionCache.has(key)) continue
	resolutionCache.add(key)
	const ok =
		EXTS.some((ext) => fs.existsSync(base + ext)) ||
		fs.existsSync(base) ||
		fs.existsSync(path.join(base, "index.ts")) ||
		fs.existsSync(path.join(base, "index.tsx"))
	if (!ok) unresolved.push(`${path.relative(root, file)} -> ${raw}`)
}

const only = process.argv.slice(2)
const want = (flag) => only.length === 0 || only.includes(flag)

if (process.argv.includes("--json")) {
	console.log(JSON.stringify({ maxPureLoc: MAX_PURE_LOC, locViolations, parseErrors, unresolved }, null, 2))
} else {
	if (want("--loc")) console.log(`LOC over ${MAX_PURE_LOC}: ${locViolations.length}`)
	if (want("--loc")) for (const v of locViolations.slice(0, 30)) console.log(`  ${String(v.lines).padStart(6)}  ${v.file}`)
	if (want("--parse")) console.log(`parse errors: ${parseErrors.length}`)
	if (want("--parse")) for (const e of parseErrors.slice(0, 30)) console.log(`  ${e}`)
	if (want("--imports")) console.log(`unresolved relative imports: ${unresolved.length}`)
	if (want("--imports")) for (const u of unresolved.slice(0, 30)) console.log(`  ${u}`)
}

const failed = locViolations.length > 0 || parseErrors.length > 0
process.exit(failed ? 1 : 0)
