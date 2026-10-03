/**
 * PermissionDock component
 * Displays permission requests from the AI assistant in the dock above the prompt input.
 * Uses aks-copilot-ui's DockPrompt component for proper surface styling.
 *
 * Per-rule toggles allow users to approve/deny individual permission rules for future requests.
 * For bash, the hierarchical rules from metadata.rules are shown.
 * For other tools, the always array is shown so users can configure per-tool permissions.
 * The command buttons (Deny / Run) control the current command.
 *
 * Logic lives in permission-dock/use-permission-dock.ts; this file renders.
 */

import { Component, For, Show } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { DockPrompt } from "@aks-copilot/ui/dock-prompt"
import { Icon } from "@aks-copilot/ui/icon"
import { IconButton } from "@aks-copilot/ui/icon-button"
import { Tooltip } from "@aks-copilot/ui/tooltip"
import { useLanguage } from "../../context/language"
import { PermissionCommand } from "./PermissionCommand"
import { PermissionDiff } from "./PermissionDiff"
import { displaySkillCommand } from "./permission-dock-utils"
import { usePermissionDock } from "./permission-dock/use-permission-dock"
import type { PermissionRequest } from "../../types/messages"
import { isEnterKeyCommitNotIme } from "../../utils/ime-enter"

export const PermissionDock: Component<{
  request: PermissionRequest
  responding: boolean
  onDecide: (
    permissionID: string,
    response: "once" | "reject",
    approvedAlways: string[],
    deniedAlways: string[],
    feedback?: string,
  ) => void
}> = (props) => {
  const language = useLanguage()
  const dock = usePermissionDock(props)

  return (
    <div ref={(el) => dock.setRoot(el)} data-component="permission-shortcuts" onKeyDown={dock.onRoot}>
      <DockPrompt
        kind="permission"
        header={
          <div data-slot="permission-row" data-variant="header">
            <span data-slot="permission-icon">
              <Icon name="warning" size="small" />
            </span>
            <div data-slot="permission-header-title">{dock.title()}</div>
          </div>
        }
        footer={
          <Show when={dock.hasRules()}>
            <div data-slot="permission-rules-section">
              <button
                type="button"
                data-slot="permission-rules-header"
                data-open={dock.expanded() ? "" : undefined}
                onClick={dock.toggleExpanded}
                aria-expanded={dock.expanded()}
              >
                <span data-slot="permission-rules-header-chevron" data-open={dock.expanded() ? "" : undefined}>
                  <Icon name="chevron-down" size="small" />
                </span>
                <span data-slot="permission-rules-header-title">{language.t("ui.permission.manageAutoApprove")}</span>
              </button>

              <div data-slot="permission-rules-collapse" data-open={dock.expanded() ? "" : undefined}>
                <div data-slot="permission-rules-collapse-inner">
                  <div data-slot="permission-rules">
                    <For each={dock.rules()}>
                      {(rule, index) => (
                        <div data-slot="permission-rule-row" data-decision={dock.decision(index())}>
                          <div data-slot="permission-rule-actions">
                            <Tooltip value={dock.approveTooltip(index())} placement="top">
                              <IconButton
                                icon="check-small"
                                variant="ghost"
                                size="small"
                                data-slot="permission-rule-toggle"
                                tone="success"
                                data-active={dock.decision(index()) === "approved" ? "" : undefined}
                                aria-pressed={dock.decision(index()) === "approved"}
                                disabled={props.responding}
                                onClick={() => dock.toggleRule(index(), "approved")}
                                aria-label={dock.approveTooltip(index())}
                              />
                            </Tooltip>
                            <Tooltip value={dock.denyTooltip(index())} placement="top">
                              <IconButton
                                icon="close-small"
                                variant="ghost"
                                size="small"
                                data-slot="permission-rule-toggle"
                                tone="danger"
                                data-active={dock.decision(index()) === "denied" ? "" : undefined}
                                aria-pressed={dock.decision(index()) === "denied"}
                                disabled={props.responding}
                                onClick={() => dock.toggleRule(index(), "denied")}
                                aria-label={dock.denyTooltip(index())}
                              />
                            </Tooltip>
                          </div>
                          <code
                            data-slot="permission-rule"
                            data-wrap={dock.external() ? "" : undefined}
                            title={dock.text(rule)}
                          >
                            <Show when={dock.external() && rule !== "*"} fallback={dock.text(rule)}>
                              <span data-slot="permission-rule-label">
                                {language.t("ui.permission.toolLabel.externalDirectory")}{" "}
                              </span>
                              <span data-slot="permission-rule-path">{rule}</span>
                            </Show>
                          </code>
                        </div>
                      )}
                    </For>
                  </div>
                </div>
              </div>
            </div>
          </Show>
        }
      >
        {/* Everything above the buttons scrolls: a long command or a large diff must never
            push Allow/Deny out of the clipped chat view. */}
        <div data-slot="permission-scroll">
          {/* Pierre's virtualizer uses the scroll root's first child as its content
              container, so keep all variable-height permission content in one wrapper. */}
          <div data-slot="permission-scroll-content">
            <Show
              when={dock.skillShellCommands().length > 0}
              fallback={
                <>
                  <Show when={dock.cmdDescription()}>
                    {(desc) => (
                      <div data-slot="permission-hint" data-wrap>
                        {desc()}
                      </div>
                    )}
                  </Show>
                  <Show when={dock.sandboxEscalation()}>
                    <div data-slot="permission-hint">
                      {language.t("notification.permission.descriptionSandboxEscalation")}
                    </div>
                  </Show>
                  <Show when={dock.command()}>
                    {(cmd) => <PermissionCommand command={cmd()} plain={props.request.args.heredoc === true} />}
                  </Show>

                  {(() => {
                    const desc = dock.description()
                    if (!desc)
                      return !dock.command() && dock.toolDescription() ? (
                        <div data-slot="permission-hint">{dock.toolDescription()}</div>
                      ) : null
                    if (desc.kind === "single")
                      return (
                        <div
                          data-slot="permission-hint"
                          data-wrap={dock.external() ? "" : undefined}
                          title={dock.external() ? desc.text : undefined}
                        >
                          {desc.text}
                        </div>
                      )
                    return (
                      <div data-slot="permission-patterns">
                        <span data-slot="permission-patterns-title">{desc.title}</span>
                        <For each={desc.paths}>{(path) => <code data-slot="permission-pattern">{path}</code>}</For>
                      </div>
                    )
                  })()}
                </>
              }
            >
              {/* Verbatim commands (args.commands), control-char/bidi-escaped so the displayed command matches execution. */}
              <For each={dock.skillShellCommands()}>{(cmd) => <PermissionCommand command={displaySkillCommand(cmd)} />}</For>
            </Show>

            <Show when={dock.input()}>
              {(json) => (
                <div data-slot="permission-input">
                  <div data-slot="permission-input-label">{language.t("ui.messagePart.mcp.input")}</div>
                  <div data-slot="permission-input-code">
                    <code>{json()}</code>
                  </div>
                </div>
              )}
            </Show>

            <Show when={dock.diffs().length > 0}>
              <div data-slot="permission-diffs" data-count={dock.diffs().length}>
                <For each={dock.diffs()}>{(diff) => <PermissionDiff filediff={diff} />}</For>
              </div>
            </Show>
          </div>
        </div>

        <Show when={dock.rejecting()}>
          <div data-slot="permission-feedback">
            <textarea
              ref={(el) => dock.setFeedbackRef(el)}
              data-slot="permission-feedback-input"
              value={dock.feedback()}
              placeholder={language.t("ui.permission.feedbackPlaceholder")}
              onInput={(e) => dock.setFeedback(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault()
                  e.stopPropagation()
                  dock.cancelReject()
                  return
                }
                // Enter confirms; Shift+Enter keeps the newline for multi-line feedback.
                if (isEnterKeyCommitNotIme(e) && !e.shiftKey) {
                  e.preventDefault()
                  e.stopPropagation()
                  dock.submit("reject")
                }
              }}
            />
            <div data-slot="permission-feedback-hint">{language.t("ui.permission.feedbackHint")}</div>
          </div>
        </Show>

        <div data-slot="permission-actions">
          <Show
            when={dock.rejecting()}
            fallback={
              <>
                <Button variant="primary" size="small" onClick={() => dock.submit("once")} disabled={props.responding}>
                  {language.t("ui.permission.allowOnce")}
                </Button>
                <Button variant="ghost" size="small" onClick={dock.startReject} disabled={props.responding}>
                  {language.t("ui.permission.deny")}
                </Button>
              </>
            }
          >
            <Button
              variant="primary"
              size="small"
              data-slot="permission-reject-confirm"
              onClick={() => dock.submit("reject")}
              disabled={props.responding}
            >
              {language.t("ui.permission.reject")}
            </Button>
            <Button variant="ghost" size="small" onClick={dock.cancelReject} disabled={props.responding}>
              {language.t("ui.common.cancel")}
            </Button>
          </Show>
        </div>
      </DockPrompt>
    </div>
  )
}
