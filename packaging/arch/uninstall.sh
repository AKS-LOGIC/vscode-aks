#!/usr/bin/env bash
# Uninstall the vscode-aks package (Arch / pacman native).
set -euo pipefail
if ! pacman -Qi vscode-aks >/dev/null 2>&1; then
  echo "vscode-aks is not installed."; exit 0
fi
sudo pacman -R --noconfirm vscode-aks
echo "vscode-aks removed."
