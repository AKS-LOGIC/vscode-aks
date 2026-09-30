#!/usr/bin/env bash
#---------------------------------------------------------------------------------------------
# Copyright (c) Microsoft Corporation. All rights reserved.
# Licensed under the MIT License. See License.txt in the project root for license information.
#---------------------------------------------------------------------------------------------

set -e

ROOT=$(dirname "$(dirname "$(readlink -f "$0")")")
cd "$ROOT"

NODE_BIN=$(command -v node || echo "/home/alpha/.local/share/mise/installs/node/latest/bin/node")

echo "========================================================"
echo " AKS Hot Reload: Fast Incremental Bundle & Direct Copy"
echo "========================================================"

# 1. Fast incremental TypeScript compilation
echo "[1/3] Compiling TypeScript (fast incremental)..."
"$NODE_BIN" --experimental-strip-types build/next/index.ts build-fast

# 2. Fast client bundle (esbuild)
echo "[2/3] Bundling client into out-vscode (fast esbuild)..."
"$NODE_BIN" --experimental-strip-types build/next/index.ts bundle --out out-vscode

# 3. Propagate directly to /opt/vscode-aks
TARGET_DIR="/opt/vscode-aks"
if [ -d "$TARGET_DIR" ]; then
	echo "[3/3] Propagating bundle directly to $TARGET_DIR..."
	if [ -w "$TARGET_DIR/resources/app/out" ]; then
		cp -r out-vscode/* "$TARGET_DIR/resources/app/out/"
	else
		sudo -n cp -r out-vscode/* "$TARGET_DIR/resources/app/out/" || sudo cp -r out-vscode/* "$TARGET_DIR/resources/app/out/"
	fi

	# Update product.json checksum for workbench.desktop.main.js
	PRODUCT_JSON="$TARGET_DIR/resources/app/product.json"
	BUNDLE_JS="$TARGET_DIR/resources/app/out/vs/workbench/workbench.desktop.main.js"
	if [ -f "$PRODUCT_JSON" ] && [ -f "$BUNDLE_JS" ]; then
		CHECKSUM=$("$NODE_BIN" -e "
			const crypto = require('crypto');
			const fs = require('fs');
			const content = fs.readFileSync('$BUNDLE_JS');
			console.log(crypto.createHash('sha256').update(content).digest('base64').replace(/=+$/, ''));
		")
		sudo -n "$NODE_BIN" -e "
			const fs = require('fs');
			const p = JSON.parse(fs.readFileSync('$PRODUCT_JSON', 'utf8'));
			if (p.checksums) {
				p.checksums['vs/workbench/workbench.desktop.main.js'] = '$CHECKSUM';
				fs.writeFileSync('$PRODUCT_JSON', JSON.stringify(p, null, '\t') + '\n');
			}
		" 2>/dev/null || true
	fi
	# Propagate AKS Agent (copilot + tokenguard)
	COPILOT_TARGET="$TARGET_DIR/resources/app/extensions/copilot"
	if [ -d "$COPILOT_TARGET" ]; then
		echo "[3/3] Compiling AKS Agent..."
		npm --prefix extensions/copilot run compile
		echo "[3/3] Propagating AKS Agent to $COPILOT_TARGET..."
		if [ -w "$COPILOT_TARGET" ]; then
			cp -r extensions/copilot/dist/* "$COPILOT_TARGET/dist/"
			cp -r extensions/copilot/tokenguard "$COPILOT_TARGET/"
			cp -r extensions/copilot/assets/* "$COPILOT_TARGET/assets/"
			mkdir -p "$COPILOT_TARGET/out"
			cp -r extensions/copilot/out/* "$COPILOT_TARGET/out/"
			cp extensions/copilot/package.json "$COPILOT_TARGET/"
		else
			sudo -n cp -r extensions/copilot/dist/* "$COPILOT_TARGET/dist/" || sudo cp -r extensions/copilot/dist/* "$COPILOT_TARGET/dist/"
			sudo -n cp -r extensions/copilot/tokenguard "$COPILOT_TARGET/" || sudo cp -r extensions/copilot/tokenguard "$COPILOT_TARGET/"
			sudo -n cp -r extensions/copilot/assets/* "$COPILOT_TARGET/assets/" || sudo cp -r extensions/copilot/assets/* "$COPILOT_TARGET/assets/"
			sudo -n mkdir -p "$COPILOT_TARGET/out" || sudo mkdir -p "$COPILOT_TARGET/out"
			sudo -n cp -r extensions/copilot/out/* "$COPILOT_TARGET/out/" || sudo cp -r extensions/copilot/out/* "$COPILOT_TARGET/out/"
			sudo -n cp extensions/copilot/package.json "$COPILOT_TARGET/" || sudo cp extensions/copilot/package.json "$COPILOT_TARGET/"
			sudo -n mkdir -p "$COPILOT_TARGET/node_modules/@github/copilot" 2>/dev/null || true
			sudo -n touch "$COPILOT_TARGET/node_modules/@github/copilot/shims.txt" 2>/dev/null || true
		fi
	fi
else
	echo "[3/3] $TARGET_DIR not found, skipping direct file propagation."
fi

# Sync to packaging source tree for when make_package is eventually run
PKG_SRC="$ROOT/packaging/arch/src/VSCode-linux-x64/resources/app/out"
if [ -d "$PKG_SRC" ]; then
	cp -r out-vscode/* "$PKG_SRC/"
fi
PKG_COPILOT="$ROOT/packaging/arch/src/VSCode-linux-x64/resources/app/extensions/copilot"
if [ -d "$PKG_COPILOT" ]; then
	cp -r extensions/copilot/dist/* "$PKG_COPILOT/dist/"
	cp -r extensions/copilot/tokenguard "$PKG_COPILOT/"
	cp -r extensions/copilot/assets/* "$PKG_COPILOT/assets/"
	mkdir -p "$PKG_COPILOT/out"
	cp -r extensions/copilot/out/* "$PKG_COPILOT/out/"
	cp extensions/copilot/package.json "$PKG_COPILOT/"
fi

echo ""
echo "========================================================"
echo " ✓ Done! Changes hot-reloaded into $TARGET_DIR."
echo " Reload VS Code (Ctrl+Shift+P -> 'Developer: Reload Window')"
echo " to immediately apply the changes."
echo "========================================================"
