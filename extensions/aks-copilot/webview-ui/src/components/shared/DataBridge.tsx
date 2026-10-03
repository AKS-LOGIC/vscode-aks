import { Component, createMemo, createEffect, onMount, onCleanup } from "solid-js"
import { DataProvider } from "@aks-copilot/ui/context/data"
import { BoardNavigationProvider } from "@aks-copilot/ui/context/board-navigation"
import { useVSCode } from "../../context/vscode"
import { useServer } from "../../context/server"
import { useProvider } from "../../context/provider"
import { useSession } from "../../context/session"
import { useWorktreeMode } from "../../context/worktree-mode"
import { useDiffStyle } from "../../context/diff-style"
import { openSubagent } from "../chat/open-subagent"
import { dispatchAgentManagerEditPreview } from "../../utils/agent-manager-events"
import { createPlanOpener } from "../../utils/open-plan"
import type { PermissionFileDiff } from "../../types/messages"
import type { Message as SDKMessage, Part as SDKPart } from "@aks-copilot/sdk/v2"

/**
 * Bridge our session store to the DataProvider's expected Data shape.
 *
 * CRITICAL: `data` is a plain object with getters — NOT a createMemo wrapping
 * the whole shape. Wrapping the shape in a memo defeats Solid's fine-grained
 * reactivity: any single `store.parts[X]` mutation would re-run the outer
 * memo, producing a fresh POJO, which invalidates every downstream consumer
 * that reads `data.store.*`. By exposing the underlying Solid store directly
 * via getters, consumers subscribe to only the keys they read.
 */
export const DataBridge: Component<{ children: any }> = (props) => {
  const session = useSession()
  const vscode = useVSCode()
  const prov = useProvider()
  const server = useServer()
  const worktree = useWorktreeMode()
  const diffStyle = useDiffStyle()

  const sessionList = createMemo(
    () => session.sessions().map((s) => ({ ...s, id: s.id, role: "user" as const })) as unknown as any[],
  )

  const permissionsBySession = createMemo(() => {
    const grouped: Record<string, any[]> = {}
    for (const p of session.permissions()) {
      const sid = p.sessionID
      if (!sid) continue
      ;(grouped[sid] ??= []).push(p)
    }
    return grouped
  })

  const providerData = createMemo(() => ({
    all: new Map(Object.entries(prov.providers())),
    connected: prov.connected(),
    default: prov.defaults(),
  }))

  const data = {
    get session() {
      return sessionList()
    },
    get session_status() {
      return session.allStatusMap() as unknown as Record<string, any>
    },
    get session_diff() {
      return {} as Record<string, any[]>
    },
    get message() {
      return session.allMessages() as unknown as Record<string, SDKMessage[]>
    },
    get part() {
      return session.allParts() as unknown as Record<string, SDKPart[]>
    },
    get permission() {
      return permissionsBySession()
    },
    get question() {
      return {}
    },
    get provider() {
      return providerData() as unknown as any
    },
  }

  const respond = (input: { sessionID: string; permissionID: string; response: "once" | "always" | "reject" }) => {
    session.respondToPermission(input.permissionID, input.response, [], [])
  }

  const reply = (input: { requestID: string; answers: string[][] }) => {
    session.replyToQuestion(input.requestID, input.answers)
  }

  const reject = (input: { requestID: string }) => {
    session.rejectQuestion(input.requestID)
  }

  const openAgent = (id: string, title?: string) => {
    const parent = session.sessions().find((item) => item.id === id)?.parentID ?? session.currentSessionID()
    openSubagent({
      sessionID: id,
      title,
      parentSessionID: parent,
      worktree: !!worktree,
      post: vscode.postMessage,
    })
  }

  const open = (filePath: string, line?: number, column?: number, sessionID?: string) => {
    const event = new CustomEvent("kilo:open-file", {
      cancelable: true,
      detail: { filePath, line, column, sessionID },
    })
    if (!window.dispatchEvent(event)) return
    vscode.postMessage({ type: "openFile", filePath, line, column, sessionID })
  }

  const opener = createPlanOpener(session.currentSessionID, (plan) =>
    open(plan.path, undefined, undefined, plan.sessionID),
  )
  const unsubscribePlans = vscode.onMessage(opener.accept)
  createEffect(() => opener.flush(session.currentSessionID()))
  onCleanup(unsubscribePlans)

  const openDiff = (diff: PermissionFileDiff) => {
    if (worktree) {
      dispatchAgentManagerEditPreview({
        diff,
        sessionID: session.currentSessionID(),
        initialDiffStyle: diffStyle?.style() ?? "unified",
      })
      return
    }
    vscode.postMessage({ type: "openDiffVirtual", diff, initialDiffStyle: diffStyle?.style() ?? "unified" })
  }

  const openUrl = (url: string) => {
    vscode.postMessage({ type: "openExternal", url })
  }

  const openContent = (content: string, language?: string) => {
    vscode.postMessage({ type: "openContent", content, language })
  }

  // File existence validation for code span candidates
  const pending = new Map<string, (existing: string[]) => void>()
  const counter = { n: 0 }
  const validateFiles = (sessionID: string, paths: string[]): Promise<string[]> => {
    const id = `vf-${++counter.n}`
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (pending.has(id)) {
          pending.delete(id)
          // A timeout is not the same as "checked and none exist" — reject so
          // callers don't cache a false negative for real files on a slow
          // filesystem (see file-link-validator.ts).
          reject(new Error("validateFiles timed out"))
        }
      }, 3000)
      pending.set(id, (existing) => {
        clearTimeout(timer)
        resolve(existing)
      })
      vscode.postMessage({ type: "validateFiles", id, sessionID, paths })
    })
  }
  const handler = (event: MessageEvent) => {
    const msg = event.data
    if (msg?.type === "validateFilesResult" && msg.id) {
      const cb = pending.get(msg.id)
      if (cb) {
        pending.delete(msg.id)
        cb(msg.existing ?? [])
      }
    }
  }
  onMount(() => window.addEventListener("message", handler))
  onCleanup(() => window.removeEventListener("message", handler))

  const directory = () => {
    const dir = server.workspaceDirectory()
    if (!dir) return ""
    return dir.endsWith("/") || dir.endsWith("\\") ? dir : dir + "/"
  }

  return (
    <DataProvider
      data={data}
      directory={directory()}
      // @ts-expect-error — onPermissionRespond/onQuestion* are extension-specific props not yet in aks-copilot-ui's DataProvider types
      onPermissionRespond={respond}
      onQuestionReply={reply}
      onQuestionReject={reject}
      onOpenFile={open}
      onOpenDiff={openDiff}
      onOpenUrl={openUrl}
      onOpenContent={openContent}
      onValidateFiles={validateFiles}
      onNavigateToSession={(id) => session.selectSession(id)}
    >
      <BoardNavigationProvider open={openAgent}>{props.children}</BoardNavigationProvider>
    </DataProvider>
  )
}
