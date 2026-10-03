/** @jsxImportSource solid-js */
import { Show } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { Spinner } from "@aks-copilot/ui/spinner"
import { useLanguage } from "../../src/context/language"
import { PromptPanel } from "./prompt-panel"
import { AdvancedOptions } from "./advanced-options"
import { VersionBar } from "./version-bar"
import type { NewWorktreeContext } from "./context"

export function NewTab(props: { ctx: NewWorktreeContext }) {
  const { t } = useLanguage()
  const ctx = props.ctx
  return (
    <div class="am-nv-dialog" onKeyDown={ctx.handleKeyDown}>
      <div class="am-nv-dialog-content">
        <input
          class="am-nv-name-input"
          placeholder={t("agentManager.dialog.namePlaceholder")}
          value={ctx.name()}
          onInput={(e) => ctx.setName(e.currentTarget.value)}
        />
        <PromptPanel ctx={ctx} />
        <AdvancedOptions ctx={ctx} />
        <VersionBar ctx={ctx} />
      </div>
      {/* Submit button — fixed footer, always visible */}
      <div class="am-nv-dialog-footer">
        <Button
          variant="primary"
          size="large"
          class="am-nv-submit"
          onClick={ctx.click("create_worktree", "configure_worktree_dialog", ctx.handleSubmit, () => ({
            mode: ctx.mode(),
            versionCount: ctx.total(),
            advanced: ctx.showAdvanced(),
            customBranch: ctx.showAdvanced() && !!ctx.branchName().trim(),
            customBase: ctx.showAdvanced() && !!ctx.baseBranch(),
            hasPrompt: !!ctx.prompt().trim(),
            hasAttachments: ctx.imageAttach.images().length > 0,
          }))}
          disabled={!ctx.canSubmit()}
        >
          <Show
            when={!ctx.starting()}
            fallback={
              <>
                <Spinner class="am-nv-spinner" />
                <span>{t("agentManager.dialog.creating")}</span>
              </>
            }
          >
            {ctx.goalMode() ? t("prompt.goal.start") : t("agentManager.dialog.createWorktree")}
          </Show>
        </Button>
      </div>
    </div>
  )
}
