import type { ScriptTerminalStatus, TerminalFont } from "../state"
import type { Activity } from "../../../../src/shared/session-activity"

export interface TerminalTabProps {
  terminalId: string
  wsUrl: string
  /** Terminal font settings forwarded from the extension host. Used on
   *  initial mount; live changes arrive via `agentManager.terminal.fontChanged`. */
  font: TerminalFont
  /** Whether this terminal is currently the focused tab.
   *
   *  Inactive slots are translated off-screen (see the layer / slot CSS
   *  in `terminal/render.tsx` and `agent-manager.css`): xterm's render
   *  observer pauses invisible terminals and resumes them with a full
   *  refresh on activation. This prop drives that activation repaint
   *  plus auto-focus on activation — xterm's own resume is primary, the
   *  explicit fit + refresh here is insurance. */
  active: boolean
  /** Side terminals only repaint on activation; focus is restored explicitly
   *  when that context's remembered focus owner is the terminal. */
  focusOnActivate?: boolean
  /** Serial of the latest explicit focus request for this terminal
   *  (`state.focusRequest()`), consumed so re-requesting focus on an
   *  already-visible terminal still re-focuses it. */
  focusSerial?: number
  /** Reports DOM focus entering or leaving the xterm host. The state
   *  layer tracks this as `focusedId` so `Cmd+W` can target the
   *  terminal that actually has the cursor. */
  onFocusChange?: (focused: boolean) => void
  /** Handle the Agent Manager prompt shortcut locally because xterm's
   *  textarea does not reliably forward custom commands to the workbench. */
  onFocusPrompt?: () => void
  /** Reports OSC window-title escape codes (`ESC ] 0/1/2 ; title BEL`)
   *  sent by the shell or running programs — fish sets it to the active
   *  command, oh-my-zsh to user@host:cwd, vim to the file name. The
   *  state layer mirrors it into the tab label. */
  onTitleChange?: (title: string) => void
  onActivityChange?: (state: Activity) => void
  /** Provider-owned script status (Run/Setup), used to annotate the
   *  output when a script ends in failure. */
  status?: () => ScriptTerminalStatus | undefined
  restartable?: boolean
}
