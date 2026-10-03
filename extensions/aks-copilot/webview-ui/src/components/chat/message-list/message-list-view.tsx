/** @jsxImportSource solid-js */

/**
 * Render tree for MessageList. All state and behavior live in the
 * message-list/ hooks; this component only wires them to the DOM.
 */

import { For, Show, onCleanup, type Accessor, type Component } from "solid-js"
import { IconButton } from "@aks-copilot/ui/icon-button"
import { Spinner } from "@aks-copilot/ui/spinner"
import { Virtualizer, type VirtualizerHandle } from "virtua/solid"
import type { CacheSnapshot } from "virtua"
import { useSession } from "../../../context/session"
import { useVSCode } from "../../../context/vscode"
import { useLanguage } from "../../../context/language"
import type { TranscriptPartition } from "../../../context/transcript-rows"
import { WelcomeEmptyState } from "../WelcomeEmptyState"
import { TranscriptRowView } from "../TranscriptRow"
import { RevertBanner } from "../RevertBanner"
import { AccountSwitcher } from "../../shared/AccountSwitcher"
import { aks_copilot_notifications } from "../aks-copilot-notifications"
import { TurnOutcome } from "../../shared/TurnOutcome"
import { QuestionDock } from "../QuestionDock"
import { SuggestBar } from "../SuggestBar"
import { PromptRail } from "../PromptRail"
import type { PromptRailEntry, PromptRailItem } from "../prompt-rail"
import { VirtualBox } from "./message-list-row"
import type { MessageListProps } from "./types"

interface AutoScrollLike {
  contentRef: (el: HTMLElement) => void
  pause: () => void
  resume: () => void
  userScrolled: Accessor<boolean>
}

export interface MessageListModel {
  announcement: Accessor<string>
  isEmpty: Accessor<boolean>
  introduction: Accessor<boolean | undefined>
  setScrollRef: (el: HTMLElement | undefined) => void
  handleScroll: () => void
  save: (id: string | undefined, handle?: VirtualizerHandle) => void
  setVirtualizer: (handle: VirtualizerHandle | undefined) => void
  virtualizer: Accessor<VirtualizerHandle | undefined>
  scrollEl: Accessor<HTMLElement | undefined>
  setSyncing: (value: boolean) => void
  instance: Accessor<string | undefined>
  keys: Accessor<string[]>
  measurement: Accessor<CacheSnapshot | undefined>
  partition: Accessor<TranscriptPartition>
  tail: Accessor<string[]>
  entries: Accessor<PromptRailEntry[]>
  items: Accessor<PromptRailItem[]>
  railActiveKey: Accessor<string | undefined>
  activeKey: Accessor<string | undefined>
  jump: (key: string) => void
  first: () => void
  height: Accessor<number>
  seeking: Accessor<boolean>
  autoScroll: AutoScrollLike
  Row: Component<{ id: string }>
}

export function MessageListView(props: { list: MessageListProps; model: MessageListModel }) {
  const session = useSession()
  const vscode = useVSCode()
  const language = useLanguage()
  const m = props.model
  const p = props.list

  return (
    <div class="message-list-container" classList={{ "am-intro-layout": m.introduction() }}>
      <Show when={p.announce === false}>
        <div class="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {m.announcement()}
        </div>
      </Show>
      <Show when={m.isEmpty()}>
        <div class="welcome-header" data-slot="welcome-header">
          <AccountSwitcher class="account-switcher-welcome" />
          <Show when={!p.introduction || p.readonly}>
            <aks_copilot_notifications sessionID={p.sessionID} />
          </Show>
        </div>
      </Show>
      <div
        ref={m.setScrollRef}
        onScroll={m.handleScroll}
        class="message-list"
        data-slot="message-list"
        role={p.announce === false ? undefined : "log"}
        aria-live={p.announce === false ? undefined : "polite"}
        aria-busy={p.announce === false && session.status() !== "idle" ? "true" : undefined}
      >
        <div
          ref={m.autoScroll.contentRef}
          data-slot="message-list-content"
          class={m.isEmpty() ? "message-list-content-empty" : "message-list-content"}
        >
          <Show when={session.loading()}>
            <div class="message-list-loading" role="status">
              <Spinner />
              <span>{language.t("session.messages.loading")}</span>
            </div>
          </Show>
          <Show when={m.isEmpty() && p.readonly}>
            <div class="message-list-empty">
              <p class="aks-copilot-about-text">{language.t("session.messages.initializing")}</p>
            </div>
          </Show>
          <Show when={m.isEmpty() && !p.readonly}>
            {p.emptyState ? (
              p.emptyState()
            ) : (
              <WelcomeEmptyState onSelectSession={p.onSelectSession} onShowHistory={p.onShowHistory} />
            )}
          </Show>
          <Show when={!session.loading() && !m.isEmpty()}>
            <Show when={session.loadingOlderMessages()}>
              <div class="message-list-page-loader" role="status">
                <Spinner />
                <span>{language.t("session.messages.loadingEarlier")}</span>
              </div>
            </Show>
            <Show when={session.hasOlderMessages() && !session.loadingOlderMessages()}>
              <button class="message-list-load-older" onClick={() => session.loadOlderMessages()}>
                {language.t("session.messages.loadEarlier")}
              </button>
            </Show>
            <Show when={m.partition().virtual.length > 0 || m.partition().direct.length > 0}>
              <div
                class="message-list-turns"
                data-loaded-messages={session.messages().length}
                data-row-count={m.partition().virtual.length}
                data-direct-count={m.partition().direct.length}
                data-queued-count={m.partition().queued.length}
              >
                <Show when={m.instance()} keyed>
                  {(id) => {
                    let handle: VirtualizerHandle | undefined
                    // The old instance is gone before the switch effect runs,
                    // so persist its sizes and position from its own handle.
                    onCleanup(() => m.save(id, handle))
                    const ref = (next?: VirtualizerHandle) => {
                      if (next) handle = next
                      m.setVirtualizer(next)
                      const el = m.scrollEl()
                      if (!next || !el) return
                      // A new instance starts at offset 0. If the scroller is
                      // already elsewhere and does not move again, no scroll
                      // event would sync it, so report the position once.
                      queueMicrotask(() => {
                        if (m.virtualizer() !== next || Math.abs(el.scrollTop - next.scrollOffset) < 1) return
                        m.setSyncing(true)
                        el.dispatchEvent(new Event("scroll"))
                        m.setSyncing(false)
                      })
                    }
                    return (
                      <Virtualizer
                        ref={ref}
                        as={VirtualBox}
                        data={m.keys()}
                        scrollRef={m.scrollEl()}
                        shift={session.messageMutation() === "prepend"}
                        cache={m.measurement()}
                        bufferSize={520}
                        itemSize={260}
                      >
                        {(key) => <m.Row id={key} />}
                      </Virtualizer>
                    )
                  }}
                </Show>
                <For each={m.tail()}>{(key) => <m.Row id={key} />}</For>
              </div>
            </Show>
            <Show when={session.revert()}>
              <RevertBanner />
            </Show>
            <For each={m.partition().queued}>
              {(row) => (
                <TranscriptRowView
                  row={row}
                  onSelectSession={p.onSelectSession}
                  isSessionOpen={p.isSessionOpen}
                  onEditMessage={p.onEditMessage}
                  queuedDisabled={p.queuedDisabled}
                  editDisabled={p.editDisabled}
                  activeSearch={m.activeKey() === row.key}
                  readonly={p.readonly}
                  interactivePrompts={p.interactivePrompts}
                />
              )}
            </For>
            <TurnOutcome />
            <Show when={p.interactivePrompts !== false}>
              <For each={p.questions?.()}>{(req) => <QuestionDock request={req} />}</For>
              <For each={p.suggestions?.()}>{(req) => <SuggestBar request={req} />}</For>
            </Show>
          </Show>
        </div>
      </div>

      <PromptRail
        // Editor tabs and Agent Manager have no sidebar edge signal. Keep their rail on the physical right in RTL too.
        side={vscode.sidebarSide() ?? "right"}
        entries={m.entries}
        items={m.items}
        active={() => m.railActiveKey()}
        onSelect={(item: PromptRailItem) => m.jump(item.key)}
        onFirst={m.first}
        onLatest={() => {
          const item = m.items().at(-1)
          if (item) m.jump(item.key)
        }}
        onLoadOlder={() => session.loadOlderMessages()}
        onWheel={(deltaY: number) => {
          const el = m.scrollEl()
          if (!el) return
          if (deltaY < 0 && el.scrollHeight - el.clientHeight > 1) m.autoScroll.pause()
          el.scrollTop += deltaY
        }}
        height={m.height}
        hasOlder={session.hasOlderMessages}
        loadingOlder={session.loadingOlderMessages}
        prepending={() => session.messageMutation() === "prepend"}
        seeking={m.seeking}
      />

      <Show when={!m.introduction() && m.autoScroll.userScrolled()}>
        <IconButton
          icon="arrow-down-to-line"
          variant="ghost"
          size="small"
          class="scroll-to-bottom-button"
          onClick={() => m.autoScroll.resume()}
          aria-label={language.t("session.messages.scrollToBottom")}
        />
      </Show>
    </div>
  )
}
