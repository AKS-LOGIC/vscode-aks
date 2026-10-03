import type * as vscode from "vscode"

/**
 * Optional Bridge extension token used by the External browser mode.
 *
 * Stored in VS Code secret storage so it never lands in settings.json, logs, or
 * a workspace file. Accessors deliberately do not log the value.
 */
const BRIDGE_TOKEN_KEY = "kilo.browserAutomation.bridgeToken"

export async function getBridgeToken(secrets: vscode.SecretStorage): Promise<string | undefined> {
  return secrets.get(BRIDGE_TOKEN_KEY)
}

export async function setBridgeToken(secrets: vscode.SecretStorage, token: string | undefined): Promise<void> {
  if (!token) {
    await secrets.delete(BRIDGE_TOKEN_KEY)
    return
  }
  await secrets.store(BRIDGE_TOKEN_KEY, token)
}
