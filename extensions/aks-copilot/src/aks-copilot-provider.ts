import * as vscode from "vscode"
import type { TelemetryPropertiesProvider } from "./services/telemetry"
import { aks_copilot_provider_register_worktree_route } from "./aks-copilot-provider/provider-register-worktree-route"

export { unwrapSyncEvent } from "./aks-copilot-provider/provider-types"

export class aks_copilot_provider extends aks_copilot_provider_register_worktree_route implements vscode.WebviewViewProvider, TelemetryPropertiesProvider {}
