/** @jsxImportSource solid-js */
import type { ParentProps } from "solid-js"

export function Completion(props: ParentProps<{ completed?: boolean; onEnd?: () => void }>) {
  return (
    <div
      class="am-worktree-exit"
      classList={{ "am-worktree-completed": props.completed }}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget && props.completed) props.onEnd?.()
      }}
    >
      <div class="am-worktree-exit-content">{props.children}</div>
    </div>
  )
}
