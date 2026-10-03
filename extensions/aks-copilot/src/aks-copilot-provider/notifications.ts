import * as vscode from "vscode"
import type { aks_copilot_client } from "@aks-copilot/sdk/v2/client"
import { retry } from "../services/cli-backend/retry"
import { shouldShowNotification } from "../shared/notification-promo"

const KEY = "kilo.dismissedNotificationIds"

interface NotificationAction {
  actionText: string
  actionURL: string
}

interface NotificationItem {
  id: string
  title: string
  message: string
  action?: NotificationAction
  showIn?: string[]
  suggestModelId?: string
}

export interface NotificationsMessage {
  type: "notificationsLoaded"
  notifications: NotificationItem[]
  dismissedIds: string[]
}

export interface NotificationsContext {
  context: vscode.ExtensionContext | undefined
  client: aks_copilot_client | null
  cached: () => NotificationsMessage | null
  set: (message: NotificationsMessage) => void
  post: (message: NotificationsMessage) => void
  notify: (id: string) => void
}

export async function fetchAndSendNotifications(ctx: NotificationsContext): Promise<void> {
  if (!ctx.client) {
    const cached = ctx.cached()
    if (cached) {
      const persisted = ctx.context?.globalState.get<string[]>(KEY, []) ?? []
      const dismissedIds =
        persisted.length > 0 ? Array.from(new Set([...cached.dismissedIds, ...persisted])) : cached.dismissedIds
      const message = { ...cached, dismissedIds }
      if (message !== cached) ctx.set(message)
      ctx.post(message)
    }
    return
  }

  try {
    const { data: all } = await retry(() => ctx.client!.kilo.notifications(undefined, { throwOnError: true }))
    // Marketing notifications never reach the webview: the product shows no
    // promotional banners. Only operational notices and model suggestions do.
    const notifications = all
      .filter((n) => !n.showIn || n.showIn.includes("extension"))
      .filter((n) =>
        shouldShowNotification({
          id: n.id,
          title: n.title,
          message: n.message,
          actionText: n.action?.actionText,
          actionURL: n.action?.actionURL,
          suggestModelId: n.suggestModelId,
        }),
      )
    const existing = ctx.context?.globalState.get<string[]>(KEY, []) ?? []
    const active = new Set(notifications.map((n) => n.id))
    const dismissedIds = notifications.length > 0 ? existing.filter((id) => active.has(id)) : existing
    if (dismissedIds.length !== existing.length) await ctx.context?.globalState.update(KEY, dismissedIds)
    const message = { type: "notificationsLoaded" as const, notifications, dismissedIds }
    ctx.set(message)
    ctx.post(message)
  } catch (error) {
    console.error("[aks-copilot New] aks_copilot_provider: Failed to fetch notifications:", error)
  }
}

export async function dismissNotification(ctx: NotificationsContext, id: string): Promise<void> {
  if (!ctx.context) return
  const existing = ctx.context.globalState.get<string[]>(KEY, [])
  if (!existing.includes(id)) await ctx.context.globalState.update(KEY, [...existing, id])

  const cached = ctx.cached()
  if (cached && !cached.dismissedIds.includes(id)) {
    ctx.set({
      ...cached,
      dismissedIds: [...cached.dismissedIds, id],
    })
  }

  await fetchAndSendNotifications(ctx)
  ctx.notify(id)
}

export async function resetReadNotifications(ctx: NotificationsContext): Promise<void> {
  await ctx.context?.globalState.update(KEY, undefined)
  await fetchAndSendNotifications(ctx)
  vscode.window.showInformationMessage("Read notifications have been reset.")
}
