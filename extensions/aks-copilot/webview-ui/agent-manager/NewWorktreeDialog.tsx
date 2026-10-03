// New Worktree dialog — prompt, versions, model, mode, import tab

/** @jsxImportSource solid-js */

import { Show, type Component } from "solid-js"
import { Dialog } from "@aks-copilot/ui/dialog"
import { useNewWorktreeDialog } from "./NewWorktreeDialog/install"
import { TabSwitcher } from "./NewWorktreeDialog/tab-switcher"
import { NewTab } from "./NewWorktreeDialog/new-tab"
import { ImportTab } from "./NewWorktreeDialog/import-tab"
import type { NewWorktreeProps } from "./NewWorktreeDialog/types"

export const NewWorktreeDialog: Component<NewWorktreeProps> = (props) => {
  const ctx = useNewWorktreeDialog(props)
  return (
    <Dialog title={ctx.t("agentManager.dialog.openWorktree")} fit>
      <TabSwitcher ctx={ctx} />
      <Show when={ctx.tab() === "new"}>
        <NewTab ctx={ctx} />
      </Show>
      <Show when={ctx.tab() === "import"}>
        <ImportTab ctx={ctx} />
      </Show>
    </Dialog>
  )
}
