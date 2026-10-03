/** @jsxImportSource solid-js */

/**
 * Row rendering for MessageList. VirtualBox is the Virtua container; the row
 * factory wires a stable key to the handoff cache and TranscriptRowView.
 */

import { createMemo, type Accessor, type Component, type JSX } from "solid-js"
import type { TranscriptRow } from "../../../context/transcript-rows"
import type { TimelineHighlight } from "../../../utils/timeline/highlight"
import type { createRowHandoff } from "../transcript-row-handoff"
import { TranscriptRowView } from "../TranscriptRow"
import type { MessageListProps } from "./types"

/**
 * Container for Virtua rows. Virtua sizes it from cached row heights and places
 * rows absolutely inside it. A row that mounts taller than its cached height
 * overflows the container and grows the scroller. The bottom pin then scrolls
 * the row out of range, and the row unmounts before Virtua measures it. The
 * scroller shrinks, the row comes back into range, and this repeats every
 * frame. The container clips vertically (see chat-layout.css), so only
 * measured sizes set the scroll height.
 */
export const VirtualBox: Component<{
  ref?: HTMLDivElement | ((el: HTMLDivElement) => void)
  style?: JSX.CSSProperties
  children?: JSX.Element
}> = (box) => (
  <div ref={box.ref} style={box.style} data-slot="message-list-virtual">
    {box.children}
  </div>
)

export function createMessageRow(deps: {
  handoff: ReturnType<typeof createRowHandoff>
  lookup: Accessor<Map<string, TranscriptRow>>
  indexes: Accessor<Map<string, number>>
  highlight: Accessor<TimelineHighlight | undefined>
  activeKey: Accessor<string | undefined>
  props: MessageListProps
}): Component<{ id: string }> {
  const Row: Component<{ id: string }> = (entry) => {
    const key = entry.id
    const initial: TranscriptRow = deps.lookup().get(key)!
    return deps.handoff(`${initial.message.sessionID}:${key}`, () => {
      // A removed row can outlive its map entry until the handoff cleanup.
      const row = createMemo<TranscriptRow>((prev) => deps.lookup().get(key) ?? prev, initial)
      return (
        <TranscriptRowView
          row={row()}
          index={deps.indexes().get(key)}
          onSelectSession={deps.props.onSelectSession}
          isSessionOpen={deps.props.isSessionOpen}
          onForkMessage={deps.props.onForkMessage}
          onEditMessage={deps.props.onEditMessage}
          queuedDisabled={deps.props.queuedDisabled}
          editDisabled={deps.props.editDisabled}
          highlight={deps.highlight}
          activeSearch={deps.activeKey() === key}
          readonly={deps.props.readonly}
          interactivePrompts={deps.props.interactivePrompts}
        />
      ) as HTMLElement
    })
  }
  return Row
}
