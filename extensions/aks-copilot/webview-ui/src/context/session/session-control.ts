/**
 * Turn control: resume, abort, and compact for the current session.
 */
import { continuation } from "../session-continuation"
import type { SessionRuntime, SessionRuntimeDeps } from "./runtime"

export function createSessionControl(rt: SessionRuntime, deps: SessionRuntimeDeps) {
  const { post, isConnected } = deps
  const { currentSessionID, draftSessionID, pendingSubmissions, loading, aborts } = rt

  const resumable = () =>
    continuation({
      id: currentSessionID(),
      status: rt.status(),
      messages: rt.messages(),
      parts: rt.getParts,
      submitting: rt.submitting(),
      loading: loading(),
      reverted: !!rt.revert(),
      blocked:
        rt.scopedPermissions(currentSessionID()).length > 0 ||
        rt.scopedQuestions(currentSessionID()).length > 0 ||
        rt.scopedSuggestions(currentSessionID()).length > 0,
    })

  function resume() {
    const sessionID = currentSessionID()
    const messageID = resumable()
    if (!isConnected() || !sessionID || !messageID) return
    const requestID = crypto.randomUUID()
    rt.clearClose(sessionID)
    rt.startSubmission(sessionID, requestID)
    post({ type: "resumeSession", sessionID, messageID, requestID })
    queueMicrotask(() => window.dispatchEvent(new CustomEvent("resumeAutoScroll")))
  }

  function abort() {
    const sessionID = currentSessionID()
    const scope = sessionID ?? draftSessionID()
    if (!scope) {
      console.warn("[aks-copilot New] Cannot abort: no current or pending session")
      return
    }
    const messageID = [...pendingSubmissions].reverse().find(([, sid]) => sid === scope)?.[0]
    const goal = rt.currentSession()?.goal?.active === true
    const requested = aborts.request(scope, rt.status(), messageID, goal)
    if ((!goal && !requested) || !sessionID) return

    post({
      type: "abort",
      sessionID,
      scope: "session",
    })
  }

  function compact() {
    if (!isConnected()) {
      console.warn("[aks-copilot New] Cannot compact: not connected")
      return
    }

    const sessionID = currentSessionID()
    if (!sessionID) {
      console.warn("[aks-copilot New] Cannot compact: no current session")
      return
    }

    const sel = rt.selected()
    if (!rt.available(sel)) return
    post({
      type: "compact",
      sessionID,
      providerID: sel.providerID,
      modelID: sel.modelID,
    })
  }

  return {
    resumable,
    resume,
    abort,
    compact,
  }
}
