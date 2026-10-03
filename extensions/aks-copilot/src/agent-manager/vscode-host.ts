/**
 * VS Code adapter implementing the Host interface.
 *
 * This file is on the architecture test allowlist — it is one of the few
 * agent-manager files permitted to import "vscode".
 */

import * as vscode from "vscode"
import * as fs from "node:fs/promises"
import * as path from "node:path"
import type { Session } from "@aks-copilot/sdk/v2/client"
import type { Host } from "./host"
import { repoName, validateCloneUrl } from "./project/clone"
import { samePath } from "./project/paths"
import { VscodeHostPanels } from "./vscode-host/panels"

export class VscodeHost extends VscodeHostPanels implements Host {
  /**
   * Public accessor for root-level sessions in a directory.
   *
   * Surfaces outside the agent-manager panel (e.g. the native chat session list
   * in `chat/aks-copilot-sessions.ts`) need the same listing the panel uses, so
   * this delegates rather than introducing a second session source that could
   * drift from it.
   */
  listSessions(dir: string): Promise<Session[]> {
    return this.listProjectSessions(dir)
  }
  private async git() {
    if (!vscode.workspace.isTrusted) {
      throw new Error(vscode.l10n.t("Trust this workspace before cloning a repository."))
    }
    const version = /^(\d+)\.(\d+)\.(\d+)(?:-|$)/.exec(vscode.version)
    if (!version || !(Number(version.at(1)) > 1 || (Number(version.at(1)) === 1 && Number(version.at(2)) >= 111))) {
      throw new Error(
        vscode.l10n.t("Update VS Code to 1.111 or later to clone here. You can still use Open local folder."),
      )
    }
    const extension = vscode.extensions.getExtension<{
      enabled: boolean
      getAPI(version: number): { openRepository(uri: vscode.Uri): Thenable<{ rootUri: vscode.Uri } | null> }
    }>("vscode.git")
    if (!extension || !vscode.workspace.getConfiguration("git").get("enabled", true)) {
      throw new Error(vscode.l10n.t("Enable the built-in Git extension and git.enabled to clone a repository."))
    }
    const git = extension.isActive ? extension.exports : await extension.activate()
    if (!extension.isActive || !git.enabled || !(await vscode.commands.getCommands(true)).includes("git.clone")) {
      throw new Error(
        vscode.l10n.t("The Git clone command is unavailable. Enable the built-in Git extension and reload VS Code."),
      )
    }
    return git.getAPI(1)
  }

  private async existingCheckout(name: string | undefined, selected: string): Promise<string | undefined> {
    if (!name) return undefined
    const dir = path.join(selected, name)
    if (!(await fs.stat(path.join(dir, ".git")).catch(() => undefined))) return undefined
    return dir
  }

  private async directory(dir: string, message: string): Promise<string> {
    const real = await fs.realpath(dir).catch(() => undefined)
    if (!real || !(await fs.stat(real).catch(() => undefined))?.isDirectory()) throw new Error(message)
    return real
  }

  async cloneRepository(url: string, parent: string): Promise<string | undefined> {
    const invalid = validateCloneUrl(url)
    if (invalid) throw new Error(vscode.l10n.t(invalid))
    const git = await this.git()
    const selected = await this.directory(parent, vscode.l10n.t("Select a parent folder for the cloned repository."))
    if (!this.multiProject() || !vscode.workspace.isTrusted) {
      throw new Error(
        vscode.l10n.t(
          "Cloning was cancelled because multi-project Agent Manager is disabled or the window is not trusted.",
        ),
      )
    }
    // Opening an existing checkout beats failing a clone into an occupied folder.
    const name = repoName(url)
    const existing = await this.existingCheckout(name, selected)
    if (existing) {
      const open = await this.confirm(
        vscode.l10n.t("A checkout already exists at {0}. Open it instead of cloning again?", existing),
        vscode.l10n.t("Open existing checkout"),
      )
      return open ? existing : undefined
    }
    let result: string | undefined
    let failure: unknown
    try {
      result = await vscode.commands.executeCommand<string | undefined>("git.clone", url, parent, {
        postCloneAction: "none",
        returnRepositoryPath: true,
      })
    } catch (err) {
      failure = err
    }
    if (result === undefined && failure !== undefined) {
      // A clone can complete while checkout fails, for example a missing Git LFS object.
      const recovered = await this.existingCheckout(name, selected)
      if (!recovered) throw failure
      const attach = await this.confirm(
        vscode.l10n.t("Checkout failed, but the repository was cloned. Attach {0} anyway?", recovered),
        vscode.l10n.t("Attach repository"),
      )
      if (!attach) return undefined
      result = recovered
    }
    if (result === undefined) return undefined
    const message = vscode.l10n.t(
      "Git did not return a repository folder. Use Open local folder to attach the checkout.",
    )
    if (typeof result !== "string" || !path.isAbsolute(result)) throw new Error(message)
    const root = await this.directory(result, message)
    const repo = await Promise.resolve(git.openRepository(vscode.Uri.file(root))).catch(() => undefined)
    const canonical = repo && (await fs.realpath(repo.rootUri.fsPath).catch(() => undefined))
    if (!canonical || !samePath(canonical, root)) {
      throw new Error(vscode.l10n.t("The folder returned by Git is not a repository: {0}", root))
    }
    if (
      !samePath(path.dirname(root), selected) &&
      !(await this.confirm(
        vscode.l10n.t("Git returned an existing checkout outside the selected parent folder: {0}", root),
        vscode.l10n.t("Attach existing project at {0}", root),
      ))
    )
      return undefined
    return root
  }
}
