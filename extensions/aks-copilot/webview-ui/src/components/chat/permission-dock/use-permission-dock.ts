/**
 * State and behavior for PermissionDock. Kept separate from the JSX-heavy
 * component file to stay within the module LOC budget.
 */

import { createEffect, createMemo, createSignal, onCleanup } from "solid-js"
import { useSession } from "../../../context/session"
import { useLanguage } from "../../../context/language"
import { useConfig } from "../../../context/config"
import {
  describePatterns,
  describeRule,
  displaySkillCommand,
  savedRuleStates,
  type RuleDecision,
} from "../permission-dock-utils"
import { permissionDiffs } from "../permission-diff-utils"
import { normalizeUrls } from "@aks-copilot/cli/kilocode/util/url"
import type { PermissionRequest } from "../../../types/messages"
import { isEnterKeyCommitNotIme } from "../../../utils/ime-enter"

let rulesExpandedPreference = false

export function usePermissionDock(props: {
  request: PermissionRequest
  responding: boolean
  onDecide: (
    permissionID: string,
    response: "once" | "reject",
    approvedAlways: string[],
    deniedAlways: string[],
    feedback?: string,
  ) => void
}) {
  const session = useSession()
  const language = useLanguage()
  const { config } = useConfig()

  const fromChild = () => props.request.sessionID !== session.currentSessionID()
  // Skill shell batches are never persisted, so they show no auto-approve rules. The command
  // list is only shown for the bash ask; the sibling external_directory ask (same skillShell
  // metadata) keeps its normal directory rendering.
  const skillShell = () => props.request.args?.skillShell === true
  const skillShellCommands = () =>
    skillShell() && props.request.toolName === "bash" ? (props.request.args?.commands ?? []) : []
  // Bash sends fine-grained rules via metadata.rules; other tools use the always array.
  const rules = () => props.request.args?.rules ?? props.request.always ?? []
  // Rules like "git *" or "git log *" — strip the trailing wildcard for display.
  // A bare "*" (global wildcard) becomes empty so only the tool name shows.
  const label = (rule: string) => (rule === "*" ? "" : rule.replace(/ \*$/, ""))
  const command = () => {
    const cmd = props.request.args?.command
    if (typeof cmd !== "string") return undefined
    // Normalize IDN/Unicode hostnames to punycode ASCII to prevent homograph attacks.
    return normalizeUrls(cmd)
  }
  const text = (rule: string) => (command() ? label(rule) : describeRule(props.request.toolName, rule, language.t))
  const external = () => props.request.toolName === "external_directory"
  const sandboxEscalation = () => props.request.toolName === "sandbox_escalation"
  const cmdDescription = () => {
    const val = props.request.args?.description
    return typeof val === "string" && val.length > 0 ? val : undefined
  }
  const description = createMemo(() =>
    command() ? null : describePatterns(props.request.toolName, props.request.patterns, language.t),
  )

  // Dynamic MCP tools send their resolved input as metadata.mcpInput so the full
  // request, including nested objects and arrays, is inspectable before approval.
  const input = () => {
    const value = props.request.args?.mcpInput
    if (!value || typeof value !== "object") return undefined
    if (Object.keys(value).length === 0) return undefined
    return JSON.stringify(value, null, 2)
  }

  const diffs = createMemo(() => permissionDiffs(props.request))

  // Pre-populate toggle states from existing config rules so previously
  // approved/denied patterns show their saved state immediately.
  const saved = config().permission?.[props.request.toolName]
  const loadState = savedRuleStates(rules(), saved)
  // Saved rules are display-only; only explicit toggles can grant new permissions.
  const [decisions, setDecisions] = createSignal<Record<number, RuleDecision>>({})
  const [expanded, setExpanded] = createSignal(rulesExpandedPreference)
  // Rejecting is a two-step flow: Deny reveals an optional feedback field, then Reject confirms.
  const [rejecting, setRejecting] = createSignal(false)
  const [feedback, setFeedback] = createSignal("")

  let root!: HTMLDivElement
  let feedbackRef: HTMLTextAreaElement | undefined

  createEffect(() => {
    void props.request.id
    setRejecting(false)
    setFeedback("")
  })

  const hasRules = () => rules().length > 0 && !skillShell()

  const toggleExpanded = () => {
    const next = !expanded()
    rulesExpandedPreference = next
    setExpanded(next)
  }

  const collectRules = () => {
    const all = rules()
    const approved: string[] = []
    const denied: string[] = []
    for (const [i, d] of Object.entries(decisions())) {
      const rule = all[Number(i)]
      if (!rule) continue
      if (d === "approved") approved.push(rule)
      else if (d === "denied") denied.push(rule)
    }
    return { approved, denied }
  }

  const toggleRule = (index: number, decision: RuleDecision) => {
    const current = decisions()[index] ?? loadState[index] ?? "pending"
    const next = current === decision ? "pending" : decision
    const updated = { ...decisions(), [index]: next }
    setDecisions(updated)
  }

  const decision = (index: number): RuleDecision => decisions()[index] ?? loadState[index] ?? "pending"

  const approveTooltip = (index: number) =>
    decision(index) === "approved"
      ? language.t("ui.permission.rule.removeFromAllowed")
      : language.t("ui.permission.rule.addToAllowed")

  const denyTooltip = (index: number) =>
    decision(index) === "denied"
      ? language.t("ui.permission.rule.removeFromDenied")
      : language.t("ui.permission.rule.addToDenied")

  const toolDescription = () => {
    const key = `settings.permissions.tool.${props.request.toolName}.description`
    const value = language.t(key as Parameters<typeof language.t>[0])
    if (value === key) return ""
    return value
  }

  const title = () => {
    if (sandboxEscalation()) return language.t("notification.permission.titleSandboxEscalation")
    const skill = props.request.args?.skill
    if (skillShell() && typeof skill === "string" && skill.length > 0)
      // Escape the untrusted skill name so bidi/control chars can't reorder the header text.
      return language.t("notification.permission.titleSkillShell", { skill: displaySkillCommand(skill) })
    return fromChild()
      ? language.t("notification.permission.titleSubagent")
      : language.t("notification.permission.title")
  }

  const focusPrompt = () => requestAnimationFrame(() => window.dispatchEvent(new Event("focusPrompt")))

  const submit = (response: "once" | "reject") => {
    if (props.responding) return
    const { approved, denied } = collectRules()
    props.onDecide(props.request.id, response, approved, denied, response === "reject" ? feedback() : undefined)
    setRejecting(false)
    setFeedback("")
    focusPrompt()
  }

  const startReject = () => {
    if (props.responding) return
    setRejecting(true)
    requestAnimationFrame(() => feedbackRef?.focus())
  }

  const cancelReject = () => {
    setRejecting(false)
    setFeedback("")
    focusPrompt()
  }

  const element = (e: KeyboardEvent) => (e.target instanceof Element ? e.target : undefined)

  const control = (target: Element | undefined) =>
    !!target?.closest(
      "button, input, select, textarea, a[href], [contenteditable='true'], [role='button'], [role='menu'], [role='menuitem'], [role='listbox'], [role='option'], [role='combobox'], [role='textbox']",
    )

  const plain = (e: KeyboardEvent) => isEnterKeyCommitNotIme(e) && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey

  const skip = (e: KeyboardEvent, target: Element | undefined) => {
    const local = !!target?.closest("[data-component='permission-shortcuts']")
    const prompt = !!target?.closest("textarea.prompt-input")
    const modal = !!target?.closest("[data-component='dialog'], [data-component='dropdown-menu-content']")
    if (local) return e.key === "Enter"
    if (modal) return true
    if (prompt) return false
    return control(target)
  }

  const handle = (e: KeyboardEvent, response: "once" | "reject") => {
    e.preventDefault()
    e.stopPropagation()
    submit(response)
  }

  const escape = (e: KeyboardEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (rejecting()) {
      cancelReject()
      return
    }
    startReject()
  }

  const onRoot = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      escape(e)
      return
    }
  }

  const onKey = (e: KeyboardEvent) => {
    if (!document.hasFocus()) return
    if (e.defaultPrevented) return
    if (root.getClientRects().length === 0) return

    const target = element(e)

    // Preserve normal Enter behavior for controls inside the permission card,
    // while allowing the shortcut when the prompt input still has focus.
    if (skip(e, target)) return

    if (e.key === "Escape") {
      escape(e)
      return
    }

    if (plain(e) && !rejecting()) {
      handle(e, "once")
      return
    }
  }

  // Listen only while this permission is rendered. This keeps shortcuts working
  // when the prompt input owns focus without forcing focus onto the dock.
  createEffect(() => {
    void props.request.id
    document.addEventListener("keydown", onKey, true)
    onCleanup(() => document.removeEventListener("keydown", onKey, true))
  })

  return {
    setRoot: (el: HTMLDivElement) => (root = el),
    setFeedbackRef: (el: HTMLTextAreaElement) => (feedbackRef = el),
    fromChild,
    skillShell,
    skillShellCommands,
    rules,
    text,
    command,
    external,
    sandboxEscalation,
    cmdDescription,
    description,
    input,
    diffs,
    expanded,
    toggleExpanded,
    rejecting,
    feedback,
    setFeedback,
    hasRules,
    toggleRule,
    decision,
    approveTooltip,
    denyTooltip,
    toolDescription,
    title,
    submit,
    startReject,
    cancelReject,
    onRoot,
  }
}
