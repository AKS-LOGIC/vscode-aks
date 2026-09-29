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
echo " AKS Updater: Compiling, Bundling & Propagating Changes"
echo "========================================================"

# 1 & 2: Compile & Bundle
if [[ "$*" == *"--package"* ]] || [[ "$*" == *"-p"* ]] || [[ "$*" == *"--full"* ]]; then
	echo "[1/4] Compiling client TypeScript (full)..."
	npm run compile-client
	echo "[2/4] Bundling client into out-vscode (full with NLS)..."
	"$NODE_BIN" --experimental-strip-types build/next/index.ts bundle --nls --out out-vscode
else
	echo "[1/4] Compiling client TypeScript (fast incremental)..."
	"$NODE_BIN" --experimental-strip-types build/next/index.ts build-fast
	echo "[2/4] Bundling client into out-vscode (fast esbuild)..."
	"$NODE_BIN" --experimental-strip-types build/next/index.ts bundle --out out-vscode
fi

# 3. Propagate to /opt/vscode-aks if installed
TARGET_DIR="/opt/vscode-aks"
if [ -d "$TARGET_DIR" ]; then
	echo "[3/4] Propagating bundle to $TARGET_DIR..."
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
else
	echo "[3/4] $TARGET_DIR not found, skipping direct file propagation."
fi

# 4. Update packaging source tree and optionally rebuild package
PKG_SRC="$ROOT/packaging/arch/src/VSCode-linux-x64/resources/app/out"
if [ -d "$PKG_SRC" ]; then
	echo "[4/4] Updating packaging source tree at packaging/arch/src/..."
	cp -r out-vscode/* "$PKG_SRC/"
else
	echo "[4/4] Packaging source tree not found, skipping."
fi

if [[ "$*" == *"--package"* ]] || [[ "$*" == *"-p"* ]]; then
	echo "[+] Rebuilding Arch Linux package (.pkg.tar.zst)..."
	cd "$ROOT/packaging/arch"
	rm -f vscode-aks-*-linux-x64.tar.gz
	tar -czf "vscode-aks-1.139.1-linux-x64.tar.gz" -C src VSCode-linux-x64
	makepkg -f
	sudo -n pacman -U --noconfirm vscode-aks-1.139.1-1-x86_64.pkg.tar.zst || sudo pacman -U --noconfirm vscode-aks-1.139.1-1-x86_64.pkg.tar.zst
	cd "$ROOT"
fi

echo ""
echo "========================================================"
echo " ✓ Done! Changes successfully bundled and propagated."
echo " Reload VS Code (Ctrl+Shift+P -> 'Developer: Reload Window')"
echo " or restart Code OSS to apply the changes."
echo "========================================================"
