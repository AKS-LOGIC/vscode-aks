/**
 * Experimental xterm.js terminal tab.
 *
 * Mounts an xterm Terminal in a ref'd div and opens a WebSocket directly
 * to the CLI server's `/pty/:id/connect` endpoint. Output frames come back
 * as text (PTY bytes) or binary (control frames with a leading 0x00 byte
 * carrying cursor metadata — see `packages/opencode/src/pty/index.ts:46`).
 *
 * The extension host is only involved at terminal create/close/resize time;
 * once the WebSocket is up, raw bytes bypass postMessage entirely.
 *
 * The mount lifecycle lives in `./TerminalTab/`; this file keeps the
 * component surface (and its public export) unchanged.
 */

/** @jsxImportSource solid-js */

import { Component, onMount } from "solid-js"
import { useVSCode } from "../../src/context/vscode"
import { useLanguage } from "../../src/context/language"
import type { TerminalTabProps } from "./TerminalTab/props"
import { setupTerminal } from "./TerminalTab/mount"

export const TerminalTab: Component<TerminalTabProps> = (props) => {
  const vscode = useVSCode()
  const { t } = useLanguage()
  let host!: HTMLDivElement

  onMount(() => setupTerminal({ props, vscode, t, host }))

  return <div ref={host} class="am-terminal-host" data-terminal-id={props.terminalId} />
}
