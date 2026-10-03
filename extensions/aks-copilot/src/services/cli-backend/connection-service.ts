import { aks_copilot_connection_service_base } from "./connection/base"
import { withLifecycle } from "./connection/lifecycle"
import { withViewed } from "./connection/viewed"
import { withPermissions } from "./connection/permissions"
import { withEvents } from "./connection/events"

export type { ConnectionState } from "./connection/base"

/**
 * Shared connection service that owns the single ServerManager, aks_copilot_client (SDK), and SdkSSEAdapter.
 * Multiple aks_copilot_provider instances subscribe to it for SSE events and state changes.
 *
 * Composed from mixins: lifecycle (server/SSE), viewed tracking, permission/question
 * state, and event broadcast/subscription.
 */
export class aks_copilot_connection_service extends withEvents(
  withPermissions(withViewed(withLifecycle(aks_copilot_connection_service_base))),
) {}
