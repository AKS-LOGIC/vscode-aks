import { Show, createEffect, createMemo, createSignal, on, onCleanup, type Component, type JSX } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { Dialog } from "@aks-copilot/ui/dialog"
import { IconButton } from "@aks-copilot/ui/icon-button"
import { Tooltip } from "@aks-copilot/ui/tooltip"
import { Spinner } from "@aks-copilot/ui/spinner"
import { useDialog } from "@aks-copilot/ui/context/dialog"
import { useBoardNavigation } from "@aks-copilot/ui/context/board-navigation"
import { useConfig } from "../../context/config"
import { useLanguage } from "../../context/language"
import { useSession } from "../../context/session"
import { useVSCode } from "../../context/vscode"
import { createBoardView } from "./swarm-board/board-dialog"
import type { SessionBoard } from "../../types/messages"

function merge(previous: SessionBoard | undefined, next: SessionBoard, before?: string) {
  if (!previous || !before) return next
  const known = new Set(previous.messages.map((item) => item.id))
  const added = next.messages.filter((item) => !known.has(item.id))
  return {
    ...next,
    revision: previous.revision,
    hasMore: next.hasMore && added.length > 0 && next.cursor !== before,
    messages: [...added, ...previous.messages],
  }
}

export const SwarmBoard: Component<{ readonly?: boolean; projectId?: string }> = (props) => {
  const session = useSession()
  const config = useConfig()
  const language = useLanguage()
  const vscode = useVSCode()
  const dialog = useDialog()
  const navigate = useBoardNavigation()
  const [open, setOpen] = createSignal(false)
  const [board, setBoard] = createSignal<SessionBoard>()
  const [error, setError] = createSignal<string>()
  const [pending, setPending] = createSignal<{
    requestID: string
    sessionID: string
    projectId?: string
    scope: string
    before?: string
    confirmation?: string
  }>()
  let jobs = ""
  let layer: string | undefined
  const present = () => !!board()?.messages.length
  const scope = createMemo(() => JSON.stringify([session.currentSessionID(), props.projectId]))
  const allowed = createMemo(() => {
    const current = session.currentSession()
    return (
      !!current &&
      !props.readonly &&
      !current.parentID &&
      current.id === session.currentSessionID() &&
      !current.id.startsWith("cloud:") &&
      (config.config().shared_agent_board ?? true)
    )
  })

  const request = (
    before?: string,
    target?: { scope: string; sessionID: string; projectId?: string; revision: number },
    limit = 50,
  ) => {
    const sessionID = target?.sessionID ?? session.currentSessionID()
    if (!sessionID || !allowed() || pending() || (target && target.scope !== scope())) return
    const base = { sessionID, projectId: target?.projectId ?? props.projectId, requestID: crypto.randomUUID() }
    setPending({ ...base, scope: scope(), before, confirmation: target ? dialog.active?.id : undefined })
    setError(undefined)
    vscode.postMessage(
      target
        ? { type: "resetSessionBoard", ...base, revision: target.revision }
        : { type: "requestSessionBoard", ...base, before, limit },
    )
  }

  const check = () => {
    if (vscode.active() && !present()) request(undefined, undefined, 1)
  }

  onCleanup(
    vscode.onMessage((message) => {
      if (
        message.type === "backgroundJobsLoaded" &&
        message.sessionID === session.currentSessionID() &&
        !message.error
      ) {
        const next = message.jobs.map((job) => `${job.id}:${job.status}`).join()
        if (next !== jobs || message.jobs.some((job) => job.status === "running")) check()
        jobs = next
      }
      if (message.type === "sessionUpdated" && message.session.id === session.currentSessionID()) check()
      if (message.type !== "sessionBoardLoaded") return
      const expected = pending()
      if (
        !expected ||
        expected.scope !== scope() ||
        expected.requestID !== message.requestID ||
        expected.sessionID !== message.sessionID
      )
        return
      if (expected.projectId !== undefined && expected.projectId !== message.projectId) return
      setPending(undefined)
      if (message.error || !message.board || message.board.ownerSessionID !== expected.sessionID) {
        setError(language.t("task.swarm.failed"))
        return
      }
      setBoard(merge(board(), message.board, expected.before))
      if (dialog.active?.id === expected.confirmation) dialog.close()
    }),
  )
  createEffect(
    on(
      scope,
      () => {
        setOpen(false)
        setBoard(undefined)
        setPending(undefined)
        setError(undefined)
        jobs = ""
        check()
      },
      { defer: true },
    ),
  )

  createEffect(on([scope, allowed, vscode.active], check))

  createEffect(() => {
    if (!allowed() || !present() || !vscode.active()) setOpen(false)
  })

  const show = (content: () => JSX.Element) => {
    const current = scope()
    const valid = () => current === scope() && allowed() && present() && vscode.active()
    void dialog
      .show(
        () => {
          setOpen(true)
          onCleanup(() => setOpen(false))
          createEffect(() => {
            const ready = valid()
            if (!ready && dialog.active?.id === layer) dialog.close()
          })
          return content()
        },
        () => setOpen(false),
      )
      .then(() => {
        layer = dialog.active?.id
        if (!valid()) dialog.close()
      })
  }
  onCleanup(() => {
    if (layer && dialog.active?.id === layer) dialog.close()
  })

  const reset = () => {
    const current = board()
    const sessionID = session.currentSessionID()
    if (!current || !sessionID || pending()) return
    const target = { scope: scope(), sessionID, projectId: props.projectId, revision: current.revision }
    setError(undefined)
    show(() => {
      return (
        <Dialog title={language.t("task.swarm.resetTitle")} fit>
          <div class="dialog-confirm-body">
            <p>{language.t("task.swarm.resetDescription")}</p>
            <Show when={error()}>{(message) => <p role="alert">{message()}</p>}</Show>
            <div class="dialog-confirm-actions">
              <Button variant="ghost" onClick={() => dialog.close()}>
                {language.t("common.cancel")}
              </Button>
              <Button
                variant="primary"
                disabled={!!pending()}
                onClick={() => {
                  if (error()) return view()
                  request(undefined, target)
                }}
              >
                <Show when={pending()}>
                  <Spinner />
                </Show>
                {language.t(error() ? "task.swarm.refresh" : "task.swarm.reset")}
              </Button>
            </div>
          </div>
        </Dialog>
      )
    })
  }

  const openAgent = (id: string, title?: string) => {
    dialog.close()
    navigate?.(id, title)
  }

  const view = createBoardView({ open, board, pending, error, language, request, show, reset, openAgent, dialog })

  return (
    <Show when={allowed() && present()}>
      <Tooltip value={language.t("task.swarm.title")} placement="bottom" inactive={open()}>
        <IconButton
          icon="speech-bubble"
          variant="ghost"
          size="small"
          aria-label={language.t("task.swarm.title")}
          onClick={view}
        />
      </Tooltip>
    </Show>
  )
}
