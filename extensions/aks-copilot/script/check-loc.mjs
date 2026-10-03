#!/usr/bin/env node
/**
 * Enforces the aks-copilot modularity budget: no source file may exceed
 * MAX_PURE_LOC lines of pure code (comments and blank lines excluded).
 *
 *   node script/check-loc.mjs            # report violations, exit 1 if any
 *   node script/check-loc.mjs --json     # machine-readable
 *   node script/check-loc.mjs --list     # every file over budget, sorted
 *
 * A file passes if it declares its intent with a header, so comments never
 * count against the budget.
 */
import * as fs from "node:fs"
import * as path from "node:path"

const MAX_PURE_LOC = Number(process.env.AKS_MAX_PURE_LOC ?? 300)
const ROOTS = ["src", "webview-ui"]
const EXTS = new Set([".ts", ".tsx"])
const IGNORE_DIRS = new Set(["node_modules", ".git", "dist", "out", "coverage"])

/** Count code lines after stripping block and line comments. */
export function pureLoc(source) {
	const withoutBlock = source.replace(/\/\*[\s\S]*?\*\//g, "")
	const withoutLine = withoutBlock.replace(/(^|[^:])\/\/[^\n]*/g, "$1")
	return withoutLine.split("\n").filter((line) => line.trim().length > 0).length
}

function walk(dir, out = []) {
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		if (IGNORE_DIRS.has(entry.name)) continue
		const full = path.join(dir, entry.name)
		if (entry.isDirectory()) walk(full, out)
		else if (EXTS.has(path.extname(entry.name))) out.push(full)
	}
	return out
}

const root = process.cwd()
const files = []
for (const dir of ROOTS) {
	const full = path.join(root, dir)
	if (fs.existsSync(full)) walk(full, files)
}

const violations = files
	.map((file) => ({ file: path.relative(root, file), lines: pureLoc(fs.readFileSync(file, "utf8")) }))
	.filter((entry) => entry.lines > MAX_PURE_LOC)
	.sort((a, b) => b.lines - a.lines)

if (process.argv.includes("--json")) {
	console.log(JSON.stringify({ max: MAX_PURE_LOC, violations }, null, 2))
} else if (process.argv.includes("--list")) {
	for (const v of violations) console.log(`${String(v.lines).padStart(6)}  ${v.file}`)
} else {
	console.log(`${files.length} files checked, ${violations.length} exceed ${MAX_PURE_LOC} pure code lines`)
	for (const v of violations.slice(0, 20)) console.log(`  ${String(v.lines).padStart(6)}  ${v.file}`)
	if (violations.length > 20) console.log(`  ... and ${violations.length - 20} more (--list)`)
}

process.exit(violations.length === 0 ? 0 : 1)
