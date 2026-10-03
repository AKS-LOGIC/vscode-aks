import * as vscode from "vscode"

export class aks_copilot_action_provider implements vscode.CodeActionProvider {
  static readonly metadata: vscode.CodeActionProviderMetadata = {
    providedCodeActionKinds: [vscode.CodeActionKind.QuickFix, vscode.CodeActionKind.RefactorRewrite],
  }

  provideCodeActions(
    document: vscode.TextDocument,
    range: vscode.Range | vscode.Selection,
    context: vscode.CodeActionContext,
  ): vscode.CodeAction[] {
    if (range.isEmpty) return []

    const actions: vscode.CodeAction[] = []

    const add = new vscode.CodeAction("Add to aks-copilot", vscode.CodeActionKind.RefactorRewrite)
    add.command = { command: "aks-copilot.new.addToContext", title: "Add to aks-copilot" }
    actions.push(add)

    const hasDiagnostics = context.diagnostics.length > 0

    if (hasDiagnostics) {
      const fix = new vscode.CodeAction("Fix with aks-copilot", vscode.CodeActionKind.QuickFix)
      fix.command = { command: "aks-copilot.new.fixCode", title: "Fix with aks-copilot" }
      fix.isPreferred = true
      actions.push(fix)
    }

    if (!hasDiagnostics) {
      const explain = new vscode.CodeAction("Explain with aks-copilot", vscode.CodeActionKind.RefactorRewrite)
      explain.command = { command: "aks-copilot.new.explainCode", title: "Explain with aks-copilot" }
      actions.push(explain)

      const improve = new vscode.CodeAction("Improve with aks-copilot", vscode.CodeActionKind.RefactorRewrite)
      improve.command = { command: "aks-copilot.new.improveCode", title: "Improve with aks-copilot" }
      actions.push(improve)
    }

    return actions
  }
}
