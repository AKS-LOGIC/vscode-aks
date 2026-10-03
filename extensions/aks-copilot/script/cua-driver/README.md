# Building the CUA driver

CUA is the preferred browser backend. The extension ships `cua-driver` as a
native binary in `bin/`, built from the vendored source at
`reference-extensions/cua/libs/cua-driver/rust`. Nothing is downloaded at
runtime, and there is no fallback if the driver is missing.

```bash
# from extensions/AKS-copilot
node script/cua-driver/build.mjs            # release (default)
node script/cua-driver/build.mjs --debug    # faster dev build
```

The script:

1. runs `cargo build -p cua-driver --locked [--release]` in the CUA Rust workspace;
2. copies `target/<profile>/cua-driver[.exe]` to `extensions/AKS-copilot/bin/`;
3. prints the staged `cua-driver --version`.

Overrides:

| Variable | Meaning |
|---|---|
| `AKS_CUA_SOURCE` | Path to the CUA Rust workspace (defaults to `reference-extensions/cua/libs/cua-driver/rust`). |
| `CARGO` | Cargo executable (defaults to `cargo`). |

`script/**` is excluded from the VSIX, so this tooling never ships; `bin/**` is
included, so the built driver does.

## Runtime wiring

`src/services/browser-automation/cua.ts` resolves the executable in this order:

1. `aks-copilot.new.cua.driverPath`
2. `CUA_DRIVER_PATH` / `AKS_CUA_DRIVER`
3. `bin/cua-driver[.exe]` (what this script stages)
4. `cua-driver` on `PATH`

`src/services/browser-automation/cua-service.ts` registers it as the MCP server
`kilo-cua` (`cua-driver mcp --direct`) whenever either
`aks-copilot.new.browserAutomation.backend` or `aks-copilot.new.searchBackend`
is `cua`. The driver keeps its state and browser profiles under the extension's
global storage, and its telemetry is off unless
`aks-copilot.new.cua.telemetry` is enabled.

## Why background delivery matters

CUA's browser tools act through CDP and platform input without moving the user's
physical pointer or changing focus when the platform supports it. That is the
whole reason it is the preferred backend; see
`libs/cua-driver/rust/Skills/cua-driver/BROWSER.md` upstream and the vendored
copy under `.agents/skills/cua-driver/`.

## Platform notes

- Linux Wayland (including Hyprland/Omarchy) needs
  `CUA_DRIVER_RS_ENABLE_WAYLAND=1`, which the extension sets automatically for
  Wayland sessions when the user has not set it.
- macOS permission attribution requires a certified host identity; a raw
  `--direct` MCP process uses the spawning host's TCC attribution. See the
  upstream `MACOS.md`.
