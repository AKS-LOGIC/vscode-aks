/** @jsxImportSource solid-js */
import * as modifier from "../modifier"
import { LOCAL, focusChatSearch } from "../navigate"
import { isMac } from "./context"
import { onCleanup, onMount } from "solid-js"
import { ownsParent as ownsParentSession } from "../project/message-ownership"
import type { Ctx } from "./context"

export function setupMessagesWindow ($ctx: Ctx) {
  onMount(() => {
    const handler = (event: MessageEvent) => {
      const msg = event.data
      if (msg?.type === "navigate" && msg.view === "history") return $ctx.openHistory()
      if (msg?.type !== "action") return
      if (msg.action === "sessionPrevious") $ctx.projectNav.step("up")
      else if (msg.action === "sessionNext") $ctx.projectNav.step("down")
      else if (msg.action === "tabPrevious") $ctx.navigateTab("left")
      else if (msg.action === "tabNext") $ctx.navigateTab("right")
      else if (msg.action === "terminalPrevious") $ctx.cycleTerminal("previous")
      else if (msg.action === "terminalNext") $ctx.cycleTerminal("next")
      else if (msg.action === "search") {
        if (!$ctx.sidebarCollapsed()) $ctx.sidebarSearchMenu?.open()
        else {
          $ctx.expandSidebar()
          requestAnimationFrame(() => $ctx.sidebarSearchMenu?.open())
        }
      } else if (msg.action === "showTerminal") {
        if (!$ctx.sideCtl.echo()) $ctx.sideCtl.openPreferred("keyboard_shortcut")
      } else if (msg.action === "toggleDiff") {
        $ctx.diffPanels.toggleCommand()
      } else if (msg.action === "newTab") $ctx.handleNewTabForCurrentSelection()
      else if (msg.action === "closeTab") $ctx.closeActiveTab()
      else if (msg.action === "newWorktree") $ctx.showNewWorktreeDialog()
      else if (msg.action === "quickWorktree") $ctx.handleCreateWorktree()
      else if (msg.action === "openWorktree") $ctx.openWorktreeDirectory()
      else if (msg.action === "updateFromBase") $ctx.update()
      else if (msg.action === "openPR") $ctx.openSelectedPR()
      else if (msg.action === "runScript") $ctx.runSelected()
      else if (msg.action === "advancedWorktree") $ctx.showNewWorktreeDialog()
      else if (msg.action === "closeWorktree") $ctx.closeSelectedWorktree()
      else if (msg.action === "showShortcuts") $ctx.handleShowKeyboardShortcuts()
      else if (msg.action === "focusInput") $ctx.focusCtl.focus()
      else if (msg.action === "focusSearch")
        focusChatSearch({ history: $ctx.setHistory, review: $ctx.setReviewActive, terminal: () => $ctx.terms.setActiveId(undefined) })
      else if (msg.action === "newTerminalTab") $ctx.termHandlers.requestNew()
      else if (msg.action === "newSideTerminal") $ctx.termHandlers.addSide()
      else if (msg.action === "cycleAgentMode" && document.hasFocus()) {
        if (!$ctx.mode.dispatch(1)) $ctx.cycleAgent(1)
      } else if (msg.action === "cyclePreviousAgentMode" && document.hasFocus()) {
        if (!$ctx.mode.dispatch(-1)) $ctx.cycleAgent(-1)
      } else {
        // Handle jumpTo1 through jumpTo9
        const match = /^jumpTo([1-9])$/.exec(msg.action ?? "")
        if (match) $ctx.projectNav.jump(parseInt(match[1]!) - 1)
      }
    }
    const subagent = (event: Event) => {
      const detail = (event as CustomEvent<{ sessionID?: unknown; title?: unknown; parentSessionID?: unknown }>).detail
      if (typeof detail?.sessionID !== "string") return
      const parent = typeof detail.parentSessionID === "string" ? detail.parentSessionID : $ctx.session.currentSessionID()
      if (parent && !ownsParentSession($ctx.projectStates(), parent, $ctx.currentProjectId())) return
      $ctx.subagents.open(detail.sessionID, typeof detail.title === "string" ? detail.title : undefined, parent)
    }
    window.addEventListener("agentManager.openSubagent", subagent)
    window.addEventListener("message", handler)
    // Prevent Cmd/Ctrl shortcuts from triggering native browser actions
    const preventDefaults = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return
      const target = e.target as HTMLElement | null
      if (target?.closest("[data-agent-manager-native-text-shortcuts]")) return
      // Arrow navigation requires Alt modifier (Cmd+Alt+Arrow for tabs/sessions)
      if (e.altKey && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault()
      }
      // Prevent browser defaults for our shortcuts (new tab, close tab, new window, toggle diff, run, find)
      if (["t", "w", "n", "d", "e", "f"].includes(e.key.toLowerCase()) && !e.shiftKey) {
        e.preventDefault()
      }
      // Prevent browser defaults for shift variants (new central terminal,
      // close worktree, advanced/new/open worktree, open PR, terminal cycling)
      if (["t", "m", "w", "n", "o", "r", "[", "]"].includes(e.key.toLowerCase()) && e.shiftKey) {
        e.preventDefault()
      }
      // Prevent browser defaults for shortcuts help (Cmd/Ctrl+Shift+/)
      if (["/", "?"].includes(e.key) && e.shiftKey) {
        e.preventDefault()
      }
      // Prevent defaults for jump-to shortcuts (Cmd/Ctrl+1-9)
      if (/^[1-9]$/.test(e.key)) {
        e.preventDefault()
      }
    }
    window.addEventListener("keydown", preventDefaults, true)

    const shortcut = (e: KeyboardEvent) => $ctx.sideCtl.press(e)
    window.addEventListener("keydown", shortcut, true)

    // Delete/Backspace on a selected worktree triggers inline delete confirmation.
    // Pressing the key twice in a row (within the 2500ms window) confirms the delete.
    const deleteKeyHandler = (e: KeyboardEvent) => {
      if (e.key !== "Delete" && e.key !== "Backspace") return
      if ($ctx.diffPanels.isFocusTarget(e.target)) return
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === "INPUT" || tag === "TEXTAREA" || (e.target as HTMLElement)?.isContentEditable) return
      const sel = $ctx.selection()
      if (!sel || sel === LOCAL) return
      e.preventDefault()
      $ctx.confirmDeleteWorktree(sel)
    }
    window.addEventListener("keydown", deleteKeyHandler)
    onCleanup($ctx.diffPanels.listen())
    onCleanup(() => window.removeEventListener("agentManager.openSubagent", subagent))
    // Pointer movement repairs a lost keyup before hover actions are revealed.
    const stopModifier = modifier.watch(window, isMac, $ctx.setHeld)
    // Recover focus and clear stale Kobalte modal styles when returning to the webview.
    const onWindowFocus = () => {
      document.body.style.pointerEvents = ""
      document.body.style.overflow = ""
      $ctx.focusCtl.report()
      $ctx.restoreFocus()
    }
    window.addEventListener("focus", onWindowFocus)

    onCleanup(() => {
      window.removeEventListener("message", handler)
      window.removeEventListener("keydown", preventDefaults, true)
      window.removeEventListener("keydown", shortcut, true)
      window.removeEventListener("keydown", deleteKeyHandler)
      stopModifier()
      window.removeEventListener("focus", onWindowFocus)
    })
  })
}
