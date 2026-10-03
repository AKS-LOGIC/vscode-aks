import * as vscode from "vscode"
import type { NotebookAdapterDeps, NotebookExecution } from "./types"

export const RETAINED_REVISIONS = 1_000

// Minimal valid empty Jupyter notebook accepted by the built-in ipynb serializer.
export const EMPTY_IPYNB = JSON.stringify(
  {
    cells: [],
    metadata: {},
    nbformat: 4,
    nbformat_minor: 5,
  },
  null,
  1,
)

export function revisionKey(target: string, revision: string): string {
  return `${target}\0${revision}`
}

export function execution(
  summary: vscode.NotebookCellExecutionSummary | undefined,
): NotebookExecution | undefined {
  if (!summary) {
    return undefined
  }
  return {
    order: summary.executionOrder,
    success: summary.success,
    started: summary.timing?.startTime,
    ended: summary.timing?.endTime,
  }
}

export function changed(
  base: vscode.NotebookCellExecutionSummary | undefined,
  summary: vscode.NotebookCellExecutionSummary | undefined,
): boolean {
  if (!summary) return false
  return (
    summary.executionOrder !== base?.executionOrder ||
    summary.success !== base?.success ||
    summary.timing?.startTime !== base?.timing?.startTime ||
    summary.timing?.endTime !== base?.timing?.endTime
  )
}

export function defaults(): NotebookAdapterDeps {
  return {
    documents: () => vscode.workspace.notebookDocuments,
    open: (uri) => Promise.resolve(vscode.workspace.openNotebookDocument(uri)),
    write: (uri, content) => Promise.resolve(vscode.workspace.fs.writeFile(uri, content)),
    apply: (edit) => Promise.resolve(vscode.workspace.applyEdit(edit)),
    execute: (command, ...args) => Promise.resolve(vscode.commands.executeCommand(command, ...args)),
    change: (listener) => vscode.workspace.onDidChangeNotebookDocument(listener),
    close: (listener) => vscode.workspace.onDidCloseNotebookDocument(listener),
    uri: vscode.Uri.file,
    edit: (uri, edits) => {
      const edit = new vscode.WorkspaceEdit()
      edit.set(uri, edits)
      return edit
    },
    insert: (index, cells) => vscode.NotebookEdit.insertCells(index, cells),
    replace: (index, cells) => vscode.NotebookEdit.replaceCells(new vscode.NotebookRange(index, index + 1), cells),
    delete: (index) => vscode.NotebookEdit.deleteCells(new vscode.NotebookRange(index, index + 1)),
    cell: (input) =>
      new vscode.NotebookCellData(
        input.kind === "code" ? vscode.NotebookCellKind.Code : vscode.NotebookCellKind.Markup,
        input.source,
        input.language ?? (input.kind === "code" ? "plaintext" : "markdown"),
      ),
  }
}
