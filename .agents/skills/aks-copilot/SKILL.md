---
name: aks-copilot
description: "Working on the aks-copilot VS Code fork: build and install changes into the running /opt/vscode-aks install, fix provider/model/chat bugs, migrate webview UI to VS Code API primitives, run the extension gates, or merge upstream microsoft/vscode. Use when editing code under extensions/aks-copilot, src/vs/workbench/contrib/aks-navigation, product.json, packaging/arch, or scripts/update-bundle.sh, or when a change 'is not reaching' a launch from the desktop icon."
---

# aks-copilot — the fork, how to build it, and the traps

This repo is **Code - OSS (VS Code) with two fork changes**: `extensions/aks-copilot`
replaces `extensions/copilot`, and `aks-navigation` adds SurfingKeys key handling.
`extensions/aks-copilot` is a **built-in** extension, so it gets the same proposed-API
privilege surface GitHub Copilot had.

Read this before touching the build, the packaging, or anything provider/model related.
Every section below is a bug that already cost hours.

---

## 1. Build and install

```bash
./scripts/update-bundle.sh              # build workbench + extension, copy into install
INSTALL_DIR=/somewhere ./scripts/update-bundle.sh   # target a different install
```

It builds **both halves** and copies them to `/opt/vscode-aks`:

| Step | Artifact | Destination |
|---|---|---|
| `npm run compile-client` | workbench `out/` | — |
| `build/next/index.ts bundle` | `out-vscode/` | `resources/app/out/` |
| `npm run compile` in `extensions/aks-copilot` | `dist/` | `resources/app/extensions/aks-copilot/dist/` |

Then it removes any shadowing Copilot extension and recomputes integrity checksums.

- **No tarball.** For an Arch `.pkg.tar.zst` use `scripts/make_package.sh` (needs `fakeroot`).
- **Quit Code OSS first.** The script writes into a live install; there is no running-instance guard.
- **Never run `timeout N /opt/vscode-aks/code-oss`** to "check it launches". If no instance is
  running, your process *is* the instance and the timeout closes the user's editor. Use an
  isolated kwin virtual session (see §7) for launch checks.

---

## 2. Trap: a second Copilot extension silently shadows aks-copilot

VS Code's only name-based skip when scanning `extensions/` is a **leading dot**
(`extensionManagementService.ts`). A directory named `copilot.disabled` still loads
as a built-in extension, registers `GitHub.copilot-chat`, activates, and owns the chat
surface while `aks.aks-copilot` never activates.

**Symptom:** "none of my changes are reaching" — the app is rendering a *different*
extension. This wasted a long session.

**Diagnose from logs, not from the bundle:**
```bash
L=$(ls -1t ~/.config/"Code - OSS"/logs | head -1)
ls "$L"/window1/exthost/           # is there a GitHub.copilot-chat dir? an aks.aks-copilot dir?
grep '_doActivateExtension aks' "$L"/window1/exthost/exthost.log
```
If `exthost/GitHub.copilot-chat/` exists and `exthost/aks.aks-copilot/` does not, the
stale extension is winning. `scripts/update-bundle.sh` removes `*.disabled` and `copilot`
dirs on every run; `check:surfaces` asserts it stays gone.

---

## 3. Trap: product.json integrity checksums (the corrupt-install banner)

VS Code verifies **every** entry in `product.json`'s `checksums` map at startup and shows
*"Your Code installation appears to be corrupt"* on any mismatch. Comparison is exact
string equality (`integrityService.ts`: `isPure: actual === expected`).

Rules the updater must obey — all three were violated once:

1. **Recompute all entries**, not just `workbench.desktop.main.js`. The build also
   regenerates `workbench.desktop.main.css`, `api/node/extensionHostProcess.js`,
   `code/electron-browser/workbench/workbench.js`, and both `sessions.*` bundles.
2. **Strip base64 `=` padding.** Gulp writes unpadded values. A regex written inside a
   double-quoted shell string is a trap: `'\\$'` degrades to a literal `$`, so `/=+$/`
   never matches and you write *padded* hashes. Put the JS in a **quoted heredoc**
   (`<<'NODE'`) so the shell cannot touch the regex.
3. **`process.argv.slice(2)`**, not `slice(1)` — `slice(1)` is the script path.

Verify the way VS Code does:
```bash
node -e "const fs=require('fs'),c=require('crypto'),T='/opt/vscode-aks/resources/app';
const m=require(T+'/product.json').checksums||{};let bad=0;
for(const[r,e]of Object.entries(m)){const p=T+'/out/'+r;if(!fs.existsSync(p))continue;
const h=c.createHash('sha256').update(fs.readFileSync(p)).digest('base64').replace(/=+$/,'');
if(h!==e){console.log('MISMATCH',r);bad++;}}console.log(bad?bad+' bad':'all match');"
```

The build is **not bit-reproducible**: `extension.js` is stable but the workbench bundle
changes every run (≥3 checksummed files). Re-running converges and stays banner-free, but
it is not a strict no-op.

---

## 4. Trap: `@types/vscode` is stale, so proposed APIs "don't typecheck"

`node_modules/@types/vscode` is an old published snapshot (**1.125.0**) that predates most
proposed APIs. `tsc -p tsconfig.json` therefore reports phantom errors
(`ChatSessionStatus does not exist`, `createChatSessionItemController does not exist`, …)
on **correct** code.

- The build is **esbuild** and does not typecheck, so this never breaks a build.
- The repo has ~182 **pre-existing** `tsc` errors; do not chase them.
- Typecheck native-chat modules against the real declarations instead:
  `npm run check:session-types` (points tsc at `src/vscode-dts/`).

---

## 5. Gates — run these, they are the acceptance test

```bash
cd extensions/aks-copilot
npm run check:native         # chat shell is native, no webview sidebar
npm run check:surfaces       # tracks webview panel migration; --strict to enforce
npm run check:session-types  # native-chat modules vs src/vscode-dts
npm run check:loc            # file length budget
```

`check:surfaces` classifies each panel surface as native / webview / panel-only. When you
migrate a surface, extend it — don't just delete webview files. Negative-test new gates:
a guard that passes when the thing it guards is broken is worse than no guard.

`npm run test-node` is **broken on Node 26** (mocha's bundled yargs fails under ESM).
There is no working test suite; gates + typecheck + a UI drive are the verification.

---

## 6. Providers and models

- The engine is a **prebuilt binary**: `extensions/aks-copilot/bin/kilo` (~262 MB ELF),
  built from `@kilocode/cli`. Engine behaviour **cannot** be changed from this repo.
- `@aks-copilot/*` packages under `node_modules` are the renamed kilocode engine.
  `@aks-copilot/indexing/src/indexing/embedders/devpass.ts` is the DevPass embedder.
- Provider plugins live in the engine (27 kilocode providers, verified present), not in
  the extension.
- `devpass` is an **embedding** provider, not an LLM provider. The engine does not report
  it as an LLM provider at all.
- `commandcode` (commandcode.ai) is an **LLM provider**: OpenAI-compatible, base
  `https://api.commandcode.ai/provider/v1`, `Bearer CMD_API_KEY`. It is *also* an agent
  CLI, which is why GitHub Copilot lists it in `agentCliShells` — both readings are right.
- `PROVIDER_TEMPLATES` (`src/shared/provider-templates.ts`) is how a provider the engine
  does not implement becomes sign-in-able. Two gotchas learned the hard way:
  - Templates must **take precedence** over engine entries in the provider list, not be
    skipped when the engine already knows the id.
  - The **sign-in quick pick** (`chat/aks-copilot-provider-login.ts`) reads only
    `engine.provider.auth()`, so templates must be appended there explicitly or devpass
    is unreachable from "Sign in to a Provider".
- `contributes.languageModelChatProviders` **must declare every vendor** you register.
  The workbench validates server-side (`LanguageModelsService.registerLanguageModelProvider`)
  and throws `UNKNOWN vendor <id>` otherwise.
- Models are **disabled by default** (`aks-copilot.enabledModels`, per provider). Enabling
  a provider never bulk-enables its models. Individual models are enabled through the
  command `aks-copilot: Choose Models`.

---

## 7. Verifying UI (you cannot see the screen)

Use the kwin MCP tools, in a **virtual** session (never `session_connect` to the live
desktop for testing). The `kwin-perception` `perceive` tool returns OCR text **with global
screen coordinates**, so you can read the UI and click without looking at images.

Route to the provider sign-in UI — the command palette does **not** list it:

```
Language Models editor → "Add Models" → "Sign in to a Provider" → <provider> → paste key
```

Screenshot first, take `origin` from the "Coordinate space" line, then `perceive` and
click the returned centre. Always `session_stop` when done; delete leftover
`/tmp/kwin-mcp-screenshots-*` if you used `keep_screenshots`.

### Traps found while verifying the native surfaces

- **Keyboard does not reach Code OSS in a virtual session.** Mouse clicks and
  `screenshot`/`perceive` work, but `keyboard_key`/`keyboard_type` are delivered
  without effect — F1, Ctrl+P and Ctrl+Shift+P are all no-ops, so the command
  palette cannot be driven. AT-SPI2 also reports the workbench with
  `no-kwin-window` (no usable rects). Verify workbench state from log files on
  disk instead of driving the UI.
- **`LogOutputChannel` persists; plain `OutputChannel` does not.**
  `window.createOutputChannel(name)` is not written under `logs/.../exthost/`, so a
  diagnostic written to it is invisible. Use
  `window.createOutputChannel(name, { log: true })`; its file then appears at
  `<user-data-dir>/logs/<ts>/window1/exthost/<extid>/<name>.log`.
- **Proposed APIs live on namespaces, not the module root.** A guard reading
  `vscode.registerChatSessionCustomizationProvider` always fails: the method is on
  `vscode.chat`. Check the namespace the `.d.ts` declares, and log the actual
  `typeof` on the skip path so a wrong guard names itself.
- **`client.app` vs `client.config` in the engine SDK.** `agents`/`skills` are on
  `app`, but project `rules` is on `config` (`KiloClient.config` -> `Config2`). A
  wrong namespace throws `... is not a function` only at first call.
- **Registering a language-model provider does not resolve it.** The workbench
  resolves a vendor's models only when the provider's `onDidChange` fires or
  `selectLanguageModels` runs (`registerLanguageModelProvider` only sets
  `_providers`). A provider registered after the state change that fired the
  event stays unresolved and the picker shows "No models available". Fire the
  change event once registration succeeds.
- **Keyboard input is inconsistent in the virtual session, so check before relying
  on it.** `keyboard_type_unicode` reliably enters text (wtype/clipboard path;
  typing reaches the app). `keyboard_key` delivered `Return` — which submitted a
  chat message — but F1/Ctrl+P did not open the command palette, and chords such
  as Ctrl+I could not be driven, so inline chat cannot be exercised by keyboard.
  Drive such surfaces by mouse (menu bar, title-bar buttons) instead.

---

## 8. Upstream merges

- The fork is a **shallow clone** and `AKSLogic-v1` has a history root with **no merge
  base** against `upstream/main`. `git merge upstream/main` will not work as-is.
- Do a 3-way merge with an explicit base: `git merge-tree --write-tree
  --merge-base=<1.139.x baseline> AKSLogic-v1 main`. The baseline tag is available even
  though the fork shares no ancestry.
- `extensions/copilot` is deleted by the fork, so upstream changes to it surface as
  `modify/delete` conflicts — clear them wholesale rather than resolving file by file.
- Upstream's `main.ts` was split into `main.ts` + `mainImpl.ts`; fork changes to
  `main.ts` must move into `mainImpl.ts`.
- Keep `reference-extensions/github-copilot` (upstream `extensions/copilot` at the
  `main` revision) and `reference-extensions/kilocode` as clean mirrors for comparison.
  `reference-extensions/` is gitignored.

---

## 9. Orientation

- `extensions/aks-copilot/INTEGRATION.md` documents the port: what is done, what remains.
- `extensions/aks-copilot/src/chat/` holds the native chat wiring (participant, modes,
  models, approvals, edits, sessions, usage status).
- `webview-ui/` is **SolidJS**, bundled by esbuild into `dist/webview.js`. It is not in
  the extension's tsconfig, so `tsc` says nothing about it — a successful `npm run compile`
  plus a `grep` of the bundle is the only static check.
- Do not trust "the bundle contains my string" as proof a change is live. Check the
  extension-host log for activation (§2), then drive the UI (§7).
