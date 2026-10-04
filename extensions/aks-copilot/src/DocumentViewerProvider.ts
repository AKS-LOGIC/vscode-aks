import * as vscode from "vscode"

/**
 * Opens a document from a session directory in the native editor.
 *
 * The fork showed documents (and let the user annotate them) in a webview panel.
 * VS Code opens text and images natively, and its comments API covers review
 * annotations, so a panel is no longer needed: the resolved file is opened in
 * the editor, with a selection when a line/column is supplied.
 */
export class DocumentViewerProvider implements vscode.Disposable {
  public static readonly viewType = "aks-copilot.new.DocumentsPanel"

  constructor(private readonly extensionUri: vscode.Uri) {
    void this.extensionUri
  }

  openFromCommand(input: {
    file: string
    sessionId?: string
    directory?: string
    line?: number
    column?: number
  }): void {
    void this.open(input)
  }

  private async open(input: { file: string; directory?: string; line?: number; column?: number }): Promise<void> {
    const uri = this.resolve(input)
    try {
      const document = await vscode.workspace.openTextDocument(uri)
      const options: vscode.TextDocumentShowOptions = { preview: true }
      if (input.line !== undefined && input.line > 0) {
        const column = input.column !== undefined && input.column > 0 ? input.column - 1 : 0
        const position = new vscode.Position(input.line - 1, column)
        options.selection = new vscode.Range(position, position)
      }
      await vscode.window.showTextDocument(document, options)
    } catch {
      // Not a text document (for example an image): let VS Code open it.
      await vscode.commands.executeCommand("vscode.open", uri)
    }
  }

  private resolve(input: { file: string; directory?: string }): vscode.Uri {
    if (input.file.startsWith("file:")) {
      return vscode.Uri.parse(input.file)
    }
    if (input.directory) {
      return vscode.Uri.joinPath(vscode.Uri.file(input.directory), input.file)
    }
    return vscode.Uri.file(input.file)
  }

  dispose(): void {
    // Nothing to dispose: the native editor owns the document lifecycle.
  }
}
