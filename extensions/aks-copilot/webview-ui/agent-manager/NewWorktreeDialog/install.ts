import type { NewWorktreeContext } from "./context"
import type { NewWorktreeProps } from "./types"
import { createDialogState } from "./state"
import { installSandbox } from "./sandbox"
import { installComposer } from "./composer"
import { installKeyboard } from "./keyboard"
import { installSubmit } from "./submit"
import { installImportTab } from "./import-setup"
import { installLifecycle } from "./lifecycle"

export function useNewWorktreeDialog(props: NewWorktreeProps): NewWorktreeContext {
  const ctx = createDialogState(props)
  installSandbox(ctx)
  installComposer(ctx)
  installKeyboard(ctx)
  installSubmit(ctx)
  installImportTab(ctx)
  installLifecycle(ctx)
  return ctx
}
