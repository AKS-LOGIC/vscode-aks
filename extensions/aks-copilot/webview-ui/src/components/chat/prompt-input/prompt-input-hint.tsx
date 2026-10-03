import { ModeSwitcher } from "../../shared/ModeSwitcher"
import { ModelSelector } from "../../shared/ModelSelector"
import { SandboxButtonBase, SandboxTooltipContent } from "../../shared/SandboxButton"
import { ThinkingSelector } from "../../shared/ThinkingSelector"
import { SpeechToTextButton } from "../../speech-to-text/SpeechToTextButton"
import { PromptInputContext } from "./context"
import { PromptInputProps } from "./types"
import { IconButton } from "@aks-copilot/ui/icon-button"
import { Tooltip } from "@aks-copilot/ui/tooltip"
import { Show } from "solid-js"

export function PromptInputHint($props: { input: PromptInputContext; props: PromptInputProps }) {
  const { input, props } = $props
  return (
      <div class="prompt-input-hint">
              <div class="prompt-input-hint-selectors">
                <ModeSwitcher sessionID={input.sid} blocked={props.blocked?.() ?? false} />
                <ModelSelector sessionID={input.sid} blocked={props.blocked?.() ?? false} />
                <ThinkingSelector sessionID={input.sid} blocked={props.blocked?.() ?? false} />
              </div>
              <div class="prompt-input-hint-actions">
                <Show when={input.showIndexing()}>
                  <Tooltip value={input.indexing.status().message || input.indexing.label()} placement="top" openDelay={0}>
                    <IconButton
                      icon="database"
                      variant="ghost"
                      size="small"
                      onClick={input.handleOpenIndexingSettings}
                      aria-label={input.language.t("prompt.action.indexing")}
                      class={`prompt-indexing-button prompt-indexing-button--${input.indexing.tone()}`}
                    />
                  </Tooltip>
                </Show>
                <Tooltip
                  value={`${input.language.t(
                    input.autoApprove() ? "prompt.action.autoApprove.enabled" : "prompt.action.autoApprove.disabled",
                  )} ${input.language.t("prompt.action.autoApprove.sandboxExcluded")}`}
                  placement="top"
                  openDelay={0}
                >
                  <IconButton
                    icon="shield"
                    variant="ghost"
                    size="small"
                    onClick={() => input.vscode.postMessage({ type: "toggleAutoApprove" })}
                    aria-label={
                      input.autoApprove()
                        ? input.language.t("prompt.action.autoApprove.disable")
                        : input.language.t("prompt.action.autoApprove.enable")
                    }
                    aria-pressed={input.autoApprove()}
                    class={`prompt-status-button ${input.autoApprove() ? "prompt-status-button--active" : ""}`}
                  />
                </Tooltip>
                <Show when={input.sandboxVisible()}>
                  <SandboxButtonBase
                    enabled={input.sandboxEnabled()}
                    available={input.sandboxReady() ? input.sandboxAvailable() : undefined}
                    reason={input.sandboxReason()}
                    disabled={input.sandboxDisabled()}
                    tooltip={<SandboxTooltipContent enabled={input.sandboxEnabled()} network={input.sandboxNetworkEnabled()} />}
                    tooltipClass="prompt-sandbox-tooltip-content"
                    onToggle={input.toggleSandbox}
                  />
                </Show>
                <Tooltip value={input.language.t("prompt.action.enhance")} placement="top" openDelay={0}>
                  <IconButton
                    icon="wand-sparkles"
                    variant="ghost"
                    size="small"
                    onClick={input.handleEnhance}
                    disabled={!input.canEnhance()}
                    loading={input.enhancing()}
                    aria-label={input.language.t("prompt.action.enhance")}
                  />
                </Tooltip>
                <Show when={input.canUseSpeech()}>
                  <SpeechToTextButton speech={input.speech} disabled={input.isDisabled()} start={input.startSpeech} label={input.language.t} />
                </Show>
                <Show
                  when={input.showStop()}
                  fallback={
                    <Tooltip value={input.sendLabel()} placement="top" openDelay={0}>
                      <Show
                        when={input.goal.active()}
                        fallback={
                          <IconButton
                            icon="send"
                            variant="ghost"
                            size="small"
                            onClick={input.handleSendClick}
                            disabled={!input.canSend()}
                            aria-label={input.sendLabel()}
                          />
                        }
                      >
                        <IconButton
                          icon="send"
                          variant="ghost"
                          size="small"
                          onClick={input.handleSendClick}
                          disabled={!input.canSend()}
                          aria-label={input.sendLabel()}
                        >
                          {input.language.t("prompt.goal.start")}
                        </IconButton>
                      </Show>
                    </Tooltip>
                  }
                >
                  <Tooltip value={input.language.t("prompt.action.stop")} placement="top" openDelay={0}>
                    <IconButton
                      icon="stop"
                      variant="ghost"
                      size="small"
                      onClick={() => input.session.abort()}
                      aria-label={input.language.t("prompt.action.stop")}
                    />
                  </Tooltip>
                </Show>
              </div>
            </div>
  )
}
