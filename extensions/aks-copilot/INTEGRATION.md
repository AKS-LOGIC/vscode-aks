# aks-copilot — build & integration notes

aks-copilot is the aks rebrand of the agent extension that used to ship as
aks-copilot's VS Code package (`packages/aks-copilot-vscode`). It is vendored into the
Code source tree as a **built-in extension** so it is packaged with the product
and gets the same proposed-API privilege surface as GitHub Copilot.

## What was renamed

| Was | Now |
|---|---|
| extension name `aks-copilot` | `aks-copilot` |
| publisher `aks-copilot` | `aks` |
| display name `aks_copilot Code` | `aks-copilot` |
| command / context prefix `aks-copilot.new.*` | `aks-copilot.new.*` |
| view container `aks-copilot-ActivityBar` | `aks-copilot-ActivityBar` |
| sidebar view `aks-copilot.SidebarProvider` | `aks-copilot.SidebarProvider` |
| icon id `aks-copilot-logo` + files `aks-copilot-{light,dark}.png`, `aks-copilot-icon-font.woff2`, `aks-copilot-yellow.lottie` | `aks-logo` + `aks-*.{png,woff2,lottie}` |

**Deliberately not renamed** (renaming these breaks the backend / upstream
detection):

- the agent provider identity `aks-copilot` and the `@aks-copilot/*` packages
  (`aks-copilot-gateway`, `aks-copilot-indexing`, `aks-copilot-ui`, `sdk`, …) — this is the engine;
- `aks-copilot-bot` / `aks-copilot-bot` / `aks-copilot-maintainer` — GitHub author logins
  used for bot detection;
- internal CSS class names and i18n keys (`aks-copilot-ui`, `aks-copilot-provider`, …).

The identity prefix is consistently rewritten across `package.json`, `src/`,
`webview-ui/` and the prebuilt `dist/*.js` bundles, so the contributed commands
and the handlers stay in sync. All four bundles still pass `node --check`.

## Privilege

`package.json` declares `enabledApiProposals` copied from the archived
`GitHub.copilot-chat` manifest (64 proposed APIs: `chatProvider`,
`chatParticipantAdditions`, `chatSessionsProvider`, `inlineCompletionsAdditions`,
`languageModelToolSupportsModel`, `terminalQuickFixProvider`, `mappedEditsProvider`,
`codeActionAI`, …). Being a built-in extension + this allow-list is exactly what
makes Copilot "privileged"; marketplace extensions cannot declare it.

## What this extension already does

- AI autocomplete / inline completions (the agent's own provider);
- a webview agent sidebar and an agent manager;
- diff viewer / document viewer webviews;
- terminal and file tools driven by the bundled agent binary (`bin/kilo`).

## What is still required for full Copilot parity

The vendored bundle does **not** yet plug into Code's first-party surfaces. To
match GitHub Copilot these must be added and bundled:

1. **Core chat** — contribute a `chatParticipants` entry (default agent, `ask`
   / `edit` / `agent` modes) and call `vscode.chat.createChatParticipant`,
   streaming responses from the agent engine.
2. **Drag-and-drop files into chat** — handle `request.references` in the chat
   participant (attach the referenced file ranges as context).
3. **Terminal Ctrl+I** — register `vscode.window.registerTerminalQuickFixProvider`
   + a terminal chat participant and contribute `terminalQuickFixes`.
4. **Inline completions parity** — register
   `vscode.languages.registerInlineCompletionItemProvider` with the agent's
   completion engine (currently only the extension's own path exists).
5. **Editor diffs / apply-edit** — route agent edits through `WorkspaceEdit` and
   `vscode.diff` so suggestions appear as native diffs.
6. **Default-agent / entitlement wiring** — point `product.json`'s copilot
   plumbing (`chatExtensionId`, default participant) at `aks.aks-copilot`, and
   replace `GitHub.copilot-chat` references.

Because these are new code, they require **rebuilding the bundle**, not just the
in-tree rename. Two options:

- rebuild from the modified aks-copilot monorepo (`bun install && bun esbuild.js`
  in the original `packages/aks-copilot-vscode`), then re-vendor `dist/`; or
- keep the vendored `dist/` and add a hand-written CommonJS entry that
  `require`s it and registers the new VS Code integrations on top.

## Build integration

`extensions/aks-copilot` is auto-discovered by
`build/lib/extensions.ts` → `doPackageLocalExtensionsStream`, so it is packaged
like any other local built-in extension. `fromLocalNormal` uses `vsce` and the
extension's `.vscodeignore`, which ships `dist/**`, `bin/**`, `audio-wav/**`,
`assets/**` and drops `src/`, `webview-ui/`, `node_modules/`.

The old extension was archived to `reference-extensions/github-copilot/`
(`extensions/copilot` no longer exists).

## Browser backends

Three backends ship side by side, selectable independently for automation and
search. **CUA is the default for both**, and there is deliberately no fallback:
the selected backend is used or it reports an actionable error. A silent switch
would change behaviour the user chose against (background vs foreground input,
profile handling, platform coverage).

| Setting | Values | Default | Effect |
|---|---|---|---|
| `browserAutomation.backend` | `cua` \| `patchright` \| `nodriver` | `cua` | runtime for browser automation (`aks-copilot-cua` / `aks-copilot-patchright` / `aks-copilot-nodriver`) |
| `searchBackend` | `cua` \| `browser` \| `nodriver` | `cua` | backend for browser-backed web search |
| `cua.driverPath` | path | `""` | cua-driver binary; empty → `bin/cua-driver`, `CUA_DRIVER_PATH`, then `PATH` |
| `cua.permissionMode` | `standard` \| `bounded` \| `unrestricted` | `standard` | passed as `CUA_DRIVER_PERMISSION_MODE` |
| `cua.telemetry` | boolean | `false` | allow CUA's content-free product telemetry |
| `nodriver.interpreter` | path | `""` | Python 3.10+ interpreter; empty → `aks_nodriver_python`, then `python3`/`python` |
| `nodriver.chromePath` | path | `""` | Chrome/Chromium executable; empty → nodriver autodetect |

### CUA (preferred)

CUA (`trycua/cua`) is a Rust MCP server whose browser tools use **background
delivery**: they do not move the user's pointer or change focus when the platform
supports it. That is why it is the preferred backend for both automation and
search.

The extension builds the driver from the vendored source at
`reference-extensions/cua/libs/cua-driver/rust` and ships it in `bin/`:

```bash
node script/cua-driver/build.mjs   # cargo build -p cua-driver --release + stage into bin/
```

See `script/cua-driver/README.md`. One MCP server, `aks-copilot-cua`
(`cua-driver mcp --direct`), backs both features and is owned by
`CuaDriverService`; it is registered whenever either backend is `cua`. The
driver keeps state and browser profiles in the extension's global storage and
its telemetry is off unless enabled.

When `searchBackend` is `cua`, the structured `aks-copilot-search` server is **not**
registered: the agent searches with CUA's own browser tools (`browser_navigate`
→ `get_browser_state`), and CUA's MCP `instructions` tell it how. The
inbuilt-search overlay still applies so the agent reaches for CUA instead of the
API-based tool.

Platform note: on Linux Wayland (including Hyprland/Omarchy) the native backend
needs `CUA_DRIVER_RS_ENABLE_WAYLAND=1`, which the extension sets automatically
for Wayland sessions unless the user already set it.

### nodriver (vendored Python)

The `mcp_search.py` entry point is the web-search *tab protocol*: launch the
user's system Chrome, open a scratch tab on the SERP, extract live DOM results,
close the tab. Server name `aks-copilot-search`, so the tool id stays
`aks-copilot-search_websearch` and the inbuilt-search overlay keeps working. The
backend is a **vendored Python runtime**, not a download: see `vendor/README.md`
for the layout, the upstream byte repair, licensing, and how to refresh it. It is
launched with the system Python (`vendor/refresh.sh` never runs at install
time). `mcp_automation.py` exposes `browser_navigate` / `browser_snapshot` /
`browser_click` / … with stable `data-nd-ref` refs as `aks-copilot-nodriver`.

Each server owns its browser for the process lifetime and uses its own
persistent profile (`globalStorage/nodriver/{automation,search}/profile`), so
the two never contend for a Chrome profile lock. `vendor/python` is prepended to
`sys.path` by the entry points, so `import nodriver` resolves from the vendored
copy with nothing installed system-wide.

Build note: the Python runtime is shipped as-is (`.vscodeignore` keeps
`vendor/**` and strips `__pycache__`). No esbuild step is involved, unlike
`dist/browser-mcp.js` and `dist/browser-search-mcp.js`.

The internet skill this backend is adapted from (`nodriver-browser` from
`appautomaton/webmaton`, MIT) is vendored read-only for agents at
`.agents/skills/nodriver-browser/`; it is excluded from the VSIX. The canonical
CUA driver skill is vendored the same way at `.agents/skills/cua-driver/`.
