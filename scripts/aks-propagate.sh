#!/usr/bin/env bash
#---------------------------------------------------------------------------------------------
# Propagate the aks-copilot built-in extension into a VS Code app directory and
# retire the GitHub Copilot extension it replaces.
#
# Usage: aks-propagate.sh <resources/app dir> [--build]
#---------------------------------------------------------------------------------------------

set -e

ROOT=$(cd "$(dirname "$(readlink -f "$0")")/.." && pwd)
APP="${1:?usage: aks-propagate.sh <resources/app dir> [--build]}"
BUILD="${2:-}"
SRC="$ROOT/extensions/aks-copilot"
NODE_BIN=$(command -v node || echo "/home/alpha/.local/share/mise/installs/node/latest/bin/node")

if [ ! -d "$APP" ]; then
	echo "[aks] skip: $APP not found"
	exit 0
fi

# Run a command, elevating only when the target is not writable.
run() {
	if [ -w "$APP/extensions" ]; then
		"$@"
	else
		sudo -n "$@" || sudo "$@"
	fi
}

if [ "$BUILD" = "--build" ]; then
	echo "[aks] building aks-copilot extension..."
	(cd "$SRC" && "$NODE_BIN" esbuild.js)
fi

DEST="$APP/extensions/aks-copilot"
run mkdir -p "$DEST"
for item in package.json dist bin assets; do
	[ -e "$SRC/$item" ] || continue
	if [ -d "$SRC/$item" ]; then
		run mkdir -p "$DEST/$item"
		if [ "$item" = "bin" ]; then
			# Executables under bin/ may be running; rename-over replaces the inode
			# atomically so an in-use binary does not fail with ETXTBSY.
			(cd "$SRC/bin" && find . -type f -print0) | while IFS= read -r -d '' rel; do
				run mkdir -p "$DEST/bin/$(dirname "$rel")" || true
				run bash -c 'cp -f "$1" "$2.new" && mv -f "$2.new" "$2"' _ "$SRC/bin/$rel" "$DEST/bin/$rel" || true
			done
		else
			run cp -a "$SRC/$item/." "$DEST/$item/" || true
		fi
	else
		run cp "$SRC/$item" "$DEST/$item" || true
	fi
done

# Retire the GitHub Copilot extension this fork replaces. Renaming the folder
# keeps it recoverable while removing its chat participant from the workbench.
if [ -d "$APP/extensions/copilot" ] && [ ! -e "$APP/extensions/copilot.disabled" ]; then
	run mv "$APP/extensions/copilot" "$APP/extensions/copilot.disabled"
fi

# Point the workbench's default chat agent at aks-copilot.
PRODUCT="$APP/product.json"
if [ -f "$PRODUCT" ]; then
	run "$NODE_BIN" -e '
		const fs = require("fs");
		const productPath = process.argv[1];
		const sourcePath = process.argv[2];
		const product = JSON.parse(fs.readFileSync(productPath, "utf8"));
		const source = JSON.parse(fs.readFileSync(sourcePath, "utf8"));
		if (source.defaultChatAgent) {
			product.defaultChatAgent = source.defaultChatAgent;
			fs.writeFileSync(productPath, JSON.stringify(product, null, "\t") + "\n");
		}
	' "$PRODUCT" "$ROOT/product.json"
fi

echo "[aks] aks-copilot propagated to $DEST"
