/**
 * Message loading and streaming mutations: full page loads, optimistic
 * transitions, and per-part updates.
 */
import { batch } from "solid-js"
import { produce, reconcile } from "solid-js/store"
import { mergeMessages, sameReconcileShape } from "../session-merge"
import { isolate, mergeOptimisticPart, mergeOptimisticParts, mergeParts } from "../session-parts"
import { messageParts } from "../session-utils"
import { withoutResolvedSessionErrors } from "../session-errors"
import { clearSessionDraftDiscarded } from "../../utils/draft-store"
import { touch } from "@aks-copilot/ui/tool-motion"
import type { Message, MessageLoadMode, Part, PartDelta } from "../../types/messages"
import type { SessionRuntime } from "./runtime"

export function createSessionMessageLoad(rt: SessionRuntime) {
  const {
    store,
    setStore,
    setLoaded,
    currentSessionID,
    setLoading,
    stash,
    submissionMap,
    pendingSubmissions,
    optimisticParts,
    pendingOptimistic,
    pendingCloudPrune,
    setPages,
  } = rt

  function handleMessagesLoaded(
    sessionID: string,
    messages: Message[],
    input: { mode?: Exclude<MessageLoadMode, "focus">; cursor?: string; hasMore?: boolean; since?: number } = {},
  ) {
    const mode = input.mode ?? "replace"
    const reset = mode === "prepend"

    if (submissionMap[sessionID]) {
      for (const message of messages) {
        if (message.role !== "assistant" || !message.parentID) continue
        if (pendingSubmissions.get(message.parentID) !== sessionID) continue
        if (
          !message.error &&
          (typeof message.time?.completed !== "number" ||
            !message.finish ||
            message.finish === "tool-calls" ||
            message.finish === "unknown")
        )
          continue
        rt.finishSubmission(message.parentID)
      }
    }

    // Reconcile fast-path: if the tail matches local state shape-wise, every
    // message+part-count already agrees with the server. Skip the reactive
    // store churn entirely — virtualizer and rendering stay untouched.
    if (
      mode === "reconcile" &&
      sameReconcileShape(store.messages[sessionID] ?? [], messages, (id: string) => store.parts[id])
    ) {
      const parts = messageParts(messages)
      for (const msg of messages) {
        if (store.parts[msg.id]) delete parts[msg.id]
      }
      rt.rebuildToolParts(sessionID, messages, parts)
      rt.patchPage(sessionID, { lastMutation: "update" })
      return
    }

    batch(() => {
      setLoaded((prev: Set<string>) => {
        if (prev.has(sessionID)) return prev
        const next = new Set(prev)
        next.add(sessionID)
        return next
      })
      if (sessionID === currentSessionID()) setLoading(false)

      const current = store.messages[sessionID] ?? []
      const merged =
        mode === "prepend" || mode === "reconcile"
          ? mergeMessages(current, messages, mode)
          : rt.withPending(sessionID, messages)
      const loadedParts: Record<string, Part[]> = {}
      // "replace" mode (session switch): assign directly — reconcile's O(n)
      // diff is unnecessary when the entire list is new.
      if (mode === "replace") {
        const keep = new Set(merged.map((message: Message) => message.id))
        const removed = current.filter((message: Message) => !keep.has(message.id)).map((message: Message) => message.id)
        rt.clearHiddenErrors(removed)
        setStore(
          "parts",
          produce((parts: Record<string, Part[]>) => {
            for (const id of removed) {
              stash.remove(id)
              optimisticParts.delete(id)
              delete parts[id]
            }
          }),
        )
        setStore("messages", sessionID, merged)
      } else {
        setStore("messages", sessionID, reconcile(merged, { key: "id" }))
      }

      const cutoff = Math.max(0, messages.length - 15)
      for (let i = 0; i < messages.length; i++) {
        const msg = messages[i]!
        const parts = msg.parts?.map(isolate) ?? []
        if (mode === "reconcile" && store.parts[msg.id] && !optimisticParts.has(msg.id)) {
          const mergedParts = mergeParts(store.parts[msg.id], parts, input.since ?? Number.POSITIVE_INFINITY)
          setStore("parts", msg.id, reconcile(mergedParts, { key: "id" }))
          stash.remove(msg.id)
          continue
        }
        if (parts.length > 0) {
          const pending = optimisticParts.get(msg.id)
          const next = pending
            ? mergeOptimisticParts(store.parts[msg.id] ?? stash.peek(msg.id) ?? [], pending, parts)
            : { parts, pending: undefined }
          if (next.pending?.size) optimisticParts.set(msg.id, next.pending)
          if (next.pending?.size === 0) optimisticParts.delete(msg.id)
          loadedParts[msg.id] = next.parts
          if (i >= cutoff) {
            setStore("parts", msg.id, next.parts)
            stash.remove(msg.id)
          } else {
            stash.put(msg.id, next.parts)
          }
          continue
        }
        if (mode === "reconcile") stash.remove(msg.id)
      }

      rt.rebuildToolParts(sessionID, merged, loadedParts, mode)

      // "reconcile" is a background tail refresh, not a page navigation —
      // preserve the existing pagination cursor/hasMore so "load earlier"
      // keeps working.
      if (mode === "reconcile") {
        rt.patchPage(sessionID, { lastMutation: "update" })
      } else {
        rt.setPages(sessionID, {
          loadingInitial: false,
          loadingOlder: false,
          before: input.cursor,
          hasMore: input.hasMore ?? Boolean(input.cursor),
          lastMutation: mode,
        })
      }

      const revert = store.sessions[sessionID]?.revert ?? undefined
      if (revert) rt.resetTodos(sessionID, revert)
      rt.recoverPrefs(sessionID, merged)

      const cloudIDs = pendingCloudPrune.get(sessionID)
      if (cloudIDs?.size) {
        const live = new Set(messages.map((m: Message) => m.id))
        setStore(
          "parts",
          produce((p: Record<string, Part[]>) => {
            for (const id of cloudIDs) if (!live.has(id)) delete p[id]
          }),
        )
        for (const id of cloudIDs) stash.remove(id)
        pendingCloudPrune.delete(sessionID)
      }
    })
    if (reset) requestAnimationFrame(() => rt.patchPage(sessionID, { lastMutation: undefined }))
  }

  function handleMessageCreated(message: Message) {
    if (message.role === "assistant") clearSessionDraftDiscarded(message.sessionID)
    // Message confirmed by server — no longer optimistic.
    const pending = pendingOptimistic.get(message.sessionID)
    pending?.delete(message.id)

    const exists = (store.messages[message.sessionID] ?? []).some((msg: Message) => msg.id === message.id)
    setStore("messages", message.sessionID, (msgs: Message[] = []) => {
      if (message.sessionErrorID && msgs.some((msg) => msg.sessionErrorID === message.sessionErrorID)) return msgs
      const current = withoutResolvedSessionErrors(msgs, [message])
      const idx = current.findIndex((m: Message) => m.id === message.id)
      if (idx >= 0) {
        const updated = [...current]
        updated[idx] = { ...current[idx], ...message }
        return updated
      }
      return [...current, message]
    })
    rt.patchPage(message.sessionID, { lastMutation: exists ? "update" : "append" })

    rt.recoverPrefs(message.sessionID, [message])

    if (message.parts && message.parts.length > 0) {
      optimisticParts.delete(message.id)
      stash.remove(message.id)
      setStore("parts", message.id, message.parts.map(isolate))
    }
    rt.rebuildToolParts(message.sessionID, store.messages[message.sessionID] ?? [])
  }

  function handlePartUpdated(
    sessionID: string | undefined,
    messageID: string | undefined,
    part: Part,
    delta?: PartDelta,
  ) {
    // Get messageID from the part itself if not provided in the message
    const effectiveMessageID = messageID || part.messageID

    if (!effectiveMessageID) {
      console.warn("[aks-copilot New] Part updated without messageID:", part.id, part.type)
      return
    }

    if (sessionID) rt.patchPage(sessionID, { lastMutation: "update" })
    rt.patchToolPart(sessionID, effectiveMessageID, part)
    // Tool rows animate only when they mount right after a streamed update.
    if (part.type === "tool") touch(part.id)

    // If the stash has parts for this message, hydrate them first so the
    // SSE update merges into the full part list rather than an empty array.
    const stashed = stash.peek(effectiveMessageID)
    if (stashed) {
      stash.remove(effectiveMessageID)
      setStore("parts", effectiveMessageID, stashed)
    }

    const current = store.parts[effectiveMessageID] ?? []
    const index = current.findIndex((item: Part) => item.id === part.id)
    const pending = optimisticParts.get(effectiveMessageID)
    if (index < 0 && pending) {
      const merged = mergeOptimisticPart(current, pending, part)
      setStore("parts", effectiveMessageID, merged.parts)
      if (merged.replaced) {
        pending.delete(merged.replaced)
        if (pending.size === 0) optimisticParts.delete(effectiveMessageID)
      }
      return
    }

    setStore(
      "parts",
      produce((parts: Record<string, Part[]>) => {
        if (!parts[effectiveMessageID]) {
          parts[effectiveMessageID] = []
        }

        const list = parts[effectiveMessageID]
        const existingIndex = list.findIndex((p: Part) => p.id === part.id)

        if (existingIndex >= 0) {
          // Update existing part
          const existing = list[existingIndex]
          if (
            delta?.type === "text-delta" &&
            delta.textDelta &&
            (existing.type === "text" || existing.type === "reasoning")
          ) {
            // Append text delta to text or reasoning parts
            ;(existing as { text: string }).text += delta.textDelta
          } else {
            // Preserve the proxy identity so Solid does not remount tool UI
            // during streaming updates and restart pending animations.
            const target = existing as unknown as Record<string, unknown>
            for (const key of Object.keys(target)) {
              if (!(key in part)) delete target[key]
            }
            Object.assign(existing, part)
          }
        } else {
          // Add new part
          list.push(isolate(part))
        }
      }),
    )
  }

  function handlePartRemoved(sessionID: string | undefined, messageID: string, partID: string) {
    if (sessionID) rt.patchPage(sessionID, { lastMutation: "update" })
    rt.dropToolPart(sessionID, partID)
    stash.removePart(messageID, partID)

    setStore(
      "parts",
      produce((parts: Record<string, Part[]>) => {
        const list = parts[messageID]
        if (!list) return
        const idx = list.findIndex((p: Part) => p.id === partID)
        if (idx < 0) return
        list.splice(idx, 1)
      }),
    )
  }

  // Splices the message from the store and deletes its parts.
  function handleMessageRemoved(sessionID: string, messageID: string) {
    pendingOptimistic.get(sessionID)?.delete(messageID)
    rt.finishSubmission(messageID)
    optimisticParts.delete(messageID)
    setStore("messages", sessionID, (msgs: Message[] = []) => msgs.filter((m) => m.id !== messageID))
    rt.dropMessageTools(sessionID, messageID)
    rt.clearHiddenErrors([messageID])
    setStore(
      "parts",
      produce((parts: Record<string, Part[]>) => {
        delete parts[messageID]
      }),
    )
    // Also clear any stashed parts for this message. Without this, a
    // removed-before-hydrated message leaks parts in the stash and can
    // resurface them via getParts() after the message is gone.
    stash.remove(messageID)
  }

  return {
    handleMessagesLoaded,
    handleMessageCreated,
    handlePartUpdated,
    handlePartRemoved,
    handleMessageRemoved,
  }
}
