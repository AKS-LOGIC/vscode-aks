import * as vscode from "vscode"
import type { Session } from "@aks-copilot/sdk/v2/client"
import type { Host, OutputHandle, Disposable } from "../host"
import type { PRMergeMethod } from "../types"
import { ProjectRouteService } from "../project/route"
import type { aks_copilot_connection_service } from "../../services/cli-backend"
import { DiffVirtualProvider } from "../../DiffVirtualProvider"
import { openFileInEditor, getWorkspaceRoot } from "../../review-utils"
import { TelemetryProxy, type TelemetryEventName } from "../../services/telemetry"
import type { AutoApproveController } from "../../commands/toggle-auto-approve"
import type { RemoteStatusService } from "../../services/RemoteStatusService"
import type { CaffeinationService } from "../../services/caffeination"

const PR_MERGE_METHODS_KEY = "agentManager.prMergeMethod"

/** Fields, settings access, and the simple `Host` methods shared by the adapter. */
export abstract class VscodeHostBase {
  protected diffVirtual: DiffVirtualProvider | undefined
  protected autoApprove: AutoApproveController | undefined
  /**
   * Shared project route registry for every Agent Manager panel opened by
   * this host. One service keeps raw session id ambiguity consistent across
   * panels, so two panels never disagree about whether an id is ambiguous.
   */
  protected readonly routes = new ProjectRouteService()

  constructor(
    protected readonly extensionUri: vscode.Uri,
    protected readonly connectionService: aks_copilot_connection_service,
    protected readonly context: vscode.ExtensionContext,
    protected readonly remoteService: RemoteStatusService,
    protected readonly caffeination?: Pick<CaffeinationService, "getState" | "onChange" | "setEnabled">,
  ) {}

  setDiffVirtualProvider(provider: DiffVirtualProvider): void {
    this.diffVirtual = provider
  }

  setAutoApproveController(ctrl: AutoApproveController): void {
    this.autoApprove = ctrl
  }

  /**
   * List root sessions for one project directory via the shared CLI backend.
   * Used by per-project session discovery so multi-project Agent Manager lists
   * real Local/history sessions by their exact directory instead of only the
   * persisted managed records. Returns [] when the backend is not connected or
   * the listing fails, so one directory's failure cannot erase another's
   * results.
   */
  protected async listProjectSessions(dir: string): Promise<Session[]> {
    try {
      const client = await this.connectionService.getClientAsync(dir)
      const res = await client.session.list({ directory: dir, roots: true }, { throwOnError: true })
      return res.data
    } catch (err) {
      console.warn(`[aks-copilot New] Agent Manager: failed to list project sessions for ${dir}:`, err)
      return []
    }
  }

  workspacePath(): string | undefined {
    return getWorkspaceRoot()
  }

  dirtyFiles(): string[] {
    return vscode.workspace.textDocuments
      .filter((doc) => doc.isDirty && doc.uri.scheme === "file")
      .map((doc) => doc.uri.fsPath)
  }

  async pickFolder(opts?: { defaultPath?: string; title?: string }): Promise<string | undefined> {
    const uris = await vscode.window.showOpenDialog({
      canSelectFiles: false,
      canSelectFolders: true,
      canSelectMany: false,
      openLabel: vscode.l10n.t("Select Folder"),
      title: opts?.title ?? vscode.l10n.t("Add Project to Agent Manager"),
      defaultUri: opts?.defaultPath ? vscode.Uri.file(opts.defaultPath) : undefined,
    })
    return uris?.at(0)?.fsPath
  }

  async input(opts: Parameters<Host["input"]>[0]): Promise<string | undefined> {
    return vscode.window.showInputBox({
      title: opts.title,
      prompt: opts.prompt,
      value: opts.value,
      validateInput: opts.validate,
      ignoreFocusOut: true,
    })
  }

  async confirm(message: string, action: string): Promise<boolean> {
    return (await vscode.window.showWarningMessage(message, { modal: true }, action)) === action
  }

  multiProject(): boolean {
    return vscode.workspace.getConfiguration("aks-copilot.new.experimental").get("multiProject", false)
  }

  browserAutomation(): boolean {
    return vscode.workspace.getConfiguration("aks-copilot.new.experimental").get("browserAutomation", false)
  }

  worktreePool(): boolean {
    return vscode.workspace.getConfiguration("aks-copilot.new.agentManager").get("worktreePool", true)
  }

  readProjects(): unknown {
    return this.context.globalState.get("agentManager.projects")
  }

  async writeProjects(value: unknown): Promise<void> {
    await this.context.globalState.update("agentManager.projects", value)
  }

  getPRMergeMethod(repo: string): PRMergeMethod | undefined {
    const values = this.context.globalState.get<Record<string, unknown>>(PR_MERGE_METHODS_KEY)
    const value = values?.[repo]
    if (value === "merge" || value === "squash" || value === "rebase") return value
    return undefined
  }

  async savePRMergeMethod(repo: string, method: PRMergeMethod): Promise<void> {
    const values = this.context.globalState.get<Record<string, unknown>>(PR_MERGE_METHODS_KEY) ?? {}
    await this.context.globalState.update(PR_MERGE_METHODS_KEY, { ...values, [repo]: method })
  }

  unregisterProjectRoutes(projectId: string): void {
    this.routes.unregisterProject(projectId)
  }

  onDidChangeWorkspaceFolders(cb: () => void): Disposable {
    return vscode.workspace.onDidChangeWorkspaceFolders(() => cb())
  }

  onDidChangeMultiProject(cb: (enabled: boolean) => void): Disposable {
    return vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration("aks-copilot.new.experimental.multiProject")) cb(this.multiProject())
    })
  }

  onDidChangeWorktreePool(cb: (enabled: boolean) => void): Disposable {
    return vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration("aks-copilot.new.agentManager.worktreePool")) cb(this.worktreePool())
    })
  }

  isTrusted(): boolean {
    return vscode.workspace.isTrusted
  }

  autoBranchNaming(): { enabled: boolean; prefix: string } {
    const cfg = vscode.workspace.getConfiguration("aks-copilot.new.agentManager")
    return {
      enabled: cfg.get("autoBranchNaming", true),
      prefix: cfg.get("branchPrefix", ""),
    }
  }

  showError(msg: string): void {
    void vscode.window.showErrorMessage(msg)
  }

  notify(kind: "info" | "warning" | "error", msg: string): void {
    if (kind === "info") void vscode.window.showInformationMessage(msg)
    else if (kind === "warning") void vscode.window.showWarningMessage(msg)
    else void vscode.window.showErrorMessage(msg)
  }

  revealInOS(path: string): void {
    if (vscode.env.remoteName) {
      console.warn(`[aks-copilot New] Cannot reveal ${path} in the OS file manager on a remote workspace`)
      return
    }
    void vscode.commands.executeCommand("revealFileInOS", vscode.Uri.file(path))
  }

  async withProgress<T>(title: string, task: (cancelled: () => boolean) => Promise<T>): Promise<T> {
    return await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Notification, title, cancellable: true },
      (_progress, token) => task(() => token.isCancellationRequested),
    )
  }

  async openDocument(path: string): Promise<void> {
    try {
      const doc = await vscode.workspace.openTextDocument(path)
      await vscode.window.showTextDocument(doc)
    } catch {
      // Silently ignore — file may not exist
    }
  }

  openFile(path: string, line?: number, column?: number): void {
    openFileInEditor(path, line, column, vscode.ViewColumn.Active, "AgentManagerProvider")
  }

  openFolder(path: string, newWindow: boolean): void {
    const uri = vscode.Uri.file(path)
    void vscode.commands.executeCommand("vscode.openFolder", uri, newWindow)
  }

  createOutput(name: string): OutputHandle {
    const channel = vscode.window.createOutputChannel(name)
    return {
      appendLine: (msg) => channel.appendLine(msg),
      show: () => channel.show(true),
      dispose: () => channel.dispose(),
    }
  }

  extensionKeybindings(): Array<{ command: string; key?: string; mac?: string; when?: string }> {
    const ext = vscode.extensions.getExtension("aks-copilot.aks-copilot")
    return ext?.packageJSON?.contributes?.keybindings ?? []
  }

  copyToClipboard(text: string): void {
    void vscode.env.clipboard.writeText(text)
  }

  capture(event: string, properties?: Record<string, unknown>): void {
    TelemetryProxy.capture(event as TelemetryEventName, properties)
  }

  openExternal(url: string): void {
    void vscode.env.openExternal(vscode.Uri.parse(url))
  }

  openSettings(tab?: string, projectId?: string): void {
    void vscode.commands.executeCommand("aks-copilot.new.settingsButtonClicked", tab, projectId)
  }

  refreshGit(): void {
    void vscode.commands.executeCommand("git.refresh")
  }

  dispose(): void {}
}
