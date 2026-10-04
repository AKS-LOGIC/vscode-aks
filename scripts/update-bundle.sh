#!/usr/bin/env bash
#---------------------------------------------------------------------------------------------
# Copyright (c) Microsoft Corporation. All rights reserved.
# Licensed under the MIT License. See License.txt in the project root for license information.
#---------------------------------------------------------------------------------------------
#
# AKS updater: build the workbench bundle and the aks-copilot extension, then
# copy the built artifacts into the running install.
#
# It does exactly two things: build, and copy the built artifacts to the target
# path. There is no tarball and no package rebuild here — use
# scripts/make_package.sh when you want an Arch .pkg.tar.zst.
#
# The script is idempotent: it only ever overwrites target files with freshly
# built ones, never accumulates state, and is safe to re-run (including when the
# target is absent, in which case the build still runs and the copy is skipped).

set -e

ROOT=$(dirname "$(dirname "$(readlink -f "$0")")")
cd "$ROOT"

NODE_BIN=$(command -v node || echo "/home/alpha/.local/share/mise/installs/node/latest/bin/node")

# Install to copy into. Override with INSTALL_DIR=/path when testing another tree.
INSTALL_DIR="${INSTALL_DIR:-/opt/vscode-aks}"
APP_DIR="$INSTALL_DIR/resources/app"
EXTENSION_DIR="$APP_DIR/extensions/aks-copilot"

# Run a command as root only when the DESTINATION needs it. The destination is
# passed first and shifted off, because inspecting "$1" would test the command
# (cp) rather than the directory being written. Prefers non-interactive sudo so
# an unattended run fails fast instead of hanging on a password prompt.
as_root() {
	local destination="$1"
	shift
	if [ -w "$destination" ]; then
		"$@"
	else
		sudo -n "$@" 2>/dev/null || sudo "$@"
	fi
}

# ---------------------------------------------------------------------------
# Close every running instance first. Two reasons:
#   - copying into a live install means the app can read a half-written out/;
#   - a running instance keeps the old bundle in memory, so the "update" would
#     not actually be what the user sees.
# Graceful SIGTERM first (lets VS Code hot-exit and back up unsaved work), then
# SIGKILL anything still holding on.
# ---------------------------------------------------------------------------
close_instances() {
	# Anchor to the start of the command line. A bare `-f <path>` pattern matches
	# any process whose command line merely CONTAINS the path — including the
	# shell running this script's caller — and would kill the wrong processes.
	# VS Code's main process and its children all start with the executable path.
	local pattern="^${INSTALL_DIR}/code-oss"
	if ! pgrep -f "$pattern" >/dev/null 2>&1; then
		return 0
	fi

	echo "Closing running Code OSS instances..."
	pkill -TERM -f "$pattern" 2>/dev/null || true

	local waited=0
	while pgrep -f "$pattern" >/dev/null 2>&1 && [ "$waited" -lt 30 ]; do
		sleep 0.5
		waited=$((waited + 1))
	done

	if pgrep -f "$pattern" >/dev/null 2>&1; then
		echo "  still running after ${waited} x 0.5s — forcing"
		pkill -KILL -f "$pattern" 2>/dev/null || true
		sleep 1
	fi

	if pgrep -f "$pattern" >/dev/null 2>&1; then
		echo "  WARNING: instances survived SIGKILL; the copy may race a live process"
	else
		echo "  all instances closed"
	fi
}

close_instances

echo "========================================================"
echo " AKS Updater: build and copy"
echo " target: $INSTALL_DIR"
echo "========================================================"

# 1. Compile TypeScript source files
echo "[1/4] Compiling client TypeScript..."
npm run compile-client

# 2. Bundle the workbench into out-vscode (esbuild + NLS)
echo "[2/4] Bundling workbench into out-vscode..."
"$NODE_BIN" --experimental-strip-types build/next/index.ts bundle --nls --out out-vscode

# 3. Build the aks-copilot extension bundle
echo "[3/4] Building extensions/aks-copilot..."
(cd extensions/aks-copilot && npm run compile)

# 4. Copy the built artifacts into the install
if [ ! -d "$APP_DIR" ]; then
	echo "[4/4] $APP_DIR not found — built only, nothing copied."
else
	echo "[4/4] Copying artifacts to $APP_DIR..."
	as_root "$APP_DIR/out" cp -rf out-vscode/. "$APP_DIR/out/"

	as_root "$APP_DIR/extensions" mkdir -p "$EXTENSION_DIR"
	as_root "$EXTENSION_DIR" cp -rf extensions/aks-copilot/dist/. "$EXTENSION_DIR/dist/"
	as_root "$EXTENSION_DIR" cp -f extensions/aks-copilot/package.json "$EXTENSION_DIR/package.json"

	# A second Copilot extension shadows aks-copilot: VS Code scans every
	# directory under extensions/ and only skips names starting with '.', so a
	# stale 'copilot.disabled' still loads. Safe to run repeatedly.
	as_root "$APP_DIR/extensions" find "$APP_DIR/extensions" -maxdepth 1 -type d \
		\( -name '*.disabled' -o -name 'copilot' \) -exec rm -rf {} + 2>/dev/null || true

	# Keep product.json's integrity checksums in step with the copied bundle.
	# VS Code compares every entry verbatim (isPure: actual === expected) and shows
	# "Your Code installation appears to be corrupt" on any mismatch. Constraints:
	#   - recompute ALL entries, not just the main bundle: the build regenerates
	#     css, extensionHostProcess.js, workbench.js and sessions.* as well;
	#   - strip base64 '=' padding, matching the values gulp writes into the
	#     packaging tree;
	#   - the JS goes in a quoted heredoc so the shell cannot mangle the /^$/ regex
	#     (in a double-quoted string, '\\$' degrades to a literal '$' and padding
	#     is then never stripped).
	PRODUCT_JSON="$APP_DIR/product.json"
	OUT_DIR="$APP_DIR/out"
	if [ -f "$PRODUCT_JSON" ] && [ -d "$OUT_DIR" ]; then
		CHECKSUM_JS=$(mktemp)
		cat > "$CHECKSUM_JS" <<'NODE'
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const [productPath, outDir] = process.argv.slice(2);
const product = JSON.parse(fs.readFileSync(productPath, 'utf8'));
const checksums = product.checksums;
if (!checksums) process.exit(0);
const hash = (file) =>
	crypto.createHash('sha256').update(fs.readFileSync(file)).digest('base64').replace(/=+$/, '');
let changed = 0;
let missing = 0;
for (const rel of Object.keys(checksums)) {
	const file = path.join(outDir, rel);
	if (!fs.existsSync(file)) {
		missing++;
		continue;
	}
	const actual = hash(file);
	if (actual !== checksums[rel]) {
		checksums[rel] = actual;
		changed++;
	}
}
if (changed) {
	fs.writeFileSync(productPath, JSON.stringify(product, null, '\t') + '\n');
}
console.log('  checksums: ' + changed + ' updated' + (missing ? ', ' + missing + ' absent (left as-is)' : ''));
NODE
		as_root "$APP_DIR" "$NODE_BIN" "$CHECKSUM_JS" "$PRODUCT_JSON" "$OUT_DIR"
		rm -f "$CHECKSUM_JS"
	fi
fi

echo ""
echo "========================================================"
echo " Done. Built and copied to $INSTALL_DIR"
echo " Restart Code OSS to apply (extension-host changes need a"
echo " full restart; a window reload is not enough)."
echo "========================================================"
