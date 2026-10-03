/**
 * Revert/undo actions for the current session.
 */
import { revertPromptState } from "../session-utils"
import type { SessionRuntime, SessionRuntimeDeps } from "./runtime"

export function createSessionRevert(rt: SessionRuntime, deps: SessionRuntimeDeps) {
  const { post } = deps
  const { currentSessionID } = rt

  function revertSession(messageID: string, partID?: string) {
    const id = currentSessionID()
    if (!id) return
    rt.clearClose(id)
    // Restore the reverted user message's prompt text and attachments into the
    // input. Dispatch as a window message so PromptInput picks it up via onMessage.
    const state = revertPromptState(rt.getParts(messageID))
    const { text, paths, sessions, images, review, browser } = state
    // Paths carry the attachments' exact locations so PromptInput can seed them
    // directly rather than re-deriving mentions from the text via regex, which
    // truncates at the first space in a filename (see PromptInput's
    // setChatBoxMessage handler).
    window.postMessage({ type: "setChatBoxMessage", text, paths, sessions, images, review, browser }, window.origin)
    post({ type: "revertSession", sessionID: id, messageID, partID })
  }

  function unrevertSession() {
    const id = currentSessionID()
    if (!id) return
    // Clear the prompt input on full redo (matching TUI/desktop behavior)
    window.postMessage({ type: "setChatBoxMessage", text: "", images: [], review: [], browser: [] }, window.origin)
    post({ type: "unrevertSession", sessionID: id })
  }

  return {
    revertSession,
    unrevertSession,
  }
}
