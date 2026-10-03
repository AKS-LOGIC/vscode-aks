/**
 * Low-level message/part store mutations: paging patches, preference recovery,
 * tool-part index maintenance, and stash hydration.
 */
import { untrack } from "solid-js"
import { produce } from "solid-js/store"
import {
  buildSessionToolParts,
  emptyPageState,
  reconcileSessionToolParts,
  removeSessionToolPart,
  removeSessionToolPartsForMessage,
  upsertSessionToolPart,
  type MessagePageState,
} from "../session-utils"
import { preserveSessionErrors } from "../session-errors"
import { variantKey } from "../session-variant-store"
import { resolveMessagePrefs } from "../session-preferences"
import type { Message, MessageLoadMode, Part, ToolPart } from "../../types/messages"
import type { SessionRuntime } from "./runtime"

export function createSessionMessageTools(rt: SessionRuntime) {
  const {
    store,
    setStore,
    pages,
    setPages,
    stash,
    pendingOptimistic,
    agentNames,
    defaultAgent,
  } = rt

  function patchPage(sessionID: string, patch: Partial<MessagePageState>) {
    setPages(sessionID, { ...(pages[sessionID] ?? emptyPageState), ...patch })
  }

  function recoverPrefs(sessionID: string, messages: Message[], names = agentNames()) {
    const prefs = resolveMessagePrefs(messages, names)
    if (prefs.agent && !store.agentSelections[sessionID]) {
      setStore("agentSelections", sessionID, prefs.agent)
    }
    if (prefs.model && !store.sessionOverrides[sessionID]) {
      setStore("sessionOverrides", sessionID, prefs.model)
    }
    if (prefs.model && prefs.variant !== undefined) {
      const agent = prefs.agent ?? store.agentSelections[sessionID] ?? defaultAgent()
      const key = variantKey(prefs.model, agent, sessionID)
      if (store.variantSelections[key] === undefined) setStore("variantSelections", key, prefs.variant)
    }
  }

  function withPending(sessionID: string, messages: Message[]) {
    const current = store.messages[sessionID] ?? []
    const merged = preserveSessionErrors(current, messages)
    const pending = pendingOptimistic.get(sessionID)
    if (!pending || pending.size === 0) return merged
    const ids = new Set(merged.map((msg: Message) => msg.id))
    const orphans = current.filter((msg: Message) => pending.has(msg.id) && !ids.has(msg.id))
    return [...merged, ...orphans]
  }

  function setTools(sessionID: string, tools: ToolPart[], mode?: MessageLoadMode) {
    setStore("toolParts", sessionID, mode === "replace" ? tools : reconcileSessionToolParts(tools))
  }

  function rebuildToolParts(
    sessionID: string,
    messages: Message[],
    parts?: Record<string, Part[]>,
    mode?: MessageLoadMode,
  ) {
    const tools = buildSessionToolParts(
      messages,
      (msg: Message) => parts?.[msg.id] ?? stash.peek(msg.id) ?? untrack(() => store.parts[msg.id]) ?? msg.parts,
    )
    setTools(sessionID, tools, mode)
  }

  function patchToolPart(sessionID: string | undefined, messageID: string, part: Part) {
    const sid = sessionID ?? part.sessionID
    if (!sid) return
    if (part.type !== "tool") return
    const tools = upsertSessionToolPart(store.toolParts[sid] ?? [], part, { id: messageID, sessionID: sid })
    setTools(sid, tools)
  }

  function dropToolPart(sessionID: string | undefined, partID: string) {
    if (!sessionID) return
    setTools(sessionID, removeSessionToolPart(store.toolParts[sessionID] ?? [], partID))
  }

  function dropMessageTools(sessionID: string, messageID: string) {
    setTools(sessionID, removeSessionToolPartsForMessage(store.toolParts[sessionID] ?? [], messageID))
  }

  function hydrateParts(ids: string[]) {
    const pending = stash.take(ids, (id: string) => Boolean(store.parts[id]))
    if (Object.keys(pending).length === 0) return
    setStore(
      "parts",
      produce((p: Record<string, Part[]>) => {
        for (const [id, parts] of Object.entries(pending)) p[id] = parts
      }),
    )
  }

  return {
    patchPage,
    recoverPrefs,
    withPending,
    setTools,
    rebuildToolParts,
    patchToolPart,
    dropToolPart,
    dropMessageTools,
    hydrateParts,
  }
}
