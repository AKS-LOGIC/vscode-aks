/** @jsxImportSource solid-js */
import { Show } from "solid-js"
import { Icon } from "@aks-copilot/ui/icon"
import { Tooltip } from "@aks-copilot/ui/tooltip"
import { DeferredPopover } from "../../src/components/shared/DeferredPopover"
import { MultiModelSelector, MAX_MULTI_VERSIONS, totalAllocations } from "../MultiModelSelector"
import { useLanguage } from "../../src/context/language"
import { VERSION_OPTIONS } from "./types"
import type { NewWorktreeContext } from "./context"

export function VersionBar(props: { ctx: NewWorktreeContext }) {
  const { t } = useLanguage()
  const ctx = props.ctx
  return (
    <Show
      when={ctx.compareMode()}
      fallback={
        <div class="am-nv-version-bar">
          <span class="am-nv-config-label">{t("agentManager.dialog.versions")}</span>
          <div class="am-nv-pills">
            {VERSION_OPTIONS.map((count) => (
              <button
                class="am-nv-pill"
                classList={{ "am-nv-pill-active": ctx.versions() === count }}
                onClick={ctx.click("version_count", "configure_worktree_dialog", () => ctx.setVersions(count), {
                  count,
                })}
                type="button"
              >
                {count}
              </button>
            ))}
            <Tooltip
              value={t("agentManager.dialog.compareModels.tooltip")}
              placement="top"
              contentClass="am-tooltip-wrap"
            >
              <button
                class="am-nv-pill am-nv-pill-compare"
                onClick={ctx.click("compare_models", "configure_worktree_dialog", () => ctx.setCompareMode(true), {
                  action: "open",
                })}
                type="button"
              >
                <Icon name="layers" size="small" />
                <span class="am-nv-pill-compare-label">{t("agentManager.dialog.compareModels")}</span>
              </button>
            </Tooltip>
          </div>
          <Show when={ctx.versions() > 1}>
            <span class="am-nv-version-hint">
              {t("agentManager.dialog.versionHint", { count: ctx.versions() })}
            </span>
          </Show>
        </div>
      }
    >
      <div class="am-nv-compare-section">
        <div class="am-nv-version-bar">
          <span class="am-nv-config-label">
            {t("agentManager.dialog.compareModels")}
            <Show when={totalAllocations(ctx.modelAllocations()) > 0}>
              <span class="am-nv-compare-count">
                {totalAllocations(ctx.modelAllocations())}/{MAX_MULTI_VERSIONS}
              </span>
            </Show>
          </span>
          <button
            class="am-nv-pill-back"
            onClick={() => {
              ctx.track("compare_models", { action: "close" })
              ctx.setCompareMode(false)
              ctx.setModelAllocations(new Map())
            }}
            type="button"
            title={t("agentManager.dialog.versions")}
          >
            <Icon name="close-small" size="small" />
          </button>
        </div>
        <DeferredPopover
          open={ctx.compareOpen()}
          onOpenChange={ctx.setCompareOpen}
          placement="top-start"
          flip={false}
          sameWidth
          portal={false}
          deferDismiss
          class="am-compare-popover"
          trigger={
            <button class="am-selector-trigger" type="button">
              <span class="am-selector-left">
                <Icon name="layers" size="small" />
                <Show
                  when={ctx.modelAllocations().size > 0}
                  fallback={
                    <span class="am-selector-value am-selector-placeholder">
                      {t("agentManager.dialog.compareModels.selectModels")}
                    </span>
                  }
                >
                  <span class="am-selector-value">
                    {[...ctx.modelAllocations().values()]
                      .map((e: any) => (e.variant ? `${e.name} (${e.variant})` : e.name))
                      .join(", ")}
                  </span>
                </Show>
              </span>
              <span class="am-selector-right">
                <Icon name="selector" size="small" />
              </span>
            </button>
          }
        >
          <MultiModelSelector allocations={ctx.modelAllocations()} onChange={ctx.setModelAllocations} />
        </DeferredPopover>
      </div>
    </Show>
  )
}
