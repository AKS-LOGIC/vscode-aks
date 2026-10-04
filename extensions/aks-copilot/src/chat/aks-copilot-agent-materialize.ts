/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Materializes engine agents as native `.agent.md` files.
 *
 * The workbench only understands custom agents as `.agent.md` files, so each
 * selectable engine mode is written as one small file in the extension's global
 * storage. Both the native mode provider and the chat-customization provider use
 * this, so the file set and its content stay identical whichever surface asks
 * first.
 */

import * as vscode from "vscode"
import {
	aks_copilot_agent_file_content,
	type aks_copilot_engine_agent,
} from "./aks-copilot-mode-agent-files"

/** Read the previous file and write only on change, to avoid watcher loops. */
export async function aks_copilot_write_if_changed(uri: vscode.Uri, content: string): Promise<void> {
	try {
		const previous = await vscode.workspace.fs.readFile(uri)
		if (Buffer.from(previous).toString("utf8") === content) {
			return
		}
	} catch {
		// Missing file: fall through and create it.
	}
	await vscode.workspace.fs.writeFile(uri, Buffer.from(content, "utf8"))
}

/** Write one `.agent.md` per engine agent into `folder` and return their URIs. */
export async function aks_copilot_materialize_agents(
	folder: vscode.Uri,
	agents: readonly aks_copilot_engine_agent[],
	token: vscode.CancellationToken,
): Promise<vscode.Uri[]> {
	const uris: vscode.Uri[] = []
	for (const agent of agents) {
		if (token.isCancellationRequested) {
			break
		}
		const uri = vscode.Uri.joinPath(folder, `${agent.name}.agent.md`)
		await aks_copilot_write_if_changed(uri, aks_copilot_agent_file_content(agent))
		uris.push(uri)
	}
	return uris
}
