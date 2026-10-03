import { Show } from "solid-js"
import { IconButton } from "@aks-copilot/ui/icon-button"
import { Icon } from "@aks-copilot/ui/icon"
import { Tooltip, TooltipKeybind } from "@aks-copilot/ui/tooltip"
import { DropdownMenu } from "@aks-copilot/ui/dropdown-menu"
import { LOCAL } from "../navigate"
import { TerminalDestinationButton } from "../terminal/TerminalDestinationButton"
import type { TabBarProps } from "../TabBar"

/** Right-hand toolbar of the tab bar: panels, workbench, run and terminal. */
export function TabActions(props: TabBarProps) {
  return (
    <div class="am-tab-actions">
      {(() => {
        const sel = () => props.selection()
        const isWorktree = () => typeof sel() === "string" && sel() !== LOCAL
        const stats = () => {
          if (sel() === LOCAL) return props.localStats()
          return typeof sel() === "string" ? props.worktreeStats()[sel() as string] : undefined
        }
        const hasChanges = () => {
          const s = stats()
          return s && (s.files > 0 || s.additions > 0 || s.deletions > 0)
        }
        const applyBusy = () => {
          const state = props.applyState()
          if (!state) return false
          return state.status === "checking" || state.status === "applying"
        }
        const panels = () => props.documentsAvailable() || props.subagentsAvailable()
        return (
          <>
            {/* Session panels: re-open handles for panels this session produced.
                 They grow outward to the left so the workbench never shifts. */}
            <Show when={panels()}>
              <span class="am-tab-session-panels">
                <Show when={props.documentsAvailable()}>
                  <Tooltip value={props.t("agentManager.documents.toggle")} placement="bottom" openDelay={0}>
                    <IconButton
                      icon="book-open-check"
                      size="small"
                      variant="ghost"
                      aria-label={props.t("agentManager.documents.toggle")}
                      aria-pressed={props.documentsOpen()}
                      data-active={props.documentsOpen() ? "" : undefined}
                      onClick={props.onToggleDocuments}
                    />
                  </Tooltip>
                </Show>
                <Show when={props.subagentsAvailable()}>
                  <Tooltip value="Subagents" placement="bottom" openDelay={0}>
                    <IconButton
                      icon="task"
                      size="small"
                      variant="ghost"
                      aria-label="Subagents"
                      aria-pressed={props.subagentsOpen()}
                      data-active={props.subagentsOpen() ? "" : undefined}
                      onClick={props.onToggleSubagents}
                    />
                  </Tooltip>
                </Show>
                <span class="am-tab-actions-separator" />
              </span>
            </Show>
            {/* Workbench: fixed slots anchored to the right edge.
                 Changes first so its stats can grow without moving a pillar. */}
            <TooltipKeybind
              title={props.t("agentManager.diff.toggle")}
              keybind={props.bindings().toggleDiff ?? ""}
              placement="bottom"
              openDelay={0}
            >
              <IconButton
                icon="layers"
                size="small"
                variant="ghost"
                class="am-diff-toggle-btn"
                onClick={props.onToggleDiff}
                aria-label={props.t("agentManager.diff.toggle")}
                aria-pressed={props.diffOpen() && !props.reviewActive()}
                data-active={props.diffOpen() && !props.reviewActive() ? "" : undefined}
              >
                <Show when={hasChanges()}>
                  <span class="am-diff-toggle-stats">
                    <Show when={stats()!.files > 0}>
                      <span class="am-stat-files">{stats()!.files}f</span>
                    </Show>
                    <span class="am-stat-additions">+{stats()!.additions}</span>
                    <span class="am-stat-deletions">−{stats()!.deletions}</span>
                  </span>
                </Show>
              </IconButton>
            </TooltipKeybind>
            <Show when={props.prStatus()}>
              {(pr) => (
                <Tooltip value={`PR #${pr().number}`} placement="bottom" openDelay={0}>
                  <IconButton
                    icon="pull-request"
                    size="small"
                    variant="ghost"
                    aria-label={`PR #${pr().number}`}
                    aria-pressed={props.prOpen()}
                    data-active={props.prOpen() ? "" : undefined}
                    onClick={props.onTogglePR}
                  />
                </Tooltip>
              )}
            </Show>
            <Show when={isWorktree()}>
              <Tooltip
                value={
                  props.reviewScope() === "branch"
                    ? props.t("agentManager.apply.tooltip")
                    : props.t("agentManager.diff.applyBranchOnly")
                }
                placement="bottom"
                openDelay={0}
              >
                <span class="am-tab-apply">
                  <IconButton
                    size="small"
                    variant="ghost"
                    icon="check"
                    aria-label={props.t("agentManager.apply.globalButton")}
                    aria-busy={applyBusy()}
                    loading={applyBusy()}
                    onClick={props.onApply}
                    disabled={!hasChanges() || applyBusy() || props.reviewScope() !== "branch"}
                  />
                </span>
              </Tooltip>
              <Tooltip value={props.t("agentManager.open.tooltip")} placement="bottom" openDelay={0}>
                <IconButton
                  size="small"
                  variant="ghost"
                  icon="folder"
                  aria-label={props.t("agentManager.open.button")}
                  onClick={props.onOpen}
                />
              </Tooltip>
            </Show>
            <Show when={props.browserAutomation()}>
              <Tooltip value={props.t("agentManager.browser.title")} placement="bottom" openDelay={0}>
                <IconButton
                  icon="globe"
                  size="small"
                  variant="ghost"
                  aria-label={props.t("agentManager.browser.title")}
                  aria-pressed={props.browserOpen()}
                  data-active={props.browserOpen() ? "" : undefined}
                  onClick={props.onToggleBrowser}
                />
              </Tooltip>
            </Show>
            {/* Run and Terminal form the fixed tail: a run sends its output
                 to the terminal destination, so cause and effect stay adjacent. */}
            <Show when={sel()}>
              {(() => {
                const rid = () => (sel() === LOCAL ? LOCAL : (sel() as string))
                const rs = () => props.runStatuses()[rid()]
                const active = () => rs()?.state === "running" || rs()?.state === "stopping"
                const configured = props.runConfigured
                const title = () => (configured() ? (active() ? "Stop" : "Run") : "Configure run script")
                return (
                  <span class="am-split-button">
                    <TooltipKeybind
                      title={title()}
                      keybind={props.bindings().runScript ?? ""}
                      placement="bottom"
                      openDelay={0}
                    >
                      <IconButton
                        size="small"
                        variant="ghost"
                        icon={active() ? "stop" : "play"}
                        aria-label={title()}
                        disabled={rs()?.state === "stopping"}
                        onClick={props.track(
                          "run_script",
                          "tab_toolbar",
                          () => props.onRun(rid()),
                          () => ({
                            action: active() ? "stop" : configured() ? "run" : "configure",
                          }),
                        )}
                      />
                    </TooltipKeybind>
                    <DropdownMenu gutter={4} placement="bottom-end">
                      <Tooltip value={props.t("agentManager.run.options")} placement="bottom" openDelay={0}>
                        <DropdownMenu.Trigger
                          as={IconButton}
                          icon="chevron-down"
                          size="small"
                          variant="ghost"
                          class="am-split-arrow"
                          aria-label={props.t("agentManager.run.options")}
                        />
                      </Tooltip>
                      <DropdownMenu.Portal>
                        <DropdownMenu.Content class="am-split-menu">
                          <DropdownMenu.Item
                            onSelect={props.track("configure_run_script", "run_menu", props.onConfigureRun)}
                          >
                            <Icon name="settings-gear" size="small" />
                            <DropdownMenu.ItemLabel>{props.t("agentManager.run.configure")}</DropdownMenu.ItemLabel>
                          </DropdownMenu.Item>
                        </DropdownMenu.Content>
                      </DropdownMenu.Portal>
                    </DropdownMenu>
                  </span>
                )
              })()}
            </Show>
          </>
        )
      })()}
      {/* Terminal destination split button: the primary action
           follows the user's setting (VS Code integrated terminal
           or the embedded side panel), the dropdown picks which.
           Cmd+Shift+T creates a central terminal from center focus. Cmd+T creates a session in the center or a terminal in the right sidebar. */}
      <TerminalDestinationButton
        destination={props.terminalDestination}
        active={props.terminalDestinationActive}
        keybind={props.terminalKeybind}
        onOpen={props.onTerminalDestinationOpen}
        onChoose={props.onTerminalDestinationChoose}
      />
    </div>
  )
}
