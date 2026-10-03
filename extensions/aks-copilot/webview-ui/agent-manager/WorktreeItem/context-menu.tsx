/** @jsxImportSource solid-js */
import { For, Show } from "solid-js"
import { ContextMenu } from "@aks-copilot/ui/context-menu"
import { Icon } from "@aks-copilot/ui/icon"
import { useLanguage } from "../../src/context/language"
import { parseBindingTokens } from "../keybind-tokens"
import { colorCss } from "../section-colors"
import { createWorktreeVisuals } from "./state"
import type { WorktreeItemProps } from "./types"

/** Right-click menu for a worktree row: rename, delete, open, update, copy, move. */
export function WorktreeContextMenu(props: { data: WorktreeItemProps }) {
  const { t } = useLanguage()
  const data = props.data
  const { blocked } = createWorktreeVisuals(data)
  return (
    <ContextMenu.Portal>
      <ContextMenu.Content class="am-ctx-menu">
        <ContextMenu.Item onSelect={() => data.onStartRename(data.label)}>
          <Icon name="edit" size="small" />
          <ContextMenu.ItemLabel>{t("agentManager.worktree.rename")}</ContextMenu.ItemLabel>
        </ContextMenu.Item>
        <Show when={!blocked()}>
          <ContextMenu.Item
            onSelect={() => {
              if (blocked()) return
              data.onCancelDelete?.()
              data.onDelete(new MouseEvent("click"))
            }}
          >
            <Icon name="trash" size="small" />
            <ContextMenu.ItemLabel>{t("agentManager.worktree.delete")}</ContextMenu.ItemLabel>
            <Show when={data.closeKeybind}>
              <span class="am-menu-shortcut">
                {parseBindingTokens(data.closeKeybind).map((token) => (
                  <kbd class="am-menu-key">{token}</kbd>
                ))}
              </span>
            </Show>
          </ContextMenu.Item>
        </Show>
        <ContextMenu.Separator />
        <ContextMenu.Item onSelect={() => data.onOpen()}>
          <Icon name="open-file" size="small" />
          <ContextMenu.ItemLabel>{t("agentManager.worktree.openInVscode")}</ContextMenu.ItemLabel>
          <Show when={data.openKeybind}>
            <span class="am-menu-shortcut">
              {parseBindingTokens(data.openKeybind).map((token) => (
                <kbd class="am-menu-key">{token}</kbd>
              ))}
            </span>
          </Show>
        </ContextMenu.Item>
        <Show when={data.onUpdateBase && !data.stale}>
          <ContextMenu.Item onSelect={() => data.onUpdateBase?.()}>
            <Icon name="branch" size="small" />
            <ContextMenu.ItemLabel>{t("agentManager.updateBase.title")}</ContextMenu.ItemLabel>
          </ContextMenu.Item>
        </Show>
        <ContextMenu.Item onSelect={() => data.onCopyPath()}>
          <Icon name="copy" size="small" />
          <ContextMenu.ItemLabel>{t("agentManager.worktree.copyPath")}</ContextMenu.ItemLabel>
        </ContextMenu.Item>
        <ContextMenu.Separator />
        <ContextMenu.Item onSelect={() => data.onMoveToNewSection?.()}>
          <Icon name="plus" size="small" />
          <ContextMenu.ItemLabel>{t("agentManager.worktree.newSection")}</ContextMenu.ItemLabel>
        </ContextMenu.Item>
        <Show when={data.sections && data.sections.length > 0}>
          <ContextMenu.Separator />
          <ContextMenu.Item onSelect={() => data.onMoveToSection?.(null)}>
            <Show when={!data.currentSectionId}>
              <Icon name="check" size="small" />
            </Show>
            <ContextMenu.ItemLabel>{t("agentManager.worktree.ungrouped")}</ContextMenu.ItemLabel>
          </ContextMenu.Item>
          <For each={data.sections}>
            {(sec) => (
              <ContextMenu.Item onSelect={() => data.onMoveToSection?.(sec.id)}>
                <Show
                  when={data.currentSectionId === sec.id}
                  fallback={
                    <span
                      class="am-color-swatch am-color-swatch-sm"
                      style={{ background: colorCss(sec.color) ?? "var(--vscode-panel-border)" }}
                    />
                  }
                >
                  <Icon name="check" size="small" />
                </Show>
                <ContextMenu.ItemLabel>{sec.name}</ContextMenu.ItemLabel>
              </ContextMenu.Item>
            )}
          </For>
        </Show>
      </ContextMenu.Content>
    </ContextMenu.Portal>
  )
}
