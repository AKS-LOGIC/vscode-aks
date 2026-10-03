/**
 * Turns engine agents into native `.agent.md` resources.
 *
 * The workbench only understands custom agents as `.agent.md` files, so the
 * mode provider materializes one small file per selectable engine mode in the
 * extension's global storage. The file name is the engine agent name; the
 * participant recovers it from the selected mode's URI.
 */

import * as vscode from "vscode"

export interface aks_copilot_engine_agent {
	readonly name: string
	readonly displayName?: string
	readonly description?: string
	readonly deprecated?: boolean
	readonly hidden?: boolean
	readonly mode?: string
}

/** Engine agents that should appear as selectable native agent modes. */
export function aks_copilot_selectable_agents(
	agents: readonly aks_copilot_engine_agent[],
): readonly aks_copilot_engine_agent[] {
	const seen = new Set<string>()
	const selectable: aks_copilot_engine_agent[] = []
	for (const agent of agents) {
		if (!agent.name || agent.deprecated || agent.hidden) {
			continue
		}
		if (agent.mode === "subagent") {
			continue
		}
		// The orchestrator is deliberately retired from the native surface.
		if (agent.name === "orchestrator" || seen.has(agent.name)) {
			continue
		}
		seen.add(agent.name)
		selectable.push(agent)
	}
	return selectable
}

function yaml_scalar(value: string): string {
	return JSON.stringify(value)
}

/** Deterministic `.agent.md` body for one engine agent. */
export function aks_copilot_agent_file_content(agent: aks_copilot_engine_agent): string {
	const label = agent.displayName ?? agent.name
	const description = agent.description ?? `aks-copilot ${agent.name} mode`
	return [
		"---",
		`name: ${yaml_scalar(label)}`,
		`description: ${yaml_scalar(description)}`,
		"---",
		"",
		`aks-copilot engine mode \`${agent.name}\`. Permissions and behavior are`,
		"enforced by the aks-copilot engine.",
		"",
	].join("\n")
}

/** Write (or rewrite) the agent file, returning its URI. */
export async function aks_copilot_write_agent_file(
	directory: vscode.Uri,
	agent: aks_copilot_engine_agent,
): Promise<vscode.Uri> {
	const uri = vscode.Uri.joinPath(directory, `${agent.name}.agent.md`)
	const content = aks_copilot_agent_file_content(agent)
	await vscode.workspace.fs.writeFile(uri, Buffer.from(content, "utf8"))
	return uri
}
