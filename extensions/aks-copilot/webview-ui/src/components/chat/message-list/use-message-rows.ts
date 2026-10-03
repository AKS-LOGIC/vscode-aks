/**
 * Turn/message derivation for MessageList. Owns the session-authored turns,
 * the empty/introduction flags, and the flattened transcript rows.
 */

import { createMemo, type Accessor } from "solid-js"
import type { SessionContextValue } from "../../../context/session-types"
import {
  activeUserMessageID as getActiveUserMessageID,
  messageTurns,
  queuedUserMessageIDs,
  stableMessageTurns,
  type MessageTurn,
} from "../../../context/session-queue"
import { transcriptRows, type TranscriptRow } from "../../../context/transcript-rows"

export function useMessageRows(
  session: SessionContextValue,
  opts: { readonly: Accessor<boolean | undefined>; introduction: Accessor<boolean | undefined> },
) {
  const revert = () => session.revert() ?? undefined
  const turns = createMemo((prev: MessageTurn[] | undefined) =>
    stableMessageTurns(
      messageTurns(session.messages(), revert(), (msg) => session.getParts(msg.id)),
      prev,
    ),
  )
  const isEmpty = () => turns().length === 0 && !session.loading() && !revert()
  const introduction = createMemo(() => isEmpty() && !opts.readonly() && opts.introduction())

  const activeUserID = createMemo(() =>
    getActiveUserMessageID(
      session.messages(),
      session.statusInfo(),
      (msg) => session.getParts(msg.id),
      session.submitting(),
    ),
  )
  const queuedIDs = createMemo(
    () =>
      new Set(
        queuedUserMessageIDs(
          session.messages(),
          session.statusInfo(),
          (msg) => session.getParts(msg.id),
          session.submitting(),
        ),
      ),
  )
  const rows = createMemo((prev: TranscriptRow[] | undefined) => {
    const active = activeUserID()
    return transcriptRows(
      turns(),
      (msg) => session.getParts(msg),
      {
        queued: queuedIDs(),
        live: new Set(active ? [active] : []),
        hidden: session.isErrorHidden,
        revert: revert(),
      },
      prev,
    )
  })

  return { revert, turns, isEmpty, introduction, activeUserID, queuedIDs, rows }
}
