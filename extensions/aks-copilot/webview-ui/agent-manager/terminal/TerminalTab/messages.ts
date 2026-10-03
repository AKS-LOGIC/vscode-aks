import type { Terminal } from "@xterm/xterm"
import type { useVSCode } from "../../../src/context/vscode"
import { formatReviewCommentsMarkdown } from "../../../src/utils/review-comment-markdown"
import type { TerminalTabProps } from "./props"

type VSCode = ReturnType<typeof useVSCode>

export interface MessagesDeps {
  props: TerminalTabProps
  vscode: VSCode
  term: Terminal
  open: (url: string) => void
  markUser: () => void
  fitNow: () => void
  scheduleRepaint: (focus?: boolean) => void
  hasSocket: () => boolean
  resetRestart: () => void
}

/** Extension-host messages that affect this terminal's font, layout, or socket. */
export function createMessages(deps: MessagesDeps) {
  const unsubscribe = deps.vscode.onMessage((message) => {
    if (message.type === "appendReviewCommentsToTerminal") {
      if (message.targetTerminalId !== deps.props.terminalId) return
      const comments = message.comments
      if (!Array.isArray(comments) || comments.length === 0) return
      deps.markUser()
      deps.term.paste(`${formatReviewCommentsMarkdown(comments)}\n`)
      return
    }

    if (message.type === "agentManager.terminal.restarted") {
      if (message.terminalId === deps.props.terminalId) deps.open(message.wsUrl)
      return
    }

    if (message.type === "agentManager.terminal.created") {
      if (message.terminalId === deps.props.terminalId && !deps.hasSocket()) {
        deps.term.options.fontFamily = message.font.fontFamily
        deps.term.options.fontSize = message.font.fontSize
        // Optimistic side terminals can fit before their backend PTY exists;
        // force the first resize again once the created response arrives.
        deps.fitNow()
        deps.scheduleRepaint()
        deps.open(message.wsUrl)
      }
      return
    }

    if (message.type === "agentManager.terminal.error" && message.terminalId === deps.props.terminalId) {
      deps.resetRestart()
      return
    }

    if (message.type === "agentManager.terminal.fontChanged") {
      deps.term.options.fontFamily = message.font.fontFamily
      deps.term.options.fontSize = message.font.fontSize
      deps.scheduleRepaint()
      return
    }

    // fontSizeChanged/ready control the aks_copilot chat UI font — do not apply
    // them to the terminal, which has its own independent font settings.
    // Keep the repaint for any downstream layout side-effects.
    const size =
      message.type === "fontSizeChanged" ? message.fontSize : message.type === "ready" ? message.fontSize : undefined
    if (size === undefined) return
    deps.scheduleRepaint()
  })

  return { dispose: unsubscribe }
}
