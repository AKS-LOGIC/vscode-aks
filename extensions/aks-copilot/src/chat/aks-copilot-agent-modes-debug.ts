/**
 * Diagnostic command: report the native custom agents the workbench has
 * discovered, so agent-mode exposure can be verified from the UI.
 */

import * as vscode from "vscode"

interface chat_custom_agents_api {
	getCustomAgents?(token: vscode.CancellationToken): Thenable<readonly { name?: string; uri?: vscode.Uri }[]>
}

export async function aks_copilot_inspect_agent_modes(): Promise<void> {
	const chat = (vscode as unknown as { chat?: chat_custom_agents_api }).chat
	if (typeof chat?.getCustomAgents !== "function") {
		void vscode.window.showInformationMessage("aks-copilot: chat.getCustomAgents is unavailable.")
		return
	}
	const token = new vscode.CancellationTokenSource().token
	const agents = (await chat.getCustomAgents(token)) ?? []
	const names = agents.map((agent) => agent.name ?? agent.uri?.path.split("/").pop() ?? "?")
	void vscode.window.showInformationMessage(
		`aks-copilot native agents (${names.length}): ${names.join(", ") || "(none)"}`,
	)
}
