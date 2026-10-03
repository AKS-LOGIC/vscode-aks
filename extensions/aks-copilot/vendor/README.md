# Vendored nodriver runtime

This directory contains the Python runtime for the **nodriver** browser backend.
It is checked into the extension tree on purpose: like the prebuilt
`dist/browser-mcp.js` Patchright bundle, it must work with no network access and
no install step, so an end user never runs `pip` or `uv` to get browser tools.

```
vendor/
├── python/
│   ├── nodriver/            # nodriver 0.50.3 (AGPL-3.0), byte-repaired — see below
│   ├── websockets/          # runtime dependency (BSD-3-Clause)
│   ├── mss/                 # runtime dependency (MIT)
│   ├── deprecated/          # runtime dependency (Apache-2.0)
│   ├── wrapt/               # dependency of `deprecated` (BSD-2-Clause)
│   ├── typing_extensions.py # dependency of `websockets` on older Pythons (PSF-2.0)
│   └── nodriver_backend/    # the AKS-copilot integration (Apache-2.0, this repo)
├── licenses/                # license texts for every vendored package
└── refresh.sh               # reproducible re-vendoring script
```

`vendor/python` is prepended to `sys.path` by the MCP entry points, so
`import nodriver` and `import nodriver_backend` resolve with the system Python
and nothing else installed.

## Entry points

Both are stdio MCP servers (newline-delimited JSON-RPC 2.0) launched with the
user's system Python:

| File | Server name | Purpose |
|---|---|---|
| `nodriver_backend/mcp_search.py` | `kilo-search` | `websearch` — the tab-protocol search backend |
| `nodriver_backend/mcp_automation.py` | `kilo-nodriver` | `browser_*` look-think-act tools |

The TypeScript side (`src/services/browser-automation/nodriver.ts`) resolves the
interpreter and the entry-point paths and passes `AKS_NODRIVER_*` plus
`KILO_SEARCH_*` in the environment.

## The byte repair

Upstream nodriver 0.50.3 ships `nodriver/cdp/network.py` with a lone `0xB1`
where the UTF-8 `±` belongs (the comment `#: JSON (±Inf).`), so a stock
`import nodriver` dies with a `UnicodeDecodeError`. `refresh.sh` re-encodes any
non-UTF-8 `.py` source as UTF-8; today that touches exactly that one file. The
repair is the only local change to the vendored sources.

## Runtime model

Each MCP server process owns its browser for its lifetime. `TabProtocol`:

- launches the user's **installed Chrome/Chromium** (nodriver autodetects it),
  with an explicit path override available;
- uses a **persistent** profile under the extension's global storage, because
  anti-bot walls treat a cold profile far more harshly than a warm one. The
  automation and search servers use separate profile roots
  (`nodriver/automation` and `nodriver/search`), so enabling both does not make
  two Chromes fight over one profile lock;
- pins exactly one *persistent* tab by CDP `target_id`, so a popup or
  `target=_blank` cannot swap the tab out from under the model;
- runs searches in a **scratch tab** that is always closed afterwards.

## Refreshing the runtime

```bash
# source checkout + dependency site-packages are machine-local
AKS_NODRIVER_SRC=~/packages/browser-automation/nodriver/nodriver \
AKS_NODRIVER_DEPS=<site-packages with nodriver+websockets+mss+deprecated+wrapt+typing_extensions> \
  vendor/refresh.sh
```

The script copies the sources, strips caches, repairs the bad byte, re-copies
the license texts, and runs an import smoke test. Review the diff afterwards: a
nodriver upgrade can change the private APIs `nodriver_backend/browser.py` uses
(`update_targets`, `target_id`, `send(cdp.page.navigate(...))`), so bump the
version pinned here and re-run the browser smoke test as well.

## Licensing

`nodriver` is **AGPL-3.0**; the runtime dependencies are permissive. All texts
live in `vendor/licenses/`. Because AGPL is a strong copyleft license, ship this
directory only as part of the AKS distribution and keep the notices intact. The
`nodriver_backend` integration code is original to this repository.
