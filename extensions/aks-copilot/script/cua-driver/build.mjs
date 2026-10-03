#!/usr/bin/env node
/**
 * Build the CUA driver from the vendored source and stage it into bin/.
 *
 * CUA is the preferred browser backend, and the extension ships the driver as a
 * native binary rather than downloading one at runtime. This script is run at
 * packaging time (and by hand during development):
 *
 *   node script/cua-driver/build.mjs            # release build (default)
 *   node script/cua-driver/build.mjs --debug    # faster, unoptimised build
 *
 * Source resolution: AKS_CUA_SOURCE, else
 * <repo>/reference-extensions/cua/libs/cua-driver/rust.
 *
 * Output: <extension>/bin/cua-driver (cua-driver.exe on Windows).
 */
import { execFileSync } from "node:child_process"
import { chmodSync, copyFileSync, existsSync, mkdirSync } from "node:fs"
import * as path from "node:path"
import { fileURLToPath } from "node:url"

const here = path.dirname(fileURLToPath(import.meta.url))
const extensionRoot = path.resolve(here, "..", "..")
const debug = process.argv.includes("--debug")
const profile = debug ? "debug" : "release"

const sourceRoot =
  process.env.AKS_CUA_SOURCE ?? path.resolve(extensionRoot, "..", "..", "reference-extensions", "cua", "libs", "cua-driver", "rust")

if (!existsSync(path.join(sourceRoot, "Cargo.toml"))) {
  console.error(`[cua-driver] Rust workspace not found at ${sourceRoot}`)
  console.error("[cua-driver] Clone https://github.com/trycua/cua into reference-extensions/cua, or set AKS_CUA_SOURCE.")
  process.exit(1)
}

const cargo = process.env.CARGO ?? "cargo"
console.log(`[cua-driver] building cua-driver (${profile}) from ${sourceRoot}`)
try {
  execFileSync(cargo, ["build", "-p", "cua-driver", "--locked", ...(debug ? [] : ["--release"])], {
    cwd: sourceRoot,
    stdio: "inherit",
  })
} catch (error) {
  console.error("[cua-driver] cargo build failed")
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(1)
}

const binaryName = process.platform === "win32" ? "cua-driver.exe" : "cua-driver"
const built = path.join(sourceRoot, "target", profile, binaryName)
if (!existsSync(built)) {
  console.error(`[cua-driver] expected built binary at ${built}`)
  process.exit(1)
}

const binDir = path.join(extensionRoot, "bin")
mkdirSync(binDir, { recursive: true })
const target = path.join(binDir, binaryName)
copyFileSync(built, target)
if (process.platform !== "win32") chmodSync(target, 0o755)

const version = execFileSync(target, ["--version"], { encoding: "utf8" }).trim()
console.log(`[cua-driver] staged ${version} -> ${target}`)
