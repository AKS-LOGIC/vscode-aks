import { resolveEventSessionId as resolveEventSessionIdPure } from "../connection-utils"
import type { SSEPayload } from "../sdk-sse-adapter"
import {
  drainNetworkWaits,
  drainSuggestions,
  isNotFound,
  parallel,
  type ClearPendingPromptsListener,
  type Ctor,
  type DirectoryProvider,
  type FavoritesChangeListener,
  type LanguageChangeListener,
  type ModelSelectorExpandedListener,
  type NotificationDismissListener,
  type ProfileChangeListener,
  type SSEEventFilter,
  type SSEEventListener,
  type SessionAcknowledgedListener,
  type aks_copilot_connection_service_base,
} from "./base"

export function withEvents<TBase extends Ctor<aks_copilot_connection_service_base>>(Base: TBase) {
  return class extends Base {
    /**
     * Subscribe to SSE events. Returns unsubscribe function.
     */
    onEvent(listener: SSEEventListener): () => void {
      this.eventListeners.add(listener)
      return () => {
        this.eventListeners.delete(listener)
      }
    }

    /**
     * Subscribe to SSE events with a filter. The filter runs for every incoming SSE event.
     */
    onEventFiltered(filter: SSEEventFilter, listener: SSEEventListener): () => void {
      const entry = { filter, listener }
      this.filteredListeners.add(entry)
      return () => {
        this.filteredListeners.delete(entry)
      }
    }

    async runExplicitAbort<T>(sessionID: string, directory: string, action: () => Promise<T>): Promise<T> {
      const id = this.explicitAborts.begin(sessionID, directory)
      return action().then(
        (result) => {
          this.explicitAborts.finish(sessionID, directory, id, true)
          return result
        },
        (error) => {
          for (const item of this.explicitAborts.finish(sessionID, directory, id, false)) {
            this.broadcastFiltered(item.event, item.directory)
          }
          throw error
        },
      )
    }

    /**
     * Record a messageID -> sessionID mapping, typically from message.updated or from HTTP message history.
     */
    recordMessageSessionId(messageId: string, sessionId: string): void {
      if (!messageId || !sessionId) {
        return
      }
      this.messageSessionIdsByMessageId.set(messageId, sessionId)
    }

    /**
     * Remove all messageID → sessionID entries for a given session.
     * Called when a session is deleted or otherwise pruned so the map
     * does not grow unbounded over the extension lifetime.
     *
     * Also drops the session from any provider's focused or opened set
     * so the server's `viewed` notification stops advertising a deleted
     * id after external (CLI/TUI/cascade) deletes arrive via SSE.
     */
    pruneSession(sessionId: string): void {
      this.explicitAborts.remove(sessionId)
      for (const [mid, sid] of this.messageSessionIdsByMessageId) {
        if (sid === sessionId) this.messageSessionIdsByMessageId.delete(mid)
      }
      for (const [key, ids] of this.attached) {
        if (!ids.has(sessionId)) continue
        ids.delete(sessionId)
        if (ids.size === 0) this.attached.delete(key)
      }
      for (const [key, ids] of this.visible) {
        if (!ids.has(sessionId)) continue
        ids.delete(sessionId)
        if (ids.size === 0) this.visible.delete(key)
      }
      this.flushViewed()
    }

    /**
     * Best-effort sessionID extraction for an SSE event.
     * Returns undefined for global events.
     */
    resolveEventSessionId(event: SSEPayload): string | undefined {
      return resolveEventSessionIdPure(
        event,
        (messageId) => this.messageSessionIdsByMessageId.get(messageId),
        (messageId, sessionId) => this.recordMessageSessionId(messageId, sessionId),
      )
    }

    /**
     * Subscribe to notification dismiss events broadcast from any aks_copilot_provider. Returns unsubscribe function.
     */
    onNotificationDismissed(listener: NotificationDismissListener): () => void {
      this.notificationDismissListeners.add(listener)
      return () => {
        this.notificationDismissListeners.delete(listener)
      }
    }

    /**
     * Broadcast a notification dismiss event to all subscribed aks_copilot_provider instances.
     */
    notifyNotificationDismissed(notificationId: string): void {
      for (const listener of this.notificationDismissListeners) {
        listener(notificationId)
      }
    }

    onSessionAcknowledged(listener: SessionAcknowledgedListener): () => void {
      this.sessionAcknowledgedListeners.add(listener)
      return () => {
        this.sessionAcknowledgedListeners.delete(listener)
      }
    }

    notifySessionAcknowledged(sessionID: string, eventID: string): void {
      const state = this.completions.get(sessionID)
      if (state?.event?.id === eventID) state.event = undefined
      for (const listener of this.sessionAcknowledgedListeners) {
        listener(sessionID, eventID)
      }
    }

    getPendingCompletions() {
      return [...this.completions.values()].flatMap((state) => (state.event ? [state.event] : []))
    }

    /**
     * Subscribe to language change events broadcast from any aks_copilot_provider. Returns unsubscribe function.
     */
    onLanguageChanged(listener: LanguageChangeListener): () => void {
      this.languageChangeListeners.add(listener)
      return () => {
        this.languageChangeListeners.delete(listener)
      }
    }

    /**
     * Broadcast a language change event to all subscribed aks_copilot_provider instances.
     */
    notifyLanguageChanged(locale: string): void {
      for (const listener of this.languageChangeListeners) {
        listener(locale)
      }
    }

    /**
     * Subscribe to profile change events broadcast from any aks_copilot_provider. Returns unsubscribe function.
     */
    onProfileChanged(listener: ProfileChangeListener): () => void {
      this.profileChangeListeners.add(listener)
      return () => {
        this.profileChangeListeners.delete(listener)
      }
    }

    /**
     * Broadcast a profile change event to all subscribed aks_copilot_provider instances.
     */
    notifyProfileChanged(data: unknown): void {
      for (const listener of this.profileChangeListeners) {
        listener(data)
      }
    }

    /**
     * Subscribe to favorites change events broadcast from any aks_copilot_provider. Returns unsubscribe function.
     */
    onFavoritesChanged(listener: FavoritesChangeListener): () => void {
      this.favoritesChangeListeners.add(listener)
      return () => {
        this.favoritesChangeListeners.delete(listener)
      }
    }

    /**
     * Broadcast a favorites change event to all subscribed aks_copilot_provider instances.
     */
    notifyFavoritesChanged(favorites: Array<{ providerID: string; modelID: string }>): void {
      for (const listener of this.favoritesChangeListeners) {
        listener(favorites)
      }
    }

    /**
     * Subscribe to model-selector expand/collapse changes broadcast from any aks_copilot_provider. Returns unsubscribe function.
     */
    onModelSelectorExpandedChanged(listener: ModelSelectorExpandedListener): () => void {
      this.modelSelectorExpandedListeners.add(listener)
      return () => {
        this.modelSelectorExpandedListeners.delete(listener)
      }
    }

    /**
     * Broadcast a model-selector expand/collapse change to all subscribed aks_copilot_provider instances.
     */
    notifyModelSelectorExpandedChanged(value: boolean): void {
      for (const listener of this.modelSelectorExpandedListeners) {
        listener(value)
      }
    }

    /**
     * Subscribe to clear-pending-prompts broadcast. Returns unsubscribe function.
     * Fired after a config save drains all pending permissions/questions so each
     * webview can clear stale prompt UI.
     */
    onClearPendingPrompts(listener: ClearPendingPromptsListener): () => void {
      this.clearPendingPromptsListeners.add(listener)
      return () => {
        this.clearPendingPromptsListeners.delete(listener)
      }
    }

    /**
     * Register a callback that returns workspace directories tracked by a
     * aks_copilot_provider (root + worktree dirs). Used by drainPendingPrompts() to
     * cover all active Instance directories across every provider.
     */
    registerDirectoryProvider(provider: DirectoryProvider): () => void {
      this.directoryProviders.add(provider)
      return () => {
        this.directoryProviders.delete(provider)
      }
    }

    /**
     * Reject all pending permission requests and questions across every
     * directory known to any currently-mounted aks_copilot_provider.
     *
     * Must be called before operations that trigger Instance.disposeAll()
     * (e.g. config save) to prevent orphaned Promises from freezing
     * sessions.
     *
     * Throws if any list/reject call fails so callers can abort the
     * destructive operation.
     */
    async drainPendingPrompts(): Promise<void> {
      const client = this.client
      if (!client) return

      // Only drain directories from currently-mounted providers (root + worktree dirs).
      // Previously this also called project.list() to include every historically-opened
      // directory, but each permission/question list call goes through Instance.provide()
      // which bootstraps fresh instances (including indexing) for directories without
      // cached instances. Disposed worktree sessions can't have pending prompts anyway.
      const dirs = new Set<string>()
      for (const provider of this.directoryProviders) {
        for (const dir of provider()) {
          dirs.add(dir)
        }
      }

      const list = [...dirs]
      await parallel(list, async (dir) => {
        const { data: perms, error: permsErr } = await client.permission.list({ directory: dir })
        if (permsErr) throw new Error(`Failed to list permissions for ${dir}: ${String(permsErr)}`)
        if (perms) {
          for (const perm of perms) {
            const { error } = await client.permission.reply({ requestID: perm.id, reply: "reject", directory: dir })
            if (error && !isNotFound(error)) throw new Error(`Failed to reject permission ${perm.id}: ${String(error)}`)
          }
        }
        const { data: qs, error: qsErr } = await client.question.list({ directory: dir })
        if (qsErr) throw new Error(`Failed to list questions for ${dir}: ${String(qsErr)}`)
        if (qs) {
          for (const q of qs) {
            const { error } = await client.question.reject({ requestID: q.id, directory: dir })
            if (error && !isNotFound(error)) throw new Error(`Failed to reject question ${q.id}: ${String(error)}`)
            this.clearQuestionDirectory(q.id)
          }
        }
      })

      // Suggestions are backend-global despite the directory-bearing SDK route.
      if (list[0]) await drainSuggestions(client, list[0])
      await parallel(list, (dir) => drainNetworkWaits(client, dir))
      for (const listener of this.clearPendingPromptsListeners) {
        listener()
      }
    }

    broadcast(event: SSEPayload, directory?: string): void {
      if (event.type === "session.turn.close") {
        const sid = event.properties.sessionID
        const state = this.completions.get(sid)
        if (!state || event.id > state.id) {
          this.completions.set(sid, {
            id: event.id,
            event: event.properties.reason === "completed" ? event : undefined,
          })
        }
      }
      if (
        event.type === "session.turn.open" ||
        (event.type === "session.status" && event.properties.status.type !== "idle") ||
        event.type === "session.error" ||
        event.type === "session.deleted" ||
        (event.type === "sync" && event.name === "session.deleted.1")
      ) {
        const sid = event.type === "sync" ? event.data.sessionID : event.properties.sessionID
        const state = sid ? this.completions.get(sid) : undefined
        if (sid && state && event.id > state.id) this.completions.set(sid, { id: event.id })
      }
      this.handlePermissionEvent(event, directory)
      this.handleQuestionEvent(event, directory)
      for (const listener of this.eventListeners) listener(event, directory)
      if (!this.explicitAborts.event(event, directory)) return
      this.broadcastFiltered(event, directory)
    }

    protected broadcastFiltered(event: SSEPayload, directory?: string): void {
      for (const entry of this.filteredListeners) {
        if (entry.filter(event, directory)) entry.listener(event, directory)
      }
    }
  }
}
