import type { Terminal } from "@xterm/xterm"

/** How long the ResizeObserver waits after the last size change before
 *  it posts a `resize` message upstream to the backend PTY. Short
 *  enough to feel live while a user drags the panel divider, long
 *  enough to not flood the extension host with messages on every
 *  sub-frame layout change. 100 ms is a starting point — if we ever
 *  observe laggy resizes on slower machines we can bump it without
 *  touching anything else. The fit itself happens synchronously on
 *  every observation, so the visible terminal is never stale; only
 *  the backend dimension sync is debounced. */
export const RESIZE_DEBOUNCE_MS = 100

/** Resolve a VS Code CSS custom property to a concrete color string.
 *
 *  xterm's `theme` option is forwarded to its renderer and doesn't parse
 *  `var(--…)` strings, so we read the resolved value from the computed
 *  style and fall back to a hard-coded default only if the variable is
 *  undefined (e.g. the first render before VS Code has pushed its theme
 *  tokens, or a theme that doesn't define the full ANSI palette). */
function cssVar(name: string, fallback: string): string {
  if (typeof window === "undefined") return fallback
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

/**
 * Build the xterm theme object from VS Code's live theme tokens.
 *
 * VS Code exposes its current theme to webviews as CSS custom properties
 * on the root element — the same `--vscode-terminal-*` variables the
 * built-in integrated terminal uses. When the user switches themes, VS
 * Code updates these variables in place rather than emitting an event,
 * so we re-read them whenever the host document's class list changes —
 * that's the signal VS Code uses to flip `vscode-light` ↔ `vscode-dark`
 * / `vscode-high-contrast`.
 *
 * Driven by a MutationObserver because VS Code is the source of truth here
 * rather than a Solid theme signal.
 */
export function readTheme() {
  return {
    background: cssVar("--vscode-terminal-background", "#1e1e1e"),
    foreground: cssVar("--vscode-terminal-foreground", "#d4d4d4"),
    cursor: cssVar("--vscode-terminalCursor-foreground", "#d4d4d4"),
    cursorAccent: cssVar("--vscode-terminalCursor-background", "#1e1e1e"),
    selectionBackground: cssVar("--vscode-terminal-selectionBackground", "rgba(255,255,255,0.2)"),
    black: cssVar("--vscode-terminal-ansiBlack", "#000000"),
    red: cssVar("--vscode-terminal-ansiRed", "#cd3131"),
    green: cssVar("--vscode-terminal-ansiGreen", "#0dbc79"),
    yellow: cssVar("--vscode-terminal-ansiYellow", "#e5e510"),
    blue: cssVar("--vscode-terminal-ansiBlue", "#2472c8"),
    magenta: cssVar("--vscode-terminal-ansiMagenta", "#bc3fbc"),
    cyan: cssVar("--vscode-terminal-ansiCyan", "#11a8cd"),
    white: cssVar("--vscode-terminal-ansiWhite", "#e5e5e5"),
    brightBlack: cssVar("--vscode-terminal-ansiBrightBlack", "#666666"),
    brightRed: cssVar("--vscode-terminal-ansiBrightRed", "#f14c4c"),
    brightGreen: cssVar("--vscode-terminal-ansiBrightGreen", "#23d18b"),
    brightYellow: cssVar("--vscode-terminal-ansiBrightYellow", "#f5f543"),
    brightBlue: cssVar("--vscode-terminal-ansiBrightBlue", "#3b8eea"),
    brightMagenta: cssVar("--vscode-terminal-ansiBrightMagenta", "#d670d6"),
    brightCyan: cssVar("--vscode-terminal-ansiBrightCyan", "#29b8db"),
    brightWhite: cssVar("--vscode-terminal-ansiBrightWhite", "#e5e5e5"),
  }
}

/** Allow agent-manager Cmd/Ctrl shortcuts to fall through xterm's key handler. */
export function isAgentManagerShortcut(e: KeyboardEvent): boolean {
  if (!e.metaKey && !e.ctrlKey) return false
  const key = e.key.toLowerCase()
  if (e.altKey && ["arrowleft", "arrowright", "arrowup", "arrowdown"].includes(key)) return true
  if (["t", "w", "n", "d", "e", "f"].includes(key)) return true
  if (e.shiftKey && ["t", "w", "n", "o", "r", "m", "[", "]", "/", "?"].includes(key)) return true
  if (/^[1-9]$/.test(key)) return true
  if (key === "/") return true
  return false
}

/** Re-apply theme colors when VS Code flips its theme tokens.
 *  VS Code does this by updating the class list on <body> (e.g.
 *  `vscode-light` → `vscode-dark`) + the CSS custom properties on
 *  the root — so we observe class changes, re-read the custom
 *  properties, and hand the new palette to xterm. The canvas / DOM
 *  renderer picks the new colors up on the next refresh. */
export function observeTerminalTheme(term: Terminal): () => void {
  const applyTheme = () => {
    term.options.theme = readTheme()
    term.refresh(0, Math.max(0, term.rows - 1))
  }
  const observer = new MutationObserver(applyTheme)
  observer.observe(document.body, { attributes: true, attributeFilter: ["class"] })
  return () => observer.disconnect()
}
