import { Button } from "@aks-copilot/ui/button"
import { DropdownMenu } from "@aks-copilot/ui/dropdown-menu"
import { Icon } from "@aks-copilot/ui/icon"
import { Spinner } from "@aks-copilot/ui/spinner"
import { Show, For } from "solid-js"
import { label } from "./PRMerge/helpers"
import { usePRMerge } from "./PRMerge/use"
import type { Props } from "./PRMerge/types"

export function PRMerge(props: Props) {
  const m = usePRMerge(props)

  return (
    <Show when={m.merge() && props.pr.state === "open" && (props.mode === "status" || m.merge()?.canWrite)}>
      <Show
        when={props.mode === "status"}
        fallback={
          <div class="am-pr-merge-footer">
            <Show when={m.confirming()}>
              <div class="am-pr-merge-confirm" role="dialog" aria-label={m.t("agentManager.pr.merge.confirmTitle")}>
                <span>{m.t("agentManager.pr.merge.confirmDescription", { method: label(m.selected(), m.t) })}</span>
                <span class="am-pr-merge-dialog-actions">
                  <Button variant="ghost" onClick={() => m.setConfirming(false)}>
                    {m.t("agentManager.pr.merge.cancel")}
                  </Button>
                  <Button
                    variant="primary"
                    onClick={() => {
                      m.setConfirming(false)
                      m.mergePR(false)
                    }}
                  >
                    {m.t("agentManager.pr.merge.confirm")}
                  </Button>
                </span>
              </div>
            </Show>
            <Show when={!m.confirming()}>
              <Show when={m.error()}>
                <div class="am-pr-merge-error" role="alert">
                  {m.error()}
                </div>
              </Show>
              <Show
                when={m.merge()?.auto}
                fallback={
                  <div class="am-split-button" data-variant="primary" data-disabled={m.blocked() ? "" : undefined}>
                    <Button
                      variant="primary"
                      size="small"
                      class="am-pr-merge-action"
                      disabled={m.blocked()}
                      aria-busy={m.pending()}
                      onClick={() => (m.state() === "clean" ? m.confirm() : m.mergePR(true))}
                    >
                      <Show when={m.pending()}>
                        <Spinner class="am-pr-merge-spinner" />
                      </Show>
                      {m.state() === "clean"
                        ? m.t("agentManager.pr.merge.button", { method: label(m.selected(), m.t) })
                        : m.t("agentManager.pr.merge.autoButton")}
                    </Button>
                    <DropdownMenu gutter={4} placement="bottom-end">
                      <DropdownMenu.Trigger
                        class="am-split-arrow"
                        disabled={m.blocked()}
                        aria-label={m.t("agentManager.pr.merge.chooseMethod")}
                      >
                        <Icon name="chevron-down" size="small" />
                      </DropdownMenu.Trigger>
                      <DropdownMenu.Portal>
                        <DropdownMenu.Content class="am-split-menu">
                          <For each={m.methods()}>
                            {(item) => (
                              <DropdownMenu.Item onSelect={() => m.setChosen(item)}>
                                <span class="am-menu-check" aria-hidden="true">
                                  <Show when={m.selected() === item}>
                                    <Icon name="check" size="small" />
                                  </Show>
                                </span>
                                <DropdownMenu.ItemLabel>{label(item, m.t)}</DropdownMenu.ItemLabel>
                              </DropdownMenu.Item>
                            )}
                          </For>
                        </DropdownMenu.Content>
                      </DropdownMenu.Portal>
                    </DropdownMenu>
                  </div>
                }
              >
                <div class="am-pr-merge-controls">
                  <Button
                    variant="secondary"
                    size="small"
                    disabled={m.pending()}
                    aria-busy={m.pending()}
                    onClick={m.disableAuto}
                  >
                    <Show when={m.pending()}>
                      <Spinner class="am-pr-merge-spinner" />
                    </Show>
                    {m.t("agentManager.pr.merge.disableAuto")}
                  </Button>
                </div>
              </Show>
              <Show when={m.footerNote()}>
                <span class="am-pr-merge-auto-note">{m.footerNote()}</span>
              </Show>
            </Show>
          </div>
        }
      >
        <div class="am-pr-merge-block">
          <div
            class="am-pr-summary-row am-pr-row am-pr-merge-status"
            data-status={m.merge()?.mergeable === "conflicting" ? "error" : m.state()}
          >
            <div class="am-pr-summary-icon">
              <Show when={m.state() === "unknown"} fallback={<Icon name={m.statusIcon()} size="normal" />}>
                <Spinner />
              </Show>
            </div>
            <div class="am-pr-summary-main">
              <strong>{m.statusLabel()}</strong>
              <Show when={m.statusHint()}>
                <span class="am-pr-merge-hint">{m.statusHint()}</span>
              </Show>
            </div>
            <Show when={m.merge()?.mergeable === "conflicting"}>
              <Button variant="primary" size="small" disabled={m.pending()} onClick={m.fix}>
                {m.t("agentManager.pr.merge.fix")}
              </Button>
            </Show>
            <Show when={m.merge()?.mergeable !== "conflicting" && m.state() === "behind"}>
              <Button variant="primary" size="small" disabled={m.pending()} onClick={m.update}>
                {m.t("agentManager.pr.merge.update")}
              </Button>
            </Show>
          </div>
          <Show when={m.merge()?.mergeable === "conflicting"}>
            <Show when={m.loadingConflicts()}>
              <div class="am-pr-conflict-loading am-pr-row">
                <Spinner />
                <span>{m.t("agentManager.pr.merge.conflictsLoading")}</span>
              </div>
            </Show>
            <Show when={m.conflicts()?.length}>
              <div class="am-pr-conflict-files">
                <For each={m.conflicts()}>
                  {(file) => (
                    <div class="am-pr-conflict-file am-pr-row" title={file}>
                      <Icon name="file-tree" size="small" />
                      <span>{file}</span>
                    </div>
                  )}
                </For>
              </div>
            </Show>
          </Show>
        </div>
      </Show>
    </Show>
  )
}
