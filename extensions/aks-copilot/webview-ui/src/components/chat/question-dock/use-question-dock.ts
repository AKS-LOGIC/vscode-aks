/**
 * State and behavior for QuestionDock. Extracted from the JSX-heavy component
 * file to stay within the module LOC budget.
 */

import { createEffect, createMemo } from "solid-js"
import { createStore } from "solid-js/store"
import { useSession } from "../../../context/session"
import { useLanguage } from "../../../context/language"
import type { QuestionRequest } from "../../../types/messages"
import {
  pickOutcome,
  resolveOptimisticQuestionAgent,
  resolveSelectedQuestionMode,
  toggleAnswer,
  tr,
} from "../question-dock-utils"
import { isEnterKeyCommitNotIme } from "../../../utils/ime-enter"
import { isTextControl } from "../../../utils/focus"
import { createQuestionKeyHandler } from "./question-keyboard"

export function useQuestionDock(props: { request: QuestionRequest }) {
  const session = useSession()
  const language = useLanguage()

  const questions = createMemo(() => props.request.questions)
  const single = createMemo(() => questions().length === 1 && questions()[0]?.multiple !== true)

  const [store, setStore] = createStore({
    tab: 0,
    answers: questions().map((q) => {
      const option = !q.multiple && q.options.find((opt) => opt.label === q.default)
      return option ? [option.label] : []
    }),
    custom: [] as string[],
    kinds: [] as Record<string, "option" | "custom">[],
    editing: false,
    sending: false,
    collapsed: false,
  })

  let root!: HTMLDivElement
  let prevAgent: string | undefined

  // Reset sending state and roll back the optimistic agent change on error
  createEffect(() => {
    if (session.questionErrors().has(props.request.id)) {
      setStore("sending", false)
      if (prevAgent !== undefined) {
        session.selectAgent(prevAgent)
        prevAgent = undefined
      }
    }
  })

  const question = createMemo(() => questions()[store.tab])
  const confirm = createMemo(() => !single() && store.tab === questions().length)
  const options = createMemo(() => question()?.options ?? [])
  const input = createMemo(() => store.custom[store.tab] ?? "")
  const multi = createMemo(() => question()?.multiple === true)
  const customPicked = createMemo(() => {
    if (!multi() && store.editing) return true
    const value = input()
    if (!value) return false
    if (store.kinds[store.tab]?.[value] !== "custom") return false
    return store.answers[store.tab]?.includes(value) ?? false
  })

  const total = createMemo(() => questions().length)
  const last = createMemo(() => store.tab >= total() - 1)

  const summary = createMemo(() => {
    const n = Math.min(store.tab + 1, total())
    return language.t("question.summary", { n, total: total() })
  })

  // Localized view of the current question. The wire-format `label` is preserved for reply
  // matching; only the display text goes through `tr()`.
  //
  // translateOption returns accessor functions, not plain strings. SolidJS runs the <For>
  // child callback in an untracked scope (via mapArray), so reading `language.t(...)` once
  // at construction would freeze translations at the first render. Accessors force every
  // JSX read to happen inside the binding's tracking scope, so switching the sidebar
  // language while a question dock is visible re-renders the option labels.
  const questionText = createMemo(() => tr(language.t, question()?.questionKey, question()?.question ?? ""))
  const translateOption = (opt: {
    label: string
    description?: string
    labelKey?: string
    descriptionKey?: string
  }) => ({
    label: () => tr(language.t, opt.labelKey, opt.label),
    description: () => (opt.description ? tr(language.t, opt.descriptionKey, opt.description) : ""),
  })

  const focusPrompt = () => requestAnimationFrame(() => window.dispatchEvent(new Event("focusPrompt")))

  const reply = (answers: string[][]) => {
    if (store.sending) return
    setStore("sending", true)
    session.replyToQuestion(props.request.id, answers)
    focusPrompt()
    // prevAgent is intentionally left set until either questionError (rollback)
    // or the question is dismissed (success — the question unmounts, so no cleanup needed)
  }

  const reject = () => {
    if (store.sending) return
    if (prevAgent !== undefined) {
      session.selectAgent(prevAgent)
      prevAgent = undefined
    }
    setStore("sending", true)
    session.rejectQuestion(props.request.id)
    focusPrompt()
  }

  const submit = () => {
    if (store.sending) return
    syncAgent(store.answers)
    reply(questions().map((_, i) => [...(store.answers[i] ?? [])]))
  }

  const close = () => setStore("editing", false)

  const back = () => {
    if (store.sending || store.tab <= 0) return
    setStore("tab", store.tab - 1)
    close()
  }

  const syncAgent = (answers: string[][], kinds: Record<string, "option" | "custom">[] = store.kinds) => {
    const mode = resolveSelectedQuestionMode(questions(), answers, kinds)
    const next = resolveOptimisticQuestionAgent(prevAgent, session.selectedAgent(), mode)

    prevAgent = next.base
    if (!next.agent) return
    if (next.agent === session.selectedAgent()) return
    session.selectAgent(next.agent)
  }

  const pick = (answer: string, custom = false) => {
    const answers = [...store.answers]
    answers[store.tab] = [answer]
    setStore("answers", answers)

    const kinds = [...store.kinds]
    kinds[store.tab] = { [answer]: custom ? "custom" : "option" }
    setStore("kinds", kinds)

    if (custom) {
      const inputs = [...store.custom]
      inputs[store.tab] = answer
      setStore("custom", inputs)
    }

    syncAgent(answers, kinds)

    // Cost alerts use a single affirmative option and should respond on click.
    // Normal questions keep the explicit Submit flow.
    if (single() && props.request.autoSubmit) {
      reply(answers)
      return
    }

    const outcome = pickOutcome({ single: single(), multi: multi(), custom })
    if (outcome.kind === "advance") {
      setStore("tab", store.tab + 1)
    }
  }

  const toggle = (answer: string) => {
    const next = toggleAnswer(store.answers[store.tab] ?? [], answer)
    const answers = [...store.answers]
    answers[store.tab] = next
    setStore("answers", answers)
    const kinds = [...store.kinds]
    const current = { ...(kinds[store.tab] ?? {}) }
    if (next.includes(answer)) current[answer] = "option"
    else delete current[answer]
    kinds[store.tab] = current
    setStore("kinds", kinds)
    syncAgent(answers, kinds)
  }

  const selectTab = (index: number) => {
    setStore("tab", index)
    close()
  }

  const selectCustom = () => {
    if (store.sending) return
    if (!multi()) {
      const answer = store.answers[store.tab]?.[0]
      if (answer && store.kinds[store.tab]?.[answer] !== "custom") {
        const answers = [...store.answers]
        answers[store.tab] = []
        setStore("answers", answers)

        const kinds = [...store.kinds]
        kinds[store.tab] = {}
        setStore("kinds", kinds)
        syncAgent(answers, kinds)
      }
    }
    setStore("editing", true)
  }

  const selectOption = (optIndex: number) => {
    if (store.sending) return

    if (optIndex === options().length) {
      selectCustom()
      return
    }

    const opt = options()[optIndex]
    if (!opt) return
    if (multi()) {
      toggle(opt.label)
      return
    }
    close()
    pick(opt.label)
  }

  const onKey = createQuestionKeyHandler({ single, question, submit })

  const setCustomValue = (value: string) => {
    const inputs = [...store.custom]
    inputs[store.tab] = value
    setStore("custom", inputs)
  }

  const handleCustomSubmit = (e: Event) => {
    e.preventDefault()
    if (store.sending) return

    const value = input().trim()
    if (!value) {
      close()
      return
    }

    if (multi()) {
      const existing = store.answers[store.tab] ?? []
      const next = [...existing]
      if (!next.includes(value)) next.push(value)

      const answers = [...store.answers]
      answers[store.tab] = next
      setStore("answers", answers)
      const kinds = [...store.kinds]
      const current = { ...(kinds[store.tab] ?? {}) }
      current[value] = "custom"
      kinds[store.tab] = current
      setStore("kinds", kinds)
      syncAgent(answers, kinds)
      close()
      return
    }

    pick(value, true)
    close()
    if (single()) submit()
  }

  const toggleCollapse = () => {
    const collapsing = !store.collapsed
    setStore("collapsed", collapsing)
    // When collapsing inline, the content shrinks and can leave an empty gap
    // below the viewport. Scroll the dock into view so the gap is eliminated.
    if (collapsing) {
      requestAnimationFrame(() => root?.scrollIntoView({ block: "nearest", behavior: "smooth" }))
    }
  }

  const onRoot = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault()
      e.stopPropagation()
      if (store.editing) {
        close()
        return
      }
      if (props.request.dismissResponse === "continue") {
        session.closeQuestion(props.request.id)
        return
      }
      reject()
      return
    }
    if (isEnterKeyCommitNotIme(e) && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      e.stopPropagation()
      if (store.sending) return
      if (!confirm() && (store.answers[store.tab]?.length ?? 0) === 0) return
      submit()
      return
    }
  }

  // Keep keyboard navigation when the webview already has focus, but do not
  // steal focus from the editor, terminal, or other VS Code surfaces.
  // preventScroll avoids the browser's focus-into-view behavior fighting
  // createAutoScroll (and yanking the viewport back to the dock while the
  // user has scrolled up to read earlier context).
  createEffect(() => {
    void store.tab
    if (store.collapsed || store.editing || confirm()) return
    requestAnimationFrame(() => {
      if (!document.hasFocus() || isTextControl(document.activeElement) || !root?.isConnected) return
      const selector = "button[data-slot='question-option']:not(:disabled)"
      const picked = root?.querySelector<HTMLButtonElement>(`${selector}[data-picked='true']`)
      const btn = picked ?? root?.querySelector<HTMLButtonElement>(selector)
      btn?.focus({ preventScroll: true })
    })
  })

  return {
    store,
    setRoot: (el: HTMLDivElement) => (root = el),
    setCustomValue,
    questions,
    single,
    question,
    confirm,
    options,
    input,
    multi,
    customPicked,
    last,
    summary,
    questionText,
    translateOption,
    close,
    back,
    reject,
    submit,
    selectTab,
    selectCustom,
    selectOption,
    toggleCollapse,
    onKey,
    onRoot,
    handleCustomSubmit,
  }
}
