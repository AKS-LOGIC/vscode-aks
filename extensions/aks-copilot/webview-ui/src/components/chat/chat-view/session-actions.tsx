/** @jsxImportSource solid-js */

/**
 * Session action row shown when the chat is idle: new session, fork, worktree,
 * move-to-worktree and goal control. Extracted from ChatView.tsx.
 */

import { Show, type Accessor, type JSX } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { Icon } from "@aks-copilot/ui/icon"
import { Spinner } from "@aks-copilot/ui/spinner"
import { Tooltip } from "@aks-copilot/ui/tooltip"
import { DropdownMenu } from "@aks-copilot/ui/dropdown-menu"
import { useLanguage } from "../../../context/language"

type WorktreeStats = { files: number; additions: number; deletions: number }

interface SessionActionsProps {
  hasChat: boolean
  control: () => JSX.Element
  goalActive: Accessor<boolean>
  isSidebar: Accessor<boolean>
  gitInstalled: Accessor<boolean>
  continueInWorktree: boolean
  forkEnabled: boolean
  transferring: Accessor<boolean>
  transferDetail: Accessor<string>
  repoBranch: Accessor<string | undefined>
  worktreeStats: Accessor<WorktreeStats | undefined>
  onStartSession: () => void
  onFork: () => void
  onStartWorktree: () => void
  onStartWorktreeFromBranch: () => void
  onShowAdvancedWorktree: () => void
  onOpenChanges: () => void
  onMoveToWorktree: () => void
}

/**
 * Whether the session action row has any visible action for the current state.
 * Shared between ChatView's dock gating and the row itself.
 */
export function sessionActionsAvailable(p: {
  hasChat: boolean
  isSidebar: boolean
  gitInstalled: boolean
  continueInWorktree: boolean
  forkEnabled: boolean
}): boolean {
  if (p.hasChat) return true
  if (p.isSidebar && p.gitInstalled) return true
  return false
}

export function SessionActions(props: SessionActionsProps) {
  const language = useLanguage()
  let worktreeRef: HTMLDivElement | undefined

  const canStartSession = (hasChat: boolean) => hasChat
  // Deliberately status-independent so the row keeps one stable layout across
  // turns. The dock hides it and makes it non-interactive while a turn runs.
  const canFork = (hasChat: boolean) => hasChat && !props.isSidebar() && props.forkEnabled
  const canStartWorktree = () => props.isSidebar() && props.gitInstalled()
  const canMoveToWorktree = (hasChat: boolean) => hasChat && props.continueInWorktree && props.gitInstalled()
  const hasActions = (hasChat: boolean) =>
    sessionActionsAvailable({
      hasChat,
      isSidebar: props.isSidebar(),
      gitInstalled: props.gitInstalled(),
      continueInWorktree: props.continueInWorktree,
      forkEnabled: props.forkEnabled,
    })

  const worktreeTooltip = language.t("sidebar.session.newWorktree.tooltip")
  const advancedTooltip = language.t("sidebar.session.configureWorktree.tooltip")

  const moveTooltip = () => {
    const stats = props.worktreeStats()
    if (!stats?.files) return language.t("sidebar.session.moveToWorktree.tooltip.empty")
    if (stats.files === 1) return language.t("sidebar.session.moveToWorktree.tooltip.one")
    return language.t("sidebar.session.moveToWorktree.tooltip.other", { files: stats.files })
  }

  const changesTooltip = () => {
    const stats = props.worktreeStats()
    if (!stats?.files) return language.t("sidebar.session.showChanges.tooltip.empty")
    return (
      <span class="session-changes-tooltip">
        <span>{stats.files === 1 ? "1 file changed" : `${stats.files} files changed`}</span>
        <span class="session-changes-tooltip-separator">·</span>
        <span class="session-diff-add">+{stats.additions}</span>
        <span class="session-diff-del">-{stats.deletions}</span>
        <span>Open the changes view.</span>
      </span>
    )
  }

  return (
    <Show when={hasActions(props.hasChat) || props.goalActive()}>
      <div class="new-task-button-wrapper" classList={{ "new-task-button-wrapper--empty": !props.hasChat }}>
        <div class="session-actions-row">
          <Show when={canStartSession(props.hasChat)}>
            <Tooltip value={language.t("sidebar.session.newSession.tooltip")} placement="top">
              <Button
                variant="secondary"
                size="small"
                class="session-new-button"
                onClick={props.onStartSession}
                aria-label={language.t("sidebar.session.newSession")}
              >
                {language.t("sidebar.session.newSession")}
              </Button>
            </Tooltip>
          </Show>
          <Show when={canFork(props.hasChat)}>
            <Tooltip value={language.t("agentManager.tab.forkSession")} placement="top">
              <Button
                variant="ghost"
                size="small"
                onClick={props.onFork}
                aria-label={language.t("agentManager.tab.forkSession")}
              >
                <Icon name="fork" size="small" />
                {language.t("agentManager.tab.forkSession")}
              </Button>
            </Tooltip>
          </Show>
          <Show when={canStartWorktree()}>
            <div class="session-worktree-split" ref={worktreeRef}>
              <Tooltip value={worktreeTooltip} placement="top">
                <Button
                  variant="secondary"
                  size="small"
                  class="session-worktree-main"
                  onClick={props.onStartWorktree}
                  aria-label={language.t("sidebar.session.newWorktree")}
                >
                  {language.t("sidebar.session.newWorktree")}
                </Button>
              </Tooltip>
              <DropdownMenu gutter={4} placement="top-start" getAnchorRect={() => worktreeRef?.getBoundingClientRect()}>
                <Tooltip value={advancedTooltip} placement="top">
                  <DropdownMenu.Trigger
                    class="session-worktree-split-arrow"
                    aria-label={language.t("agentManager.worktree.advancedOptions")}
                  >
                    <Icon name="chevron-down" size="small" />
                  </DropdownMenu.Trigger>
                </Tooltip>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content class="session-worktree-split-menu">
                    <DropdownMenu.Item disabled={!props.repoBranch()} onSelect={props.onStartWorktreeFromBranch}>
                      <span class="session-worktree-menu-gap" aria-hidden="true" />
                      <DropdownMenu.ItemLabel class="session-worktree-menu-label">
                        <span>{language.t("sidebar.session.newWorktree.from")}</span>
                        <span class="session-worktree-menu-branch">
                          <Icon name="branch" size="small" />
                          <strong>{props.repoBranch() ?? language.t("sidebar.session.currentBranch")}</strong>
                        </span>
                      </DropdownMenu.ItemLabel>
                    </DropdownMenu.Item>
                    <DropdownMenu.Item onSelect={props.onShowAdvancedWorktree}>
                      <Icon name="settings-gear" size="small" />
                      <DropdownMenu.ItemLabel>
                        {language.t("agentManager.dialog.configureWorktree")}
                      </DropdownMenu.ItemLabel>
                    </DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu>
            </div>
          </Show>
          <Show when={canMoveToWorktree(props.hasChat)}>
            <>
              <Tooltip value={moveTooltip()} placement="top">
                <Button
                  variant="ghost"
                  size="small"
                  class="session-move-action"
                  aria-disabled={props.transferring()}
                  onClick={props.onMoveToWorktree}
                  aria-label={language.t("sidebar.session.moveToWorktree")}
                >
                  <Show when={props.transferring()} fallback={<Icon name="branch" size="small" />}>
                    <Spinner class="chat-spinner-small" />
                  </Show>
                  <span class="session-move-label">
                    {props.transferring() ? props.transferDetail() : language.t("sidebar.session.moveToWorktree")}
                  </span>
                </Button>
              </Tooltip>
              <Tooltip value={changesTooltip()} placement="top" class="session-move-changes-trigger">
                <Button
                  variant="ghost"
                  size="small"
                  class="session-move-changes"
                  classList={{
                    "session-move-changes--empty": !props.worktreeStats()?.files,
                    "session-move-changes--has-changes": !!props.worktreeStats()?.files,
                  }}
                  onClick={props.onOpenChanges}
                  aria-label={language.t("command.session.show.changes")}
                >
                  <Icon name="layers" size="small" />
                  <Show when={props.worktreeStats()?.files}>
                    <span class="session-diff-add">+{props.worktreeStats()!.additions}</span>
                    <span class="session-diff-del">-{props.worktreeStats()!.deletions}</span>
                    <span class="session-move-dot" aria-hidden="true" />
                  </Show>
                </Button>
              </Tooltip>
            </>
          </Show>
          {props.control()}
        </div>
      </div>
    </Show>
  )
}
