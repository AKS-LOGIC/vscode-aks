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
	as_root "$APP_DIR/out" cp -r out-vscode/. "$APP_DIR/out/"

	as_root "$APP_DIR/extensions" mkdir -p "$EXTENSION_DIR"
	as_root "$EXTENSION_DIR" cp -r extensions/aks-copilot/dist/. "$EXTENSION_DIR/dist/"
	as_root "$EXTENSION_DIR" cp extensions/aks-copilot/package.json "$EXTENSION_DIR/package.json"

	# A second Copilot extension shadows aks-copilot: VS Code scans every
	# directory under extensions/ and only skips names starting with '.', so a
	# stale 'copilot.disabled' still loads. Safe to run repeatedly.
	as_root "$APP_DIR/extensions" find "$APP_DIR/extensions" -maxdepth 1 -type d \
		\( -name '*.disabled' -o -name 'copilot' \) -exec rm -rf {} + 2>/dev/null || true

	# Keep product.json's integrity checksum in step with the copied bundle.
	PRODUCT_JSON="$APP_DIR/product.json"
	BUNDLE_JS="$APP_DIR/out/vs/workbench/workbench.desktop.main.js"
	if [ -f "$PRODUCT_JSON" ] && [ -f "$BUNDLE_JS" ]; then
		CHECKSUM=$("$NODE_BIN" -e "
			const crypto = require('crypto');
			const fs = require('fs');
			const content = fs.readFileSync('$BUNDLE_JS');
			console.log(crypto.createHash('sha256').update(content).digest('base64').replace(/=+$/, ''));
		")
		as_root "$APP_DIR" "$NODE_BIN" -e "
			const fs = require('fs');
			const p = JSON.parse(fs.readFileSync('$PRODUCT_JSON', 'utf8'));
			if (p.checksums && p.checksums['vs/workbench/workbench.desktop.main.js'] !== '$CHECKSUM') {
				p.checksums['vs/workbench/workbench.desktop.main.js'] = '$CHECKSUM';
				fs.writeFileSync('$PRODUCT_JSON', JSON.stringify(p, null, '\t') + '\n');
			}
		"
	fi
fi

echo ""
echo "========================================================"
echo " Done. Built and copied to $INSTALL_DIR"
echo " Restart Code OSS to apply (extension-host changes need a"
echo " full restart; a window reload is not enough)."
echo "========================================================"
