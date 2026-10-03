/**
 * QuestionDock component
 * Displays question requests from the AI assistant inline above the prompt input.
 * Uses aks-copilot-ui's DockPrompt component for proper surface styling.
 *
 * State and behavior live in question-dock/use-question-dock.ts; this file renders.
 */

import { For, Show } from "solid-js"
import type { Component } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { Icon } from "@aks-copilot/ui/icon"
import { useLanguage } from "../../context/language"
import type { QuestionRequest } from "../../types/messages"
import { tr } from "./question-dock-utils"
import { useQuestionDock } from "./question-dock/use-question-dock"

export const QuestionDock: Component<{ request: QuestionRequest }> = (props) => {
  const language = useLanguage()
  const dock = useQuestionDock(props)

  return (
    <div
      ref={(el) => dock.setRoot(el)}
      data-component="question-dock"
      data-collapsed={dock.store.collapsed ? "true" : "false"}
      data-tone={props.request.tone}
      onClick={(e: MouseEvent) => e.stopPropagation()}
      onKeyDown={dock.onRoot}
    >
      {/* Single unified header row — always visible */}
      <div data-slot="question-dock-header" onClick={dock.toggleCollapse}>
        <div data-slot="question-dock-header-content">
          <div data-slot="question-header-title">{dock.summary()}</div>
          <Show when={dock.store.collapsed}>
            <div data-slot="question-collapsed-preview" dir="auto">
              {dock.questionText()}
            </div>
          </Show>
        </div>
        <div data-slot="question-header-actions" onClick={(e: MouseEvent) => e.stopPropagation()}>
          <Show when={!dock.store.collapsed && !dock.single()}>
            <div data-slot="question-progress">
              <button
                type="button"
                data-slot="question-progress-nav"
                disabled={dock.store.sending || dock.store.tab <= 0}
                onClick={dock.back}
              >
                <Icon name="chevron-left" size="small" />
              </button>
              <button
                type="button"
                data-slot="question-progress-nav"
                disabled={
                  dock.store.sending ||
                  dock.store.tab >= dock.questions().length ||
                  (!dock.confirm() && (dock.store.answers[dock.store.tab]?.length ?? 0) === 0)
                }
                onClick={() => dock.selectTab(dock.store.tab + 1)}
              >
                <Icon name="chevron-right" size="small" />
              </button>
            </div>
          </Show>
          <button
            type="button"
            data-slot="question-collapse-toggle"
            onClick={dock.toggleCollapse}
            aria-label={dock.store.collapsed ? "Expand" : "Collapse"}
          >
            <Icon name="chevron-down" size="small" />
          </button>
        </div>
      </div>

      {/* Animated body — hidden when collapsed */}
      <div data-slot="question-dock-body" inert={dock.store.collapsed || undefined}>
        <div data-slot="question-dock-body-inner">
          <Show when={!dock.confirm()}>
            <div data-slot="question-text" dir="auto">
              {dock.questionText()}
            </div>
            <Show
              when={dock.multi()}
              fallback={<div data-slot="question-hint">{language.t("ui.question.singleHint")}</div>}
            >
              <div data-slot="question-hint">{language.t("ui.question.multiHint")}</div>
            </Show>
            <div data-slot="question-options" onKeyDown={dock.onKey}>
              <For each={dock.options()}>
                {(opt, i) => {
                  const picked = () => dock.store.answers[dock.store.tab]?.includes(opt.label) ?? false
                  const localized = dock.translateOption(opt)
                  return (
                    <button
                      data-slot="question-option"
                      data-picked={picked()}
                      disabled={dock.store.sending}
                      onClick={() => dock.selectOption(i())}
                    >
                      <span data-slot="question-option-check" aria-hidden="true">
                        <span
                          data-slot="question-option-box"
                          data-type={dock.multi() ? "checkbox" : "radio"}
                          data-picked={picked()}
                        >
                          <Show when={dock.multi()} fallback={<span data-slot="question-option-radio-dot" />}>
                            <Icon name="check-small" size="small" />
                          </Show>
                        </span>
                      </span>
                      <span data-slot="question-option-main">
                        <span data-slot="option-label" dir="auto">
                          {localized.label()}
                        </span>
                        <Show when={localized.description()}>
                          <span data-slot="option-description" dir="auto">
                            {localized.description()}
                          </span>
                        </Show>
                      </span>
                    </button>
                  )
                }}
              </For>
              <Show when={dock.question()?.custom !== false}>
                <button
                  data-slot="question-option"
                  data-custom="true"
                  data-picked={dock.customPicked()}
                  disabled={dock.store.sending}
                  onClick={() => dock.selectOption(dock.options().length)}
                >
                  <span data-slot="question-option-check" aria-hidden="true">
                    <span
                      data-slot="question-option-box"
                      data-type={dock.multi() ? "checkbox" : "radio"}
                      data-picked={dock.customPicked()}
                    >
                      <Show when={dock.multi()} fallback={<span data-slot="question-option-radio-dot" />}>
                        <Icon name="check-small" size="small" />
                      </Show>
                    </span>
                  </span>
                  <span data-slot="question-option-main">
                    <span data-slot="option-label">{language.t("ui.messagePart.option.typeOwnAnswer")}</span>
                    <Show when={!dock.store.editing}>
                      <span data-slot="option-description" data-placeholder={!dock.input()}>
                        {dock.input() || language.t("ui.question.custom.placeholder")}
                      </span>
                    </Show>
                  </span>
                </button>
                <Show when={dock.store.editing}>
                  <form data-slot="custom-input-form" onSubmit={dock.handleCustomSubmit}>
                    <input
                      ref={(el) => {
                        setTimeout(() => {
                          if (!document.hasFocus()) return
                          el.focus()
                        }, 0)
                      }}
                      type="text"
                      data-slot="custom-input"
                      placeholder={language.t("ui.question.custom.placeholder")}
                      value={dock.input()}
                      disabled={dock.store.sending}
                      onFocus={dock.selectCustom}
                      onInput={(e) => dock.setCustomValue(e.currentTarget.value)}
                    />
                    <Button type="submit" variant="primary" size="small" disabled={dock.store.sending}>
                      {dock.multi() ? language.t("ui.common.add") : language.t("ui.common.submit")}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="small"
                      disabled={dock.store.sending}
                      onClick={dock.close}
                    >
                      {language.t("ui.common.cancel")}
                    </Button>
                  </form>
                </Show>
              </Show>
            </div>
          </Show>

          <Show when={dock.confirm()}>
            <div data-slot="question-review">
              <div data-slot="review-title">{language.t("ui.messagePart.review.title")}</div>
              <For each={dock.questions()}>
                {(q, index) => {
                  const value = () => dock.store.answers[index()]?.join(", ") ?? ""
                  const answered = () => Boolean(value())
                  return (
                    <div data-slot="review-item">
                      <span data-slot="review-label" dir="auto">
                        {tr(language.t, q.questionKey, q.question)}
                      </span>
                      <span data-slot="review-value" data-answered={answered()} dir="auto">
                        {answered() ? value() : language.t("ui.question.review.notAnswered")}
                      </span>
                    </div>
                  )
                }}
              </For>
            </div>
          </Show>

          {/* Footer row — inside the same box */}
          <div data-slot="question-dock-footer">
            <Button variant="ghost" size="small" onClick={dock.reject} disabled={dock.store.sending}>
              {props.request.rejectLabel ?? language.t("ui.common.dismiss")}
            </Button>
            <Show when={!dock.store.editing}>
              <div data-slot="question-footer-actions">
                <Show when={dock.store.tab > 0}>
                  <Button variant="secondary" size="small" onClick={dock.back} disabled={dock.store.sending}>
                    {language.t("ui.common.back")}
                  </Button>
                </Show>
                <Show
                  when={dock.confirm()}
                  fallback={
                    <Button
                      variant={dock.last() && dock.single() ? "primary" : "secondary"}
                      size="small"
                      onClick={
                        dock.last() && dock.single() ? dock.submit : () => dock.selectTab(dock.store.tab + 1)
                      }
                      disabled={
                        dock.store.sending || (!dock.confirm() && (dock.store.answers[dock.store.tab]?.length ?? 0) === 0)
                      }
                    >
                      {dock.last() && dock.single()
                        ? language.t("ui.common.submit")
                        : dock.last()
                          ? language.t("common.review")
                          : language.t("ui.common.next")}
                    </Button>
                  }
                >
                  <Button variant="primary" size="small" onClick={dock.submit} disabled={dock.store.sending}>
                    {language.t("ui.common.submit")}
                  </Button>
                </Show>
              </div>
            </Show>
          </div>
        </div>
      </div>
    </div>
  )
}
