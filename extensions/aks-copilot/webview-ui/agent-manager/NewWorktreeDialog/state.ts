import { createEffect, createSignal, onCleanup } from "solid-js"
import { useVSCode } from "../../src/context/vscode"
import { useServer } from "../../src/context/server"
import { useSession } from "../../src/context/session"
import { useProvider } from "../../src/context/provider"
import { useConfig } from "../../src/context/config"
import { useLanguage } from "../../src/context/language"
import { useSpeechToText } from "../../src/components/speech-to-text/useSpeechToText"
import { useSpeechToTextModels } from "../../src/context/speech-to-text-models"
import { canUseSpeechToText, selectedSpeechToTextModel } from "../../src/components/speech-to-text/availability"
import { cycleAgent } from "../../src/context/session-agent"
import { createDialogPreferences } from "../new-worktree-models"
import { tracker } from "../telemetry"
import type { NewWorktreeContext } from "./context"
import type { DialogTab, Model, NewWorktreeProps, VersionCount } from "./types"
import { readDialogSelections, restoreAgent, VERSION_OPTIONS } from "./types"
import type { BranchInfo } from "../../src/types/messages"
import type { ModelAllocations } from "../MultiModelSelector"

export function createDialogState(props: NewWorktreeProps): NewWorktreeContext {
  const ctx = { props, VERSION_OPTIONS } as NewWorktreeContext
  const { t } = useLanguage()
  const vscode = useVSCode()
  const server = useServer()
  const session = useSession()
  const provider = useProvider()
  const { config, globalConfig, features, settings } = useConfig()

  Object.assign(ctx, { t, vscode, server, session, provider, config, globalConfig, features, settings })
  ctx.metrics = tracker(vscode)
  ctx.track = (button: string, properties?: Record<string, string | number | boolean | undefined>) =>
    ctx.metrics.track(button, "configure_worktree_dialog", properties)
  ctx.click = ctx.metrics.click

  const [tab, setTab] = createSignal<DialogTab>("new")
  const [project, setProject] = createSignal(props.projectId ?? props.activeProjectId)
  const [projectOpen, setProjectOpen] = createSignal(false)
  const projects = () => props.projects?.() ?? []
  const showProject = () => projects().length > 0
  const projectLabel = () => projects().find((item) => item.id === project())?.label ?? ""
  const base = () => {
    const id = project()
    return id ? props.defaultBase?.(id) : undefined
  }

  const [branches, setBranches] = createSignal<BranchInfo[]>([])
  const [branchesLoading, setBranchesLoading] = createSignal(false)
  const [defaultBranch, setDefaultBranch] = createSignal(base() ?? "main")
  const [branchSearch, setBranchSearch] = createSignal("")

  const [name, setName] = createSignal("")
  const cached = vscode.getState<Record<string, unknown>>()
  const [prompt, setPrompt] = createSignal((cached?.advancedDialogPrompt as string) ?? "")
  const saved = readDialogSelections(cached?.advancedDialogSelections)
  const [versions, setVersions] = createSignal<VersionCount>(1)
  const [compareMode, setCompareMode] = createSignal(false)
  const initialAgent = restoreAgent(saved.agent, session.agents(), session.selectedAgent())
  const preferences = createDialogPreferences({
    saved,
    agent: initialAgent,
    fallback: session.modelForAgent,
    effort: session.variantPreference,
    preferred: session.preferredSelection,
    hydrated: session.preferencesReady,
    ready: provider.ready,
    valid: provider.isModelValid,
    variants: (value: Model) => Object.keys(provider.findModel(value)?.variants ?? {}),
    compare: compareMode,
    remember: session.rememberSelection,
  })
  const { selection, model, agent, variants, effectiveVariant, selectAgent, selectModel, selectVariant } = preferences
  const [modelAllocations, setModelAllocations] = createSignal<ModelAllocations>(new Map())
  const [starting, setStarting] = createSignal(false)
  const [goalMode, setGoalMode] = createSignal(false)
  const [enhancing, setEnhancing] = createSignal(false)
  const [showAdvanced, setShowAdvanced] = createSignal(false)
  const [branchName, setBranchName] = createSignal("")
  const [baseBranch, setBaseBranch] = createSignal<string | null>(null)
  const [baseBranchOpen, setBaseBranchOpen] = createSignal(false)
  const [compareOpen, setCompareOpen] = createSignal(false)
  const [highlightedIndex, setHighlightedIndex] = createSignal(0)
  const [sandbox, setSandbox] = createSignal<boolean | undefined>(saved.sandbox)
  const [sandboxDefault, setSandboxDefault] = createSignal<boolean | undefined>()
  const [sandboxOverride, setSandboxOverride] = createSignal<boolean | undefined>()
  const [sandboxAvailable, setSandboxAvailable] = createSignal(true)
  const [sandboxReason, setSandboxReason] = createSignal<string | undefined>()
  const [sandboxRevision, setSandboxRevision] = createSignal(-1)
  const sandboxRequestID = crypto.randomUUID()
  const sandboxVisible = () => features().sandboxControls && globalConfig().sandbox?.enabled === true
  const speech = useSpeechToText(vscode, server, { t })
  const speechModels = useSpeechToTextModels()
  const canUseSpeech = () => canUseSpeechToText(config(), provider.authStates(), features().speechToText)
  const speechModel = () => selectedSpeechToTextModel(config(), speechModels.models())
  ctx.prior = null as string | null
  ctx.request = undefined as string | undefined
  const cancel = () => {
    ctx.prior = null
    ctx.request = undefined
    setEnhancing(false)
  }

  const cycle = (direction: 1 | -1) => {
    cycleAgent({
      agents: session.agents(),
      direction,
      selected: () => agent(),
      select: selectAgent,
    })
  }

  createEffect(() => {
    if (tab() !== "new") return
    const dispose = props.mode.register(cycle)
    onCleanup(dispose)
  })

  const effectiveBaseBranch = () => baseBranch() ?? defaultBranch()
  const filteredBranches = () => {
    const search = branchSearch().toLowerCase()
    if (!search) return branches()
    return branches().filter((b) => b.name.toLowerCase().includes(search))
  }

  Object.assign(ctx, {
    tab,
    setTab,
    project,
    setProject,
    projectOpen,
    setProjectOpen,
    projects,
    showProject,
    projectLabel,
    base,
    branches,
    setBranches,
    branchesLoading,
    setBranchesLoading,
    defaultBranch,
    setDefaultBranch,
    branchSearch,
    setBranchSearch,
    name,
    setName,
    cached,
    prompt,
    setPrompt,
    saved,
    preferences,
    selection,
    model,
    agent,
    variants,
    effectiveVariant,
    selectAgent,
    selectModel,
    selectVariant,
    modelAllocations,
    setModelAllocations,
    versions,
    setVersions,
    compareMode,
    setCompareMode,
    starting,
    setStarting,
    goalMode,
    setGoalMode,
    enhancing,
    setEnhancing,
    showAdvanced,
    setShowAdvanced,
    branchName,
    setBranchName,
    baseBranch,
    setBaseBranch,
    baseBranchOpen,
    setBaseBranchOpen,
    compareOpen,
    setCompareOpen,
    highlightedIndex,
    setHighlightedIndex,
    sandbox,
    setSandbox,
    sandboxDefault,
    setSandboxDefault,
    sandboxOverride,
    setSandboxOverride,
    sandboxAvailable,
    setSandboxAvailable,
    sandboxReason,
    setSandboxReason,
    sandboxRevision,
    setSandboxRevision,
    sandboxRequestID,
    sandboxVisible,
    speech,
    speechModels,
    canUseSpeech,
    speechModel,
    cancel,
    effectiveBaseBranch,
    filteredBranches,
  })
  return ctx
}
