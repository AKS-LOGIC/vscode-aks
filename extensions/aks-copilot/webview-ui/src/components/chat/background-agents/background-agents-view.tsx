/** @jsxImportSource solid-js */

/**
 * Presentational task-header strip for background agents. All state and
 * behavior live in use-background-agents.ts; this file only renders.
 */

import { For, Show, type Component } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { AgentAvatar } from "@aks-copilot/ui/agent-avatar"
import { Icon } from "@aks-copilot/ui/icon"
import { IconButton } from "@aks-copilot/ui/icon-button"
import { Tooltip } from "@aks-copilot/ui/tooltip"
import { Spinner } from "@aks-copilot/ui/spinner"
import { useLanguage } from "../../../context/language"
import type { BackgroundAgent } from "../background-agents"
import type { BackgroundAgentsModel } from "./use-background-agents"

export const BackgroundAgentsView: Component<{ model: BackgroundAgentsModel; readonly?: boolean }> = (props) => {
  const language = useLanguage()
  const m = () => props.model

  return (
    <Show when={m().visible().length > 0}>
      <div data-component="task-header-agents">
        <div data-slot="task-header-agents-toolbar">
          <div data-slot="task-header-agents-content" ref={(el) => m().setBox(el)}>
            <Button
              data-slot="task-header-agents-summary"
              data-status={m().waiting() > 0 ? "waiting" : m().state()}
              aria-label={m().accessible()}
              variant="ghost"
              size="small"
              aria-hidden={m().count() > 0}
              tabIndex={m().count() > 0 ? -1 : 0}
              aria-expanded={m().open()}
              onClick={() => m().setOpen((value) => !value)}
            >
              <Show when={m().icon(m().state())} fallback={<Spinner />}>
                {(name) => <Icon name={name()} size="small" />}
              </Show>
              <span data-slot="task-header-todos-summary">{m().caption()}</span>
            </Button>
            <div data-slot="task-header-agents-preview" ref={(el) => m().setPreview(el)}>
              <For each={m().keys()}>
                {(id, index) => (
                  <Show when={m().visible().find((agent) => agent.jobID === id)}>
                    {(agent) => (
                      <Button
                        data-slot="task-header-agents-item"
                        data-status={agent().permission || agent().question ? "waiting" : agent().status}
                        variant="ghost"
                        size="small"
                        aria-hidden={index() >= m().count()}
                        tabIndex={index() < m().count() ? 0 : -1}
                        title={m().tooltip(agent())}
                        aria-label={m().tooltip(agent())}
                        onClick={() => m().openAgent(agent())}
                      >
                        <AgentAvatar id={agent().id} status={agent().status === "running" ? "running" : undefined} />
                        <span dir="auto">{m().label(agent())}</span>
                      </Button>
                    )}
                  </Show>
                )}
              </For>
            </div>
            <Button
              data-slot="task-header-agents-overflow"
              ref={(el) => m().setOverflow(el)}
              variant="ghost"
              size="small"
              style={{ "inset-inline-start": `${m().layout().offset}px` }}
              aria-hidden={m().count() === 0 || m().remaining() === 0}
              tabIndex={m().count() > 0 && m().remaining() > 0 ? 0 : -1}
              aria-expanded={m().open()}
              aria-label={`${m().more(m().remaining())}: ${m().accessible()}`}
              title={m().accessible()}
              onClick={() => m().setOpen((value) => !value)}
            >
              <span data-slot="task-header-agents-overflow-label">
                <span aria-hidden="true">{m().more(m().visible().length)}</span>
                <span>{m().more(m().remaining())}</span>
              </span>
            </Button>
          </div>
          <Button
            data-slot="task-header-agents-toggle"
            ref={(el) => m().setToggle(el)}
            variant="ghost"
            size="small"
            aria-label={m().accessible()}
            title={m().accessible()}
            aria-expanded={m().open()}
            onClick={() => m().setOpen((value) => !value)}
          >
            <Icon name="chevron-down" size="small" style={m().open() ? { transform: "rotate(180deg)" } : undefined} />
          </Button>
          <Show when={!props.readonly && m().running().length > 0}>
            <Button
              icon="stop"
              variant="ghost"
              size="small"
              onClick={(event: MouseEvent) => {
                for (const agent of m().running()) m().cancelAgent(event, agent)
              }}
            >
              {language.t("task.backgroundAgents.stopAll", { count: String(m().running().length) })}
            </Button>
          </Show>
          <Show when={!props.readonly && m().visible().some((agent: BackgroundAgent) => agent.status !== "running")}>
            <IconButton
              icon="close-small"
              variant="ghost"
              size="small"
              aria-label={language.t("task.backgroundAgents.clearFinished")}
              title={language.t("task.backgroundAgents.clearFinished")}
              onClick={m().hideFinished}
            />
          </Show>
          <Tooltip value={language.t("task.backgroundAgents.openAll")} placement="bottom">
            <IconButton
              icon="square-arrow-top-right"
              data-slot="task-header-agents-open-all"
              variant="ghost"
              size="small"
              aria-label={language.t("task.backgroundAgents.openAll")}
              onClick={() => m().visible().forEach(m().openAgent)}
            />
          </Tooltip>
        </div>
        <Show when={m().open()}>
          <div data-slot="task-header-todos-list" ref={(el) => m().setList(el)}>
            <Show when={m().visible().some((agent: BackgroundAgent) => agent.permission || agent.question)}>
              <div data-slot="task-header-agent-attention">
                <span>{language.t("task.backgroundAgents.waiting")}</span>
              </div>
            </Show>
            <For each={m().visible().map((agent: BackgroundAgent) => agent.jobID)}>
              {(id) => (
                <Show when={m().visible().find((agent) => agent.jobID === id)}>
                  {(agent) => (
                    <div data-slot="task-header-agent" data-status={agent().status}>
                      <AgentAvatar id={agent().id} status={agent().status === "running" ? "running" : undefined} />
                      <button
                        data-slot="task-header-agent-main"
                        title={`${language.t("task.backgroundAgents.open")}: ${m().label(agent())}`}
                        aria-label={`${language.t("task.backgroundAgents.open")}: ${m().label(agent())}`}
                        onClick={() => m().openAgent(agent())}
                      >
                        <span data-slot="task-header-agent-label" dir="auto">
                          {m().label(agent())}
                        </span>
                        <span data-slot="task-header-agent-status-label">{m().status(agent())}</span>
                        <Show when={agent().permission || agent().question}>
                          <span data-slot="task-header-agent-attention-label">
                            {language.t("task.backgroundAgents.needsInput")}
                          </span>
                        </Show>
                      </button>
                      <Show when={!props.readonly && agent().status === "running"}>
                        <Button
                          icon="stop"
                          variant="ghost"
                          size="small"
                          aria-label={`${language.t("task.backgroundAgents.cancel")}: ${m().label(agent())}`}
                          onClick={(event: MouseEvent) => m().cancelAgent(event, agent())}
                        >
                          <span data-slot="task-header-agent-action-label">
                            {language.t("task.backgroundAgents.cancel")}
                          </span>
                        </Button>
                      </Show>
                      <Show when={!props.readonly && agent().status !== "running"}>
                        <Button
                          icon="close-small"
                          variant="ghost"
                          size="small"
                          aria-label={`${language.t("task.backgroundAgents.dismiss")}: ${m().label(agent())}`}
                          onClick={(event: MouseEvent) => {
                            event.stopPropagation()
                            m().hide([agent().jobID])
                          }}
                        >
                          <span data-slot="task-header-agent-action-label">
                            {language.t("task.backgroundAgents.dismiss")}
                          </span>
                        </Button>
                      </Show>
                    </div>
                  )}
                </Show>
              )}
            </For>
          </div>
        </Show>
      </div>
    </Show>
  )
}
