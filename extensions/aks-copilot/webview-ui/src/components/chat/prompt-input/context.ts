/**
 * Shared mutable surface for the PromptInput composer. Each install module
 * attaches its slice of state and behavior to this object during setup, so the
 * registration order can mirror the original component body exactly.
 *
 * Members that are consumed by typed helpers (or whose callbacks are
 * contextually typed) are declared explicitly; the index signature keeps the
 * object open for the remaining internal fields.
 */
import type { Accessor, Setter } from "solid-js"
import type { useSession } from "../../../context/session"
import type { useLocalTabs } from "../../../context/local-tabs"
import type { useServer } from "../../../context/server"
import type { useIndexing } from "../../../context/indexing"
import type { useProvider } from "../../../context/provider"
import type { useVSCode } from "../../../context/vscode"
import type { useFileMention } from "../../../hooks/useFileMention"
import type { useImageAttachments } from "../../../hooks/useImageAttachments"
import type { usePasteCollapse } from "../../../hooks/usePasteCollapse"
import type { useGhostText } from "../../../hooks/useGhostText"
import type { useSpeechToText } from "../../speech-to-text/useSpeechToText"
import type { useSlashCommand } from "../../../hooks/useSlashCommand"
import type { useGoalComposer } from "../goal/useGoalComposer"
import type { ReviewCommentEntry } from "../../../types/messages"
import type { BrowserReference } from "../../../../../src/shared/browser-feedback"
import type { CodeContext } from "../../../../../src/shared/code-context"
import type { SandboxState, SandboxDefaultState } from "../prompt-input-utils"

export interface PromptInputContext {
  session: ReturnType<typeof useSession>
  tabs: ReturnType<typeof useLocalTabs>
  server: ReturnType<typeof useServer>
  indexing: ReturnType<typeof useIndexing>
  provider: ReturnType<typeof useProvider>
  vscode: ReturnType<typeof useVSCode>
  mention: ReturnType<typeof useFileMention>
  imageAttach: ReturnType<typeof useImageAttachments>
  paste: ReturnType<typeof usePasteCollapse>
  ghost: ReturnType<typeof useGhostText>
  speech: ReturnType<typeof useSpeechToText>
  slash: ReturnType<typeof useSlashCommand>
  goal: ReturnType<typeof useGoalComposer>
  text: Accessor<string>
  setText: Setter<string>
  reviewComments: Accessor<ReviewCommentEntry[]>
  setReviewComments: Setter<ReviewCommentEntry[]>
  browsers: Accessor<BrowserReference[]>
  setBrowsers: Setter<BrowserReference[]>
  contexts: Accessor<CodeContext[]>
  setContexts: Setter<CodeContext[]>
  enhancing: Accessor<boolean>
  setEnhancing: Setter<boolean>
  autoApprove: Accessor<boolean>
  setAutoApprove: Setter<boolean>
  sandboxes: Accessor<Record<string, SandboxState>>
  setSandboxes: Setter<Record<string, SandboxState>>
  sandboxDefault: Accessor<SandboxDefaultState | undefined>
  setSandboxDefault: Setter<SandboxDefaultState | undefined>
  sandboxRequests: Accessor<Record<string, string>>
  setSandboxRequests: Setter<Record<string, string>>
  deferred: Map<string, ((key: string) => void)[]>
  defer: (key: string, work: (key: string) => void) => boolean
  boxKey: () => string
  rawKey: () => string
  draftKey: () => string
  [key: string]: any
}
