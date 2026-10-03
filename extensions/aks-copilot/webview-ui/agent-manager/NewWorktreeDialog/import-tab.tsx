/** @jsxImportSource solid-js */
import { Show } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { Icon } from "@aks-copilot/ui/icon"
import { Spinner } from "@aks-copilot/ui/spinner"
import { useLanguage } from "../../src/context/language"
import { BranchSelect, BranchSelectPopover } from "../../src/components/shared/BranchSelect"
import type { NewWorktreeContext } from "./context"

export function ImportTab(props: { ctx: NewWorktreeContext }) {
  const { t } = useLanguage()
  const ctx = props.ctx
  return (
    <div class="am-import-tab">
      {/* Pull Request section */}
      <div class="am-import-section">
        <span class="am-nv-config-label">{t("agentManager.import.pullRequest")}</span>
        <div class="am-pr-row">
          <div class="am-pr-input-wrapper">
            <Icon name="branch" size="small" />
            <input
              class="am-pr-input"
              type="text"
              placeholder={t("agentManager.import.pastePrUrl")}
              value={ctx.prUrl()}
              onInput={(e) => ctx.setPrUrl(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  ctx.handlePRSubmit()
                }
              }}
              disabled={ctx.isPending()}
            />
          </div>
          <Button
            variant="secondary"
            size="small"
            onClick={ctx.click("import_pull_request", "configure_worktree_dialog", ctx.handlePRSubmit)}
            disabled={!ctx.prUrl().trim() || ctx.isPending()}
          >
            <Show when={ctx.prPending()} fallback={t("agentManager.import.open")}>
              <Spinner class="am-nv-spinner" />
            </Show>
          </Button>
        </div>
      </div>

      <div class="am-import-divider" />

      {/* Branches section */}
      <div class="am-import-section">
        <span class="am-nv-config-label">{t("agentManager.import.branches")}</span>
        <div class="am-selector-wrapper">
          <BranchSelectPopover
            open={ctx.branchOpen()}
            onOpenChange={ctx.setBranchOpen}
            trigger={
              <button class="am-selector-trigger" disabled={ctx.isPending()} type="button">
                <span class="am-selector-left">
                  <Icon name="branch" size="small" />
                  <span class="am-selector-value">
                    {ctx.branchesLoading() ? t("agentManager.import.loading") : t("agentManager.import.selectBranch")}
                  </span>
                </span>
                <span class="am-selector-right">
                  <Icon name="selector" size="small" />
                </span>
              </button>
            }
          >
            <BranchSelect
              branches={ctx.filteredBranches().filter((b: any) => !b.isCheckedOut)}
              loading={ctx.branchesLoading()}
              search={ctx.branchSearch()}
              onSearch={ctx.setBranchSearch}
              onSelect={(b: { name: string }) => ctx.handleBranchSelect(b.name)}
              searchPlaceholder={t("agentManager.dialog.searchBranches")}
              loadingLabel={t("agentManager.import.loadingBranches")}
              emptyLabel={t("agentManager.import.noMatchingBranches")}
              defaultLabel={t("agentManager.dialog.branchBadge.default")}
              remoteLabel={t("agentManager.dialog.branchBadge.remote")}
            />
          </BranchSelectPopover>
        </div>
      </div>

      {/* Empty state when no branches are available */}
      <Show when={!ctx.branchesLoading() && ctx.branches().length === 0}>
        <div class="am-import-empty">
          {t("agentManager.import.noBranchesFound")}
          <br />
          {t("agentManager.import.noBranchesHint")}
        </div>
      </Show>
    </div>
  )
}
