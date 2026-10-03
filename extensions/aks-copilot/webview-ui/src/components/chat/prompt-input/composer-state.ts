import { useConfig } from "../../../context/config"
import { useIndexing } from "../../../context/indexing"
import { useLanguage } from "../../../context/language"
import { useLocalTabs } from "../../../context/local-tabs"
import { useMemory } from "../../../context/memory"
import { useProvider } from "../../../context/provider"
import { useServer } from "../../../context/server"
import { useSession } from "../../../context/session"
import { useVSCode } from "../../../context/vscode"
import { isMentionEntry } from "../../../hooks/file-mention-utils"
import { useFileMention } from "../../../hooks/useFileMention"
import { useGitChangesContext } from "../../../hooks/useGitChangesContext"
import { useImageAttachments } from "../../../hooks/useImageAttachments"
import { usePromptHistory } from "../../../hooks/usePromptHistory"
import { useTerminalContext } from "../../../hooks/useTerminalContext"
import { browserDrafts as references, drafts, imageDrafts, reviewDrafts } from "../../../utils/draft-store"
import { convertToMentionPath, insertPathMentions } from "../../../utils/path-mentions"
import { pendingDraftKey, scopeDraftKey, sessionDraftKey } from "../../../utils/prompt-drafts"
import { useGoalComposer } from "../goal/useGoalComposer"
import { MENTION_MODEL_TRIGGER } from "./constants"
import { PromptInputContext } from "./context"
import { PromptInputProps } from "./types"
import { createEffect, createMemo } from "solid-js"

export function installComposerState(input: PromptInputContext, props: PromptInputProps) {
  const session = useSession()
  input.session = session
  const tabs = useLocalTabs()
  input.tabs = tabs
  const server = useServer()
  input.server = server
  const indexing = useIndexing()
  input.indexing = indexing
  const { config, globalConfig, settings, features } = useConfig()
  input.config = config
  input.globalConfig = globalConfig
  input.settings = settings
  input.features = features
  const provider = useProvider()
  input.provider = provider
  const language = useLanguage()
  input.language = language
  const vscode = useVSCode()
  input.vscode = vscode
  const projectMemory = useMemory()
  input.projectMemory = projectMemory
  const sid = () => input.session.currentSessionID() ?? props.pendingSessionID ?? input.session.draftSessionID() ?? undefined
  input.sid = sid
  const ctx = () => {
    const id = props.boxId
    if (!id || !id.startsWith("agent-manager:")) return undefined
    const rest = id.slice("agent-manager:".length)
    return rest === "unassigned" ? undefined : rest
  }
  input.ctx = ctx
  const hasGit = () => input.server.gitInstalled()
  input.hasGit = hasGit
  const modelKeys = createMemo(() => new Set(input.provider.models().map((model) => `${model.providerID}/${model.id}`)))
  input.modelKeys = modelKeys
  const mention = useFileMention(input.vscode, input.sid, input.hasGit, props.worktrees, input.modelKeys)
  input.mention = mention
  createEffect(() => {
    if (!input.mention.modelPicker()) return
    input.mention.closeMention()
    window.dispatchEvent(new CustomEvent("openModelPicker", { detail: { source: MENTION_MODEL_TRIGGER } }))
  })
  const terminal = useTerminalContext(props.resolveEmbeddedTerminal)
  input.terminal = terminal
  const git = useGitChangesContext(input.vscode, input.ctx, input.hasGit)
  input.git = git
  const imageAttach = useImageAttachments()
  input.imageAttach = imageAttach
  input.imageAttach.setFilePathDropHandler((paths) => {
    if (input.readonly()) return
    const cwd = input.server.workspaceDirectory()
    const resolved = paths.map((p) => convertToMentionPath(p, cwd))
    const ref = input.textareaRef
    if (!ref) return
    const result = insertPathMentions(ref.value, ref.selectionStart ?? ref.value.length, resolved)
    ref.value = result.text
    input.setText(result.text)
    input.mention.addPaths(resolved, cwd)
    ref.setSelectionRange(result.pos, result.pos)
    ref.focus()
    input.adjustHeight()
  })
  const history = usePromptHistory()
  input.history = history
  let textareaRef: HTMLTextAreaElement | undefined
  input.textareaRef = textareaRef
  let highlightRef: HTMLDivElement | undefined
  input.highlightRef = highlightRef
  let dropdownRef: HTMLDivElement | undefined
  input.dropdownRef = dropdownRef
  let slashDropdownRef: HTMLDivElement | undefined
  input.slashDropdownRef = slashDropdownRef
  let containerRef: HTMLDivElement | undefined
  input.containerRef = containerRef
  const divides = (index: number) => {
    if (input.mention.mentionQuery()) return false
    const items = input.mention.mentionResults()
    const item = items.at(index)
    const next = items.at(index + 1)
    return item !== undefined && next !== undefined && isMentionEntry(item) && !isMentionEntry(next)
  }
  input.divides = divides
  const boxKey = () => props.boxId ?? "prompt:default"
  input.boxKey = boxKey
  const rawKey = () =>
    sessionDraftKey(input.session.currentSessionID()) ??
    pendingDraftKey(props.pendingSessionID ?? input.session.draftSessionID()) ??
    "new"
  input.rawKey = rawKey
  const draftKey = () => scopeDraftKey(input.boxKey(), input.rawKey())
  input.draftKey = draftKey
  const goal = useGoalComposer(input.draftKey, {
    send: (...args) => input.session.sendCommand(...args),
    fingerprint: (key) => input.fingerprint(key),
    clear: (key) => input.clearDraft(key),
  })
  input.goal = goal
  const fingerprint = (key: string) =>
    JSON.stringify(
      key === input.draftKey()
        ? [input.text().trim(), input.reviewComments(), input.imageAttach.images(), input.browsers()]
        : [
            (drafts.get(key) ?? "").trim(),
            reviewDrafts.get(key) ?? [],
            imageDrafts.get(key) ?? [],
            references.get(key) ?? [],
          ],
    )
  input.fingerprint = fingerprint
  const locked = () => !!props.edit && props.edit.sessionID === input.session.currentSessionID()
  input.locked = locked
  const readonly = () => input.locked() || (input.goal.active() && input.goal.pending())
  input.readonly = readonly
  const deferred = new Map<string, ((key: string) => void)[]>()
  input.deferred = deferred
  let flushing = false
  input.flushing = flushing
  const defer = (key: string, work: (key: string) => void) => {
    if (input.flushing || !input.goal.pending(key)) return false
    input.deferred.set(key, [...(input.deferred.get(key) ?? []), work])
    return true
  }
  input.defer = defer
}
