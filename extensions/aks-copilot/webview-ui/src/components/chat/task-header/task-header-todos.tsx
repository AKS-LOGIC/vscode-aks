/** @jsxImportSource solid-js */

/**
 * Collapsible to-do list shown at the bottom of the task header.
 * Extracted from TaskHeader.tsx to keep that module within the LOC budget.
 */

import { For, Show, type Component, type Setter } from "solid-js"
import { Tooltip } from "@aks-copilot/ui/tooltip"
import { Icon } from "@aks-copilot/ui/icon"
import { Checkbox } from "@aks-copilot/ui/checkbox"
import { useLanguage } from "../../../context/language"
import type { Part, TodoItem } from "../../../types/messages"

interface TaskHeaderTodosProps {
  hasTodos: () => boolean
  todos: () => TodoItem[]
  open: () => boolean
  setOpen: Setter<boolean>
  summary: () => string
  allDone: () => boolean
  donePart: (idx: number) => Part | undefined
  revertTodo: (part: Part | undefined) => void
  readonly?: boolean
}

export const TaskHeaderTodos: Component<TaskHeaderTodosProps> = (props) => {
  const language = useLanguage()

  return (
    <Show when={props.hasTodos()}>
      <div data-component="task-header-todos">
        <button
          data-slot="task-header-todos-trigger"
          onClick={() => props.setOpen((v) => !v)}
          aria-expanded={props.open()}
        >
          <Icon name="checklist" size="small" />
          <span data-slot="task-header-todos-summary" data-all-done={props.allDone() ? "" : undefined}>
            {props.summary()}
          </span>
          <Icon
            name="chevron-down"
            size="small"
            data-slot="task-header-todos-arrow"
            data-open={props.open() ? "" : undefined}
          />
        </button>
        <Show when={props.open()}>
          <div data-slot="task-header-todos-list">
            <For each={props.todos()}>
              {(todo: TodoItem, idx) => {
                const part = () => (todo.status === "completed" ? props.donePart(idx()) : undefined)
                return (
                  <Tooltip value={part() ? language.t("settings.checkpoints.title") : undefined} placement="bottom">
                    <Checkbox
                      readOnly
                      checked={todo.status === "completed"}
                      onClick={props.readonly ? undefined : () => props.revertTodo(part())}
                    >
                      <span
                        data-slot="task-header-todo-content"
                        data-completed={todo.status === "completed" ? "" : undefined}
                      >
                        {todo.content}
                      </span>
                    </Checkbox>
                  </Tooltip>
                )
              }}
            </For>
          </div>
        </Show>
      </div>
    </Show>
  )
}
