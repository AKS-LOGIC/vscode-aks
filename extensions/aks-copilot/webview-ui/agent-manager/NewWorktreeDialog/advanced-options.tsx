/** @jsxImportSource solid-js */
import { Show } from "solid-js"
import { Icon } from "@aks-copilot/ui/icon"
import { useLanguage } from "../../src/context/language"
import { BranchSelect, BranchSelectPopover } from "../../src/components/shared/BranchSelect"
import type { NewWorktreeContext } from "./context"

export function AdvancedOptions(props: { ctx: NewWorktreeContext }) {
  const { t } = useLanguage()
  const ctx = props.ctx
  return (
    <>
      <button
        class="am-advanced-toggle"
        onClick={ctx.click(
          "advanced_options",
          "configure_worktree_dialog",
          () => ctx.setShowAdvanced(!ctx.showAdvanced()),
          () => ({ action: ctx.showAdvanced() ? "close" : "open" }),
        )}
        type="button"
      >
        <Icon name={ctx.showAdvanced() ? "chevron-down" : "chevron-right"} size="small" />
        <span>{t("agentManager.dialog.advancedOptions")}</span>
      </button>

      <Show when={ctx.showAdvanced()}>
        <div class="am-advanced-section">
          <div class="am-advanced-field">
            <span class="am-nv-config-label">{t("agentManager.dialog.branchName")}</span>
            <input
              class="am-advanced-input"
              type="text"
              placeholder={t("agentManager.dialog.branchNamePlaceholder")}
              value={ctx.branchName()}
              onInput={(e) => ctx.setBranchName(e.currentTarget.value)}
            />
          </div>
          <div class="am-advanced-field">
            <span class="am-nv-config-label">{t("agentManager.dialog.baseBranch")}</span>
            <div class="am-selector-wrapper">
              <BranchSelectPopover
                open={ctx.baseBranchOpen()}
                onOpenChange={(open: boolean) => {
                  ctx.setBaseBranchOpen(open)
                  if (!open) {
                    ctx.setBranchSearch("")
                    ctx.setHighlightedIndex(0)
                  }
                }}
                trigger={
                  <button class="am-selector-trigger" type="button">
                    <span class="am-selector-left">
                      <Icon name="branch" size="small" />
                      <span class="am-selector-value">{ctx.effectiveBaseBranch()}</span>
                      <Show when={!ctx.baseBranch()}>
                        <span class="am-branch-badge">{t("agentManager.dialog.branchBadge.default")}</span>
                      </Show>
                    </span>
                    <span class="am-selector-right">
                      <Icon name="selector" size="small" />
                    </span>
                  </button>
                }
              >
                <BranchSelect
                  branches={ctx.filteredBranches()}
                  loading={ctx.branchesLoading()}
                  search={ctx.branchSearch()}
                  onSearch={(v: string) => {
                    ctx.setBranchSearch(v)
                    ctx.setHighlightedIndex(0)
                  }}
                  onSelect={(b: { name: string }) => {
                    ctx.setBaseBranch(b.name)
                    ctx.setBaseBranchOpen(false)
                    ctx.setBranchSearch("")
                    ctx.setHighlightedIndex(0)
                  }}
                  onSearchKeyDown={(e: KeyboardEvent) => {
                    const items = ctx.filteredBranches()
                    if (e.key === "ArrowDown") {
                      e.preventDefault()
                      e.stopPropagation()
                      const next = Math.min(ctx.highlightedIndex() + 1, items.length - 1)
                      ctx.setHighlightedIndex(next)
                      requestAnimationFrame(() => {
                        document
                          .querySelector(`.am-branch-item[data-index="${next}"]`)
                          ?.scrollIntoView({ block: "nearest" })
                      })
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault()
                      e.stopPropagation()
                      const prev = Math.max(ctx.highlightedIndex() - 1, 0)
                      ctx.setHighlightedIndex(prev)
                      requestAnimationFrame(() => {
                        document
                          .querySelector(`.am-branch-item[data-index="${prev}"]`)
                          ?.scrollIntoView({ block: "nearest" })
                      })
                    } else if (e.key === "Enter") {
                      e.preventDefault()
                      e.stopPropagation()
                      const selected = items[ctx.highlightedIndex()]
                      if (selected) {
                        ctx.setBaseBranch(selected.name)
                        ctx.setBaseBranchOpen(false)
                        ctx.setBranchSearch("")
                        ctx.setHighlightedIndex(0)
                      }
                    } else if (e.key === "Escape") {
                      e.preventDefault()
                      e.stopPropagation()
                      ctx.setBaseBranchOpen(false)
                      ctx.setBranchSearch("")
                      ctx.setHighlightedIndex(0)
                    }
                  }}
                  selected={ctx.effectiveBaseBranch()}
                  highlighted={ctx.highlightedIndex()}
                  onHighlight={ctx.setHighlightedIndex}
                  searchPlaceholder={t("agentManager.dialog.searchBranches")}
                  emptyLabel={t("agentManager.import.noMatchingBranches")}
                  defaultLabel={t("agentManager.dialog.branchBadge.default")}
                  remoteLabel={t("agentManager.dialog.branchBadge.remote")}
                  defaultName={ctx.defaultBranch()}
                />
              </BranchSelectPopover>
            </div>
          </div>
        </div>
      </Show>
    </>
  )
}
