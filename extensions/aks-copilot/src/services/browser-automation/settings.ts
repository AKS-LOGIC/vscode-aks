import * as os from "os"
import * as path from "path"

export const BROWSER_OUTPUT_DIR = path.join(os.tmpdir(), "aks-copilot-patchright-mcp")

/**
 * Build the built-in browser MCP launch command.
 *
 * The server package stays `@playwright/mcp` (there is no published
 * `@patchright/mcp`), but the bundled `dist/browser-mcp.js` aliases
 * `playwright-core` to `patchright-core`, so the official server runs on our
 * Patchright runtime.
 *
 * Built-in mode launches its own Chromium/Chrome. External mode uses
 * `--extension` so the server connects to a running Chromium browser (Vivaldi)
 * through the Playwright Extension bridge; its token is supplied separately in
 * the MCP environment and never on the command line.
 *
 * Default artifacts go outside the workspace. Explicit screenshot paths can
 * bypass this directory, so this is not a guarantee against staging artifacts.
 */
export function browserCommand(input: {
  headless: boolean
  useSystemChrome: boolean
  bridge: boolean
  script: string
  executable?: string
}): string[] {
  const command = [process.execPath, input.script]
  if (input.bridge) {
    command.push("--extension")
    if (input.executable) command.push("--executable-path", input.executable)
  } else {
    if (input.headless) command.push("--headless")
    if (input.useSystemChrome) command.push("--browser", "chrome")
  }
  command.push("--output-dir", BROWSER_OUTPUT_DIR)
  return command
}
