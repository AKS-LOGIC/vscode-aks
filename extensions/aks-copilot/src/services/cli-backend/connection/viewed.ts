import { sameSet, type Ctor, type aks_copilot_connection_service_base } from "./base"

export function withViewed<TBase extends Ctor<aks_copilot_connection_service_base>>(Base: TBase) {
  return class extends Base {
    /**
     * Set the remote status service. When remote is disabled, flushViewed()
     * is a no-op. When remote becomes enabled (startup refresh, user toggle,
     * or SSE event), the accumulated focused/opened state is automatically
     * flushed so the server is never left unaware of already-open sessions.
     */
    setRemoteService(service: import("../../RemoteStatusService").RemoteStatusService | null): void {
      this.unsubRemote?.()
      this.unsubRemote = null
      if (service) {
        this.unsubRemote = service.onChange((state) => {
          if (state.enabled) this.flushViewed()
        })
      }
    }

    /**
     * Register the sessions a provider retains for remote control (attached).
     * Sent to the server (debounced) regardless of remote-control enablement.
     */
    registerAttached(key: string, ids: string[]): void {
      const next = new Set(ids)
      const prev = this.attached.get(key)
      if (prev && sameSet(prev, next)) return
      this.attached.set(key, next)
      this.flushViewed()
    }

    /**
     * Unregister a provider's attached sessions (e.g. on dispose or clear).
     */
    unregisterAttached(key: string): void {
      if (!this.attached.has(key)) return
      this.attached.delete(key)
      this.flushViewed()
    }

    /**
     * Register the sessions a provider visibly renders (visible).
     * Visible sessions are also reported as attached.
     */
    registerVisible(key: string, ids: string[]): void {
      const next = new Set(ids)
      const prev = this.visible.get(key)
      if (prev && sameSet(prev, next)) return
      this.visible.set(key, next)
      this.flushViewed()
    }

    /**
     * Whether any surface is currently displaying this session. Registrations are
     * already gated on their panel's visibility, so a retained-but-hidden webview
     * does not count.
     */
    isVisible(sessionID: string): boolean {
      for (const ids of this.visible.values()) if (ids.has(sessionID)) return true
      return false
    }

    unregisterVisible(key: string): void {
      if (!this.visible.has(key)) return
      this.visible.delete(key)
      this.flushViewed()
    }

    /** Debounced: send the aggregated attached + visible snapshot to the server. Works even when remote control is disabled. */
    flushViewed(): void {
      if (this.debounceTimer) clearTimeout(this.debounceTimer)
      this.debounceTimer = setTimeout(() => {
        this.debounceTimer = null
        this.sendViewed()
      }, 150)
    }

    protected sendViewed(): void {
      if (this.viewedSending) {
        this.viewedDirty = true
        return
      }
      if (!this.client) return

      const visible = new Set<string>()
      for (const ids of this.visible.values()) for (const id of ids) visible.add(id)
      const attached = new Set<string>(visible)
      for (const ids of this.attached.values()) for (const id of ids) attached.add(id)

      this.viewedSending = true
      this.viewedDirty = false
      void this.client.session
        .viewed({ viewer: { id: this.viewerId, active: this.active }, attached: [...attached], visible: [...visible] })
        .catch((err: unknown) => console.warn("[aks-copilot New] ConnectionService: viewed flush failed:", err))
        .finally(() => {
          this.viewedSending = false
          if (this.viewedDirty) this.sendViewed()
        })
    }
  }
}
