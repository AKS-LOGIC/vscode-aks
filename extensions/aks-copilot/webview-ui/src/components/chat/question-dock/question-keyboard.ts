/**
 * Keyboard handling for the question dock's option list. Split out of
 * use-question-dock.ts so both modules stay within the LOC budget.
 */

import { isEnterKeyCommitNotIme } from "../../../utils/ime-enter"
import type { QuestionRequest } from "../../../types/messages"

type Question = QuestionRequest["questions"][number]

export function createQuestionKeyHandler(deps: {
  single: () => boolean
  question: () => Question | undefined
  submit: () => void
}) {
  return (e: KeyboardEvent) => {
    if (
      deps.single() &&
      deps.question()?.options.some((opt) => opt.label === deps.question()?.default) &&
      isEnterKeyCommitNotIme(e) &&
      !e.metaKey &&
      !e.ctrlKey &&
      (e.target as HTMLElement).matches("button[data-picked='true']:not([data-custom])")
    ) {
      e.preventDefault()
      e.stopPropagation()
      deps.submit()
      return
    }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return
    if ((e.target as HTMLElement).tagName === "INPUT") return
    e.preventDefault()
    const el = e.currentTarget as HTMLElement
    const items = Array.from(
      el.querySelectorAll<HTMLButtonElement>("button[data-slot='question-option']:not(:disabled)"),
    )
    if (!items.length) return
    const idx = items.findIndex((b) => b === document.activeElement)
    const next =
      e.key === "ArrowDown"
        ? idx === -1
          ? 0
          : (idx + 1) % items.length
        : idx === -1
          ? items.length - 1
          : (idx - 1 + items.length) % items.length
    items[next]?.focus()
  }
}
