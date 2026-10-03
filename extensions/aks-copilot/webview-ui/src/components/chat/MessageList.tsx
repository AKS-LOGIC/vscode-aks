/** @jsxImportSource solid-js */

/**
 * MessageList component
 * Scrollable turn-based message list with virtualization.
 * Shows recent sessions in the empty state for quick resumption.
 *
 * Behavior is decomposed into message-list/ hooks; this module wires them
 * together and delegates rendering to MessageListView.
 */

import { createEffect, createSignal, onCleanup, type Component } from "solid-js"
import type { VirtualizerHandle } from "virtua/solid"
import { createAutoScroll } from "@aks-copilot/ui/hooks"
import { useSession } from "../../context/session"
import { useServer } from "../../context/server"
import { useLanguage } from "../../context/language"
import { createRowHandoff } from "./transcript-row-handoff"
import { useMessageRows } from "./message-list/use-message-rows"
import { useMessageTranscript } from "./message-list/use-message-transcript"
import { useMessageRestore } from "./message-list/use-message-restore"
import { useMessageSearch } from "./message-list/use-message-search"
import { useMessageJump } from "./message-list/use-message-jump"
import { useMessageRail } from "./message-list/use-message-rail"
import { createMessageRow } from "./message-list/message-list-row"
import { MessageListView } from "./message-list/message-list-view"
import type { MessageListProps } from "./message-list/types"

export type { MessageListProps } from "./message-list/types"

export const MessageList: Component<MessageListProps> = (props) => {
  const session = useSession()
  const server = useServer()
  const language = useLanguage()

  const autoScroll = createAutoScroll({
    working: () => session.status() !== "idle",
  })
  props.onScrollToBottomReady?.(() => autoScroll.resume())
  onCleanup(() => props.onScrollToBottomReady?.(undefined))
  const [announcement, setAnnouncement] = createSignal("")
  createEffect(
    (prev: { sid?: string; working: boolean }) => {
      const sid = session.currentSessionID()
      const working = session.status() !== "idle"
      if (working && (!prev.working || prev.sid !== sid)) setAnnouncement(language.t("session.status.working"))
      if (!working && prev.working && prev.sid === sid) {
        setAnnouncement(language.t("settings.agentBehaviour.editMode.save"))
      }
      return { sid, working }
    },
    { sid: undefined, working: false },
  )

  // Explicit output-producing actions resume auto-scroll before appending.
  const onResumeAutoScroll = () => autoScroll.resume()
  window.addEventListener("resumeAutoScroll", onResumeAutoScroll)
  onCleanup(() => window.removeEventListener("resumeAutoScroll", onResumeAutoScroll))

  let loaded = false
  createEffect(() => {
    if (!loaded && server.isConnected() && session.sessions().length === 0) {
      loaded = true
      session.loadSessions()
    }
  })

  const [scrollEl, setScrollEl] = createSignal<HTMLElement>()
  const [virtualizer, setVirtualizer] = createSignal<VirtualizerHandle>()

  const { turns, isEmpty, introduction, activeUserID, rows } = useMessageRows(session, {
    readonly: () => props.readonly,
    introduction: () => props.introduction,
  })
  const transcript = useMessageTranscript({ session, autoScroll, rows, activeUserID, virtualizer })

  const restore = useMessageRestore({
    session,
    autoScroll,
    keys: transcript.keys,
    fingerprint: transcript.fingerprint,
    introduction,
    turns,
    partition: transcript.partition,
    scrollEl,
    setScrollEl,
    virtualizer,
    setVirtualizer,
  })

  const search = useMessageSearch({
    session,
    rows,
    scrollEl,
    virtualizer,
    indexes: transcript.indexes,
    autoScroll,
  })

  const { jump } = useMessageJump({
    session,
    rows,
    virtualizer,
    indexes: transcript.indexes,
    scrollEl,
    autoScroll,
  })

  const rail = useMessageRail({
    session,
    rows,
    partition: transcript.partition,
    virtualizer,
    scrollEl,
    height: restore.height,
    jump,
  })

  const handleScroll = () => {
    restore.handleScroll()
    rail.scheduleActive()
    if (search.search.active()) search.scheduleHighlight()
  }

  const handoff = createRowHandoff()
  // Virtua keeps measured sizes by index, not by key. Give each session its
  // own instance so rows never inherit another session's sizes, which left
  // blank gaps above the last message until the user scrolled.
  const Row = createMessageRow({
    handoff,
    lookup: transcript.lookup,
    indexes: transcript.indexes,
    highlight: rail.highlight,
    activeKey: search.activeKey,
    props,
  })

  return (
    <MessageListView
      list={props}
      model={{
        announcement,
        isEmpty,
        introduction,
        setScrollRef: restore.setScrollRef,
        handleScroll,
        save: restore.save,
        setVirtualizer,
        virtualizer,
        scrollEl,
        setSyncing: restore.setSyncing,
        instance: restore.instance,
        keys: transcript.keys,
        measurement: restore.measurement,
        partition: transcript.partition,
        tail: transcript.tail,
        entries: rail.entries,
        items: rail.items,
        railActiveKey: rail.railActiveKey,
        activeKey: search.activeKey,
        jump,
        first: rail.first,
        height: restore.height,
        seeking: rail.seeking,
        autoScroll,
        Row,
      }}
    />
  )
}
