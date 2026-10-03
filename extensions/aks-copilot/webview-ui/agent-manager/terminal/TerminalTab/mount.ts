import { createEffect, onCleanup } from "solid-js"
import { Terminal } from "@xterm/xterm"
import { FitAddon } from "@xterm/addon-fit"
import { WebLinksAddon } from "@xterm/addon-web-links"
import { ClipboardAddon } from "@xterm/addon-clipboard"
import { UnicodeGraphemesAddon } from "@xterm/addon-unicode-graphemes"
import "@xterm/xterm/css/xterm.css"
import type { useVSCode } from "../../../src/context/vscode"
import type { useLanguage } from "../../../src/context/language"
import { createWriteBatcher } from "../replay"
import { registerTerminalOutput, unregisterTerminalOutput } from "../output"
import type { TerminalTabProps } from "./props"
import { isAgentManagerShortcut, observeTerminalTheme, readTheme } from "./theme"
import { createResize } from "./resize"
import { createRepaint } from "./repaint"
import { createTerminalSocket } from "./socket"
import { createMessages } from "./messages"

type VSCode = ReturnType<typeof useVSCode>
type Translate = ReturnType<typeof useLanguage>["t"]

export interface MountOptions {
  props: TerminalTabProps
  vscode: VSCode
  t: Translate
  host: HTMLDivElement
}

const HOST_EVENTS = ["input", "paste", "compositionend", "mousedown", "wheel"]

/**
 * Mount an xterm terminal into `host` and open the PTY socket. Called once
 * from `onMount`; every teardown is registered through `onCleanup`.
 */
export function setupTerminal(options: MountOptions) {
  const { props, vscode, t, host } = options
  /** Single logger so every error path surfaces in the webview DevTools
   *  console with a consistent prefix. */
  const log = (...args: unknown[]) => console.warn(`[aks-copilot New][XTerm][${props.terminalId}]`, ...args)

  const term = new Terminal({
    // PTY output already contains terminal line endings. Converting LF to
    // CRLF here corrupts raw PTY output and is especially visible when a
    // narrow terminal wraps and redraws the prompt.
    convertEol: false,
    cursorBlink: true,
    cursorInactiveStyle: "outline",
    fontFamily: props.font.fontFamily,
    fontSize: props.font.fontSize,
    scrollback: 5000,
    theme: readTheme(),
    allowProposedApi: true,
  })
  const fit = new FitAddon()
  term.loadAddon(fit)
  term.open(host)
  // Keep xterm's DOM renderer. Every mounted WebGL addon owns a scarce
  // browser context, including when xterm pauses an off-screen terminal.
  // Chromium can evict a live renderer once enough Agent Manager terminals
  // exist, and xterm 6.0's WebGL addon also has unresolved shared-atlas
  // corruption. Frame batching removes the per-message render churn
  // without making terminal correctness depend on GPU resources.
  registerTerminalOutput(props.terminalId, () => {
    const buffer = term.buffer.active
    return Array.from({ length: buffer.length }, (_, index) => buffer.getLine(index)?.translateToString(true) ?? "").join(
      "\n",
    )
  })
  // Unicode width must be configured before the first PTY bytes are parsed.
  // Loading it later can leave already-wrapped graphemes with stale cell
  // widths, which moves the cursor in narrow terminals.
  term.loadAddon(new UnicodeGraphemesAddon())
  term.unicode.activeVersion = "15-graphemes"

  // Pass Agent Manager hotkeys through to the parent key handler so
  // ⌘T / ⌘W / terminal cycling / ⌘⌥← still work while focused.
  term.attachCustomKeyEventHandler((event) => {
    const prompt =
      (event.metaKey || event.ctrlKey) && event.shiftKey && !event.altKey && event.key.toLowerCase() === "m"
    if (prompt) {
      if (event.type === "keydown") props.onFocusPrompt?.()
      return false
    }
    return !isAgentManagerShortcut(event)
  })

  // Track DOM focus so the state layer knows which terminal holds the
  // cursor (drives Cmd+W targeting). focusout is ignored when focus
  // moves within the same host (xterm shuffles inner nodes).
  const reportFocus = () => props.onFocusChange?.(host.contains(document.activeElement))
  const onFocusIn = () => queueMicrotask(reportFocus)
  const onFocusOut = (event: FocusEvent) => {
    if (event.relatedTarget instanceof Node && host.contains(event.relatedTarget)) return
    queueMicrotask(reportFocus)
  }
  host.addEventListener("focusin", onFocusIn)
  host.addEventListener("focusout", onFocusOut)

  // OSC 0/1/2 window-title sequences → tab label.
  const disposeTitle = term.onTitleChange((title) => props.onTitleChange?.(title))

  const resize = createResize({ host, term, fit, vscode, props, log })
  const repaint = createRepaint({
    host,
    term,
    fit,
    active: () => props.active,
    focusSerial: () => props.focusSerial,
    focusOnActivate: () => props.focusOnActivate,
    syncSize: resize.syncSize,
    isSynced: resize.isSynced,
    log,
  })
  const batcher = createWriteBatcher((data, callback) => term.write(data, callback))
  const socket = createTerminalSocket({
    term,
    props,
    postMessage: vscode.postMessage,
    t,
    write: (data, callback) => batcher.write(data, callback),
    log,
  })
  const messages = createMessages({
    props,
    vscode,
    term,
    open: socket.open,
    markUser: socket.markUser,
    fitNow: resize.fitNow,
    scheduleRepaint: repaint.scheduleRepaint,
    hasSocket: socket.hasSocket,
    resetRestart: socket.resetRestart,
  })
  const disposeTheme = observeTerminalTheme(term)
  const disposeKey = term.onKey(socket.markUser)
  for (const event of HOST_EVENTS) {
    host.addEventListener(event, socket.markUser, true)
  }
  const disposeData = term.onData(socket.send)
  const disposeBinary = term.onBinary(socket.send)

  let closed = false
  let frame: number | undefined
  let deferred: number | undefined
  // These addons are not needed to paint the initial prompt. Defer them
  // until after the first frame so their startup work does not delay the
  // shell connection.
  const loadAddons = () => {
    if (closed) return
    // Clickable URLs in terminal output (Cmd/Ctrl+click to open).
    // WebLinksAddon's default handler calls `window.open`, which VS Code
    // webviews intercept and silently drop, so post an explicit message.
    term.loadAddon(
      new WebLinksAddon((_event, url) => {
        vscode.postMessage({ type: "openExternal", url })
      }),
    )
    // OSC 52 clipboard support for shell programs such as tmux and neovim.
    term.loadAddon(new ClipboardAddon())
    term.refresh(0, Math.max(0, term.rows - 1))
  }

  createEffect(() => {
    props.status?.()
    socket.noteFailure()
  })

  // Wait for the first committed layout before attaching the socket. This
  // prevents the shell from emitting its first prompt at xterm's default
  // 80 columns, which is most visible in a narrow side panel.
  frame = requestAnimationFrame(() => {
    frame = undefined
    if (closed) return
    resize.fitNow()
    socket.open(props.wsUrl)
    deferred = requestAnimationFrame(() => {
      deferred = undefined
      loadAddons()
    })
  })

  onCleanup(() => {
    closed = true
    if (frame !== undefined) cancelAnimationFrame(frame)
    if (deferred !== undefined) cancelAnimationFrame(deferred)
    socket.dispose()
    batcher.cancel()
    unregisterTerminalOutput(props.terminalId)
    host.removeEventListener("focusin", onFocusIn)
    host.removeEventListener("focusout", onFocusOut)
    for (const event of HOST_EVENTS) {
      host.removeEventListener(event, socket.markUser, true)
    }
    disposeKey.dispose()
    disposeData.dispose()
    disposeBinary.dispose()
    messages.dispose()
    disposeTheme()
    resize.dispose()
    repaint.dispose()
    disposeTitle.dispose()
    term.dispose()
  })
}
