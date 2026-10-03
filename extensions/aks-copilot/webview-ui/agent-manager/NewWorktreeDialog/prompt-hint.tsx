/** @jsxImportSource solid-js */
import { Show } from "solid-js"
import { IconButton } from "@aks-copilot/ui/icon-button"
import { Tooltip } from "@aks-copilot/ui/tooltip"
import { ModeSwitcherBase } from "../../src/components/shared/ModeSwitcher"
import { ModelSelectorBase } from "../../src/components/shared/ModelSelector"
import { ThinkingSelectorBase } from "../../src/components/shared/ThinkingSelector"
import { SandboxButtonBase, SandboxTooltipContent } from "../../src/components/shared/SandboxButton"
import { SpeechToTextButton } from "../../src/components/speech-to-text/SpeechToTextButton"
import { DEFAULT_VARIANT } from "../../src/context/session-variant-store"
import { useLanguage } from "../../src/context/language"
import { WORKTREE_PROMPT_SCOPE } from "./types"
import type { NewWorktreeContext } from "./context"

export function PromptHint(props: { ctx: NewWorktreeContext }) {
  const { t } = useLanguage()
  const ctx = props.ctx
  return (
    <div class="prompt-input-hint">
      <div class="prompt-input-hint-selectors">
        <Show when={ctx.session.agents().length > 1}>
          <ModeSwitcherBase
            agents={ctx.session.agents()}
            value={ctx.agent()}
            onSelect={ctx.selectAgent}
            trigger={WORKTREE_PROMPT_SCOPE}
            portal={false}
            deferDismiss
          />
        </Show>
        <Show when={!ctx.compareMode()}>
          <ModelSelectorBase
            value={ctx.model()}
            onSelect={ctx.selectModel}
            onPick={ctx.restorePrompt}
            onCancel={ctx.restorePrompt}
            trigger={WORKTREE_PROMPT_SCOPE}
            placement="top-start"
            portal={false}
            deferDismiss
          />
          <ThinkingSelectorBase
            variants={ctx.variants()}
            value={ctx.effectiveVariant()}
            onSelect={ctx.selectVariant}
            onClear={() => ctx.selectVariant(DEFAULT_VARIANT)}
            allowClear
            clearLabel={t("common.default")}
            trigger={WORKTREE_PROMPT_SCOPE}
            portal={false}
            deferDismiss
            cycleHint={ctx.settings()["chat.shiftTabCyclesVariant"] !== false}
          />
        </Show>
      </div>
      <div class="prompt-input-hint-actions">
        <Tooltip value={t("prompt.action.enhance")} placement="top">
          <IconButton
            icon="wand-sparkles"
            variant="ghost"
            size="small"
            onClick={ctx.handleEnhance}
            disabled={!ctx.canEnhance()}
            loading={ctx.enhancing()}
            aria-label={t("prompt.action.enhance")}
          />
        </Tooltip>
        <Show when={ctx.sandboxVisible()}>
          <SandboxButtonBase
            enabled={ctx.sandbox() ?? false}
            available={ctx.sandbox() === undefined ? undefined : ctx.sandboxAvailable()}
            reason={ctx.sandboxReason()}
            disabled={ctx.sandbox() === undefined}
            tooltip={
              <SandboxTooltipContent
                enabled={ctx.sandbox() ?? false}
                network={ctx.config().sandbox?.network !== "allow"}
              />
            }
            tooltipClass="prompt-sandbox-tooltip-content"
            onToggle={ctx.click("sandbox_toggle", "configure_worktree_dialog", ctx.toggleSandbox, () => ({
              enabled: !(ctx.sandbox() ?? false),
            }))}
          />
        </Show>
        <Show when={ctx.canUseSpeech()}>
          <SpeechToTextButton
            speech={ctx.speech}
            disabled={ctx.starting()}
            start={ctx.startSpeech}
            label={t}
          />
        </Show>
      </div>
    </div>
  )
}
