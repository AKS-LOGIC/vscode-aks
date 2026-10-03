#!/usr/bin/env bash
# Re-vendor the nodriver runtime into vendor/python.
#
# Sources are machine-local checkouts, not published artifacts, so both paths are
# inputs. See vendor/README.md for the why and the invariants.
#
#   AKS_NODRIVER_SRC  nodriver source tree (the package dir that contains core/)
#   AKS_NODRIVER_DEPS site-packages that already has websockets, mss, deprecated,
#                     wrapt and typing_extensions installed
#
# Usage:
#   AKS_NODRIVER_SRC=/path/to/nodriver/nodriver \
#   AKS_NODRIVER_DEPS=/path/to/site-packages \
#     vendor/refresh.sh
set -euo pipefail

ROOT=$(cd "$(dirname "$(readlink -f "$0")")" && pwd)
PY="$ROOT/python"
SRC="${AKS_NODRIVER_SRC:-$HOME/packages/browser-automation/nodriver/nodriver}"
DEPS="${AKS_NODRIVER_DEPS:-}"

if [ ! -d "$SRC" ]; then
	echo "error: nodriver source not found at $SRC (set AKS_NODRIVER_SRC)" >&2
	exit 1
fi
if [ -z "$DEPS" ] || [ ! -d "$DEPS" ]; then
	echo "error: dependency site-packages not found (set AKS_NODRIVER_DEPS)" >&2
	exit 1
fi

echo "[1/3] Copying nodriver from $SRC"
rm -rf "$PY"
mkdir -p "$PY"
rsync -a --exclude='__pycache__' --exclude='*.pyc' --exclude='*.egg-info' "$SRC/" "$PY/nodriver/"

for dep in websockets mss deprecated wrapt; do
	echo "      + $dep"
	rsync -a --exclude='__pycache__' --exclude='*.pyc' "$DEPS/$dep/" "$PY/$dep/"
done
cp "$DEPS/typing_extensions.py" "$PY/typing_extensions.py"

echo "[2/3] Repairing non-UTF-8 Python sources (upstream network.py ± byte)"
python3 - "$PY" <<'EOF'
import pathlib, sys
root = pathlib.Path(sys.argv[1])
fixed = []
for path in root.rglob("*.py"):
    raw = path.read_bytes()
    try:
        raw.decode("utf-8")
    except UnicodeDecodeError:
        path.write_bytes(raw.decode("latin-1").encode("utf-8"))
        fixed.append(str(path.relative_to(root)))
print("      repaired:", fixed or "nothing")
EOF

echo "[3/3] Import smoke test"
cd "$PY"
PYTHONPATH="$PY" python3 -c "import nodriver, websockets, mss, deprecated, wrapt; print('      OK nodriver', nodriver.__version__)"

echo "Done. Review 'git diff --stat vendor/python' and bump vendor/README.md if the version changed."
