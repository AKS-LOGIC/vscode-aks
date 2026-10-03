/** @jsxImportSource solid-js */
import { Show } from "solid-js"
import { Icon } from "@aks-copilot/ui/icon"
import { DeferredPopover } from "../../src/components/shared/DeferredPopover"
import { useLanguage } from "../../src/context/language"
import { ProjectSelect } from "../ProjectSelect"
import type { NewWorktreeContext } from "./context"

export function TabSwitcher(props: { ctx: NewWorktreeContext }) {
  const { t } = useLanguage()
  const ctx = props.ctx
  return (
    <div class="am-tab-switcher">
      <button
        class="am-tab-switcher-pill"
        classList={{ "am-tab-switcher-pill-active": ctx.tab() === "new" }}
        onClick={ctx.click("switch_dialog_tab", "configure_worktree_dialog", () => ctx.setTab("new"), { tab: "new" })}
        type="button"
      >
        {t("agentManager.dialog.tab.new")}
      </button>
      <button
        class="am-tab-switcher-pill"
        classList={{ "am-tab-switcher-pill-active": ctx.tab() === "import" }}
        onClick={ctx.click("switch_dialog_tab", "configure_worktree_dialog", () => ctx.setTab("import"), {
          tab: "import",
        })}
        type="button"
      >
        {t("agentManager.dialog.tab.import")}
      </button>
      {/* Project scope applies to both New and Import tabs. */}
      <Show when={ctx.showProject()}>
        <div class="am-nv-project-inline">
          <div class="am-selector-wrapper">
            <DeferredPopover
              open={ctx.projectOpen()}
              onOpenChange={ctx.setProjectOpen}
              placement="bottom-start"
              flip={false}
              sameWidth
              portal={false}
              deferDismiss
              class="am-dropdown"
              trigger={
                <button
                  class="am-selector-trigger"
                  type="button"
                  aria-label={t("agentManager.dialog.project.select")}
                  disabled={ctx.starting() || ctx.isPending()}
                >
                  <span class="am-selector-left">
                    <Icon name="folder" size="small" />
                    <Show
                      when={ctx.projectLabel()}
                      fallback={
                        <span class="am-selector-value am-selector-placeholder">
                          {t("agentManager.dialog.project.select")}
                        </span>
                      }
                    >
                      <span class="am-selector-value">{ctx.projectLabel()}</span>
                    </Show>
                  </span>
                  <span class="am-selector-right">
                    <Icon name="selector" size="small" />
                  </span>
                </button>
              }
            >
              <ProjectSelect
                projects={ctx.projects()}
                selected={ctx.project()}
                onSelect={(id: string) => {
                  ctx.track("project_select", { changed: id !== ctx.props.activeProjectId })
                  ctx.setProject(id)
                  ctx.setProjectOpen(false)
                }}
                labels={{
                  missing: t("agentManager.dialog.project.missing"),
                }}
              />
            </DeferredPopover>
          </div>
        </div>
      </Show>
    </div>
  )
}
