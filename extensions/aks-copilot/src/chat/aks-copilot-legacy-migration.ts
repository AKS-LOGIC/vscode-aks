/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Native legacy-session import.
 *
 * The migration already ran entirely extension-side; only its presentation was a
 * webview wizard (components/migration/*, driven by migrationData /
 * migrationProgress / migrationSessionProgress / migrationComplete messages).
 *
 * This drives the same `detectRooCodeSessions` + `runSessionBatch` + `migrate`
 * path through workbench window APIs — a multi-select quick pick for the
 * sessions and a notification progress reporter for the run — so the wizard
 * surface is no longer required.
 */

import * as vscode from "vscode"
import type { aks_copilot_client } from "../aks-copilot-provider/provider-external-types"
import { runSessionBatch } from "../legacy-migration/session-batch"
import { migrate as migrateSession } from "../legacy-migration/sessions/migrate"
import { resolveSession } from "../legacy-migration/task-store"
import type { aks_copilot_connection_service } from "../services/cli-backend/connection-service"
import { detectRooCodeSessions } from "../roo-import/service"

export const AKS_MIGRATE_LEGACY_COMMAND = "aks-copilot.new.migrateLegacySessions"

export function registerAksCopilotLegacyMigration(
	context: vscode.ExtensionContext,
	connection_service: aks_copilot_connection_service,
): vscode.Disposable {
	const command = vscode.commands.registerCommand(AKS_MIGRATE_LEGACY_COMMAND, async () => {
		const source = await detectRooCodeSessions(context).catch((error: unknown) => {
			console.warn("[aks-copilot] legacy session detection failed:", error)
			return null
		})
		if (!source || source.sessions.length === 0) {
			void vscode.window.showInformationMessage(
				vscode.l10n.t("aks-copilot: no legacy sessions found to import."),
			)
			return
		}

		const picks = await vscode.window.showQuickPick(
			source.sessions.map((session) => ({
				label: session.title || session.id,
				description: session.id,
				picked: true,
				id: session.id,
			})),
			{
				canPickMany: true,
				title: vscode.l10n.t("Legacy sessions to import"),
				placeHolder: vscode.l10n.t("Select the sessions to migrate"),
			},
		)
		if (!picks || picks.length === 0) {
			return
		}

		const directory = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? process.cwd()
		let client: Awaited<ReturnType<aks_copilot_connection_service["getClientAsync"]>>
		try {
			client = await connection_service.getClientAsync(directory)
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error)
			void vscode.window.showErrorMessage(`aks-copilot could not reach its engine: ${message}`)
			return
		}

		await vscode.window.withProgress(
			{
				location: vscode.ProgressLocation.Notification,
				title: vscode.l10n.t("aks-copilot: importing legacy sessions"),
				cancellable: false,
			},
			async (progress) => {
				const results = await runSessionBatch({
					selections: picks.map((pick) => ({ id: pick.id })),
					sessions: source.sessions,
					resolve: (id) => resolveSession(source.catalog, id),
					migrate: (selection, resolved, sessionProgress) =>
						migrateSession(
							selection,
							context,
							client as aks_copilot_client,
							sessionProgress,
							resolved,
						),
					onProgress: (item, status, message) => {
						progress.report({ message: `${item}: ${status}${message ? ` — ${message}` : ""}` })
					},
					onSessionProgress: (sessionProgress) => {
						// MigrationSessionProgress carries phase/index/total, not text.
						progress.report({
							message: `${sessionProgress.index + 1}/${sessionProgress.total} ${sessionProgress.phase}${sessionProgress.error ? ` — ${sessionProgress.error}` : ""}`,
						})
					},
				})

				const failed = results.filter((result) => result.status === "error")
				const summary = vscode.l10n.t(
					"aks-copilot: imported {0} of {1} legacy sessions.",
					String(results.length - failed.length),
					String(results.length),
				)
				if (failed.length > 0) {
					void vscode.window.showWarningMessage(
						`${summary} ${vscode.l10n.t("{0} failed.", String(failed.length))}`,
					)
					return
				}
				void vscode.window.showInformationMessage(summary)
			},
		)
	})

	return new vscode.Disposable(() => command.dispose())
}
