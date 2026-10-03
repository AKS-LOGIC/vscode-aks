import type { SSEPayload } from "../sdk-sse-adapter"
import type { PermissionResponseResult } from "../../../aks-copilot-provider/handlers/permission-handler"
import {
  PERMISSION_RESPONSE_LIMIT,
  PERMISSION_RESPONSE_TTL_MS,
  type Ctor,
  type aks_copilot_connection_service_base,
} from "./base"

export function withPermissions<TBase extends Ctor<aks_copilot_connection_service_base>>(Base: TBase) {
  return class extends Base {
    /**
     * Remove permission state only after the backend session is deleted. A normal
     * prune can temporarily release a live child, so its route and response claim
     * must remain available to another provider.
     */
    clearPermissionSession(sessionID: string): void {
      for (const [id, sid] of this.permissionSessions) {
        if (sid !== sessionID) continue
        this.permissionSessions.delete(id)
        this.permissionDirectories.delete(id)
        this.permissionRevision += 1
      }
      this.clearPermissionResponsesForSession(sessionID)
    }

    recordPermissionDirectory(requestID: string, directory: string, sessionID?: string): void {
      if (!requestID || !directory) {
        return
      }
      this.permissionDirectories.set(requestID, directory)
      if (sessionID) this.permissionSessions.set(requestID, sessionID)
    }

    getPermissionDirectory(requestID: string): string | undefined {
      return this.permissionDirectories.get(requestID)
    }

    getPermissionSession(requestID: string): string | undefined {
      return this.permissionSessions.get(requestID)
    }

    clearPermissionDirectory(requestID: string): void {
      this.permissionDirectories.delete(requestID)
      this.permissionSessions.delete(requestID)
      this.permissionRevision += 1
    }

    getPermissionRevision(): number {
      return this.permissionRevision
    }

    prunePermissionDirectories(active: Set<string>, dirs?: Set<string>): void {
      const size = this.permissionDirectories.size
      for (const [id, dir] of this.permissionDirectories) {
        if (active.has(id)) {
          continue
        }
        if (dirs && !dirs.has(dir)) {
          continue
        }
        this.permissionDirectories.delete(id)
        this.permissionSessions.delete(id)
      }
      if (this.permissionDirectories.size !== size) this.permissionRevision += 1
    }

    runPermissionResponse(
      requestID: string,
      sessionID: string,
      action: () => Promise<PermissionResponseResult>,
    ): Promise<PermissionResponseResult> {
      this.prunePermissionResponses()
      const current = this.permissionResponses.get(requestID)
      if (current?.promise) return current.promise
      if (current?.result) return Promise.resolve(current.result)

      const promise = Promise.resolve().then(action)
      const record: {
        sessionID: string
        promise?: Promise<PermissionResponseResult>
        result?: PermissionResponseResult
        expires: number
        discard?: boolean
      } = { sessionID, promise, expires: Number.POSITIVE_INFINITY }
      this.permissionResponses.set(requestID, record)
      void promise.then(
        (result) => {
          if (this.permissionResponses.get(requestID) !== record) return
          if (result.kind === "error") {
            this.permissionResponses.delete(requestID)
            return
          }
          if (record.discard) {
            this.permissionResponses.delete(requestID)
            return
          }
          record.promise = undefined
          record.result = result
          record.expires = Date.now() + PERMISSION_RESPONSE_TTL_MS
          this.prunePermissionResponses()
        },
        () => {
          if (this.permissionResponses.get(requestID) === record) this.permissionResponses.delete(requestID)
        },
      )
      return promise
    }

    isPermissionResponseClaimed(requestID: string): boolean {
      this.prunePermissionResponses()
      return this.permissionResponses.has(requestID)
    }

    clearPermissionResponse(requestID: string): void {
      this.permissionResponses.delete(requestID)
    }

    // Preserve in-flight claims until their action settles; dropping one here can
    // let a duplicate caller start a second backend response sequence.
    clearPermissionResponsesForSession(sessionID: string): void {
      for (const [id, record] of this.permissionResponses) {
        if (record.sessionID !== sessionID) continue
        if (record.promise) record.discard = true
        else this.permissionResponses.delete(id)
      }
    }

    protected prunePermissionResponses(): void {
      const now = Date.now()
      for (const [id, record] of this.permissionResponses) {
        if (record.expires !== Number.POSITIVE_INFINITY && record.expires <= now) this.permissionResponses.delete(id)
      }
      while (this.permissionResponses.size > PERMISSION_RESPONSE_LIMIT) {
        const id = [...this.permissionResponses].find(([, record]) => record.promise === undefined)?.[0]
        if (!id) return
        this.permissionResponses.delete(id)
      }
    }

    recordQuestionDirectory(requestID: string, directory: string): void {
      if (!requestID || !directory) {
        return
      }
      this.questionDirectories.set(requestID, directory)
    }

    getQuestionDirectory(requestID: string): string | undefined {
      return this.questionDirectories.get(requestID)
    }

    clearQuestionDirectory(requestID: string): void {
      this.questionDirectories.delete(requestID)
      // A resolved request must invalidate an in-flight recovery scan so stale list data cannot repost it.
      this.questionRevision += 1
    }

    getQuestionRevision(): number {
      return this.questionRevision
    }

    pruneQuestionDirectories(active: Set<string>, dirs: Set<string>): void {
      const size = this.questionDirectories.size
      for (const [id, dir] of this.questionDirectories) {
        if (active.has(id) || !dirs.has(dir)) continue
        this.questionDirectories.delete(id)
      }
      if (this.questionDirectories.size !== size) this.questionRevision += 1
    }

    handlePermissionEvent(event: SSEPayload, directory?: string): void {
      if (event.type === "permission.asked" && directory) {
        this.permissionRevision += 1
        this.recordPermissionDirectory(event.properties.id, directory, event.properties.sessionID)
        return
      }
      if (event.type === "permission.replied") {
        this.clearPermissionDirectory(event.properties.requestID)
      }
    }

    handleQuestionEvent(event: SSEPayload, directory?: string): void {
      if (event.type === "question.asked" && directory) {
        this.questionRevision += 1
        this.recordQuestionDirectory(event.properties.id, directory)
        return
      }
      if (event.type === "question.replied" || event.type === "question.rejected") {
        this.clearQuestionDirectory(event.properties.requestID)
      }
    }
  }
}
