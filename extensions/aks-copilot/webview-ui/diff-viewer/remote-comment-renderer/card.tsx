import { type Component } from "solid-js"
import { PRCommentCard } from "../../agent-manager/pr/PRCommentCard"
import { githubUrl, prPayload } from "../../agent-manager/pr/pr-comment-payload"
import type { ReactionController } from "../../agent-manager/pr/pr-comment-state"
import type { PRComment, PRReactionContent } from "../../../src/webview-shared/pr-types.ts"
import type { PRTarget } from "../../../src/shared/pr-comment-actions"
import { useVSCode } from "../../src/context/vscode"
import { sendReviewComments } from "../review-annotations"
import type { Entry } from "./types"

function reactionProps(ctrl: ReactionController | undefined, comment: PRComment) {
  return {
    reactionError: ctrl?.error(comment.id),
    reactions: ctrl?.list(comment.id, comment.reactions),
    reactionPending: ctrl ? (content: PRReactionContent) => ctrl.pending(comment.id, content) : undefined,
    onReaction: ctrl ? (content: PRReactionContent, add: boolean) => ctrl.toggle(comment.id, content, add) : undefined,
    replyReactionError: ctrl?.error,
    replyReactions: ctrl?.list,
    replyReactionPending: ctrl?.pending,
    onReplyReaction: ctrl?.toggle,
  }
}

export interface RemoteCardViewProps {
  item: Entry
  inline: boolean
  target?: () => PRTarget | undefined
  reactions?: ReactionController
  applySuggestions?: () => boolean
  activeTerminalId: () => string | undefined
  onSendClick?: () => void
  onOpenFile?: (file: string, line?: number) => void
  onOpenUrl?: (url: string) => void
}

export const RemoteCardView: Component<RemoteCardViewProps> = (props) => {
  const vscode = useVSCode()
  const comment = () => props.item.comment()
  const target = () => props.target?.()
  const ctrl = props.reactions?.enabled() ? props.reactions : undefined
  const reactions = reactionProps(ctrl, comment())
  return (
    <PRCommentCard
      projectId={target()?.projectId}
      worktreeId={target()?.worktreeId}
      prNumber={target()?.prNumber}
      prUrl={target()?.prUrl}
      applySuggestions={props.applySuggestions?.()}
      comment={comment()}
      resolved={props.item.pending()?.resolved ?? comment().resolved}
      pending={props.item.pending() !== undefined}
      error={props.item.error()}
      sent={props.item.sent()}
      open={props.item.open()}
      inline={props.inline}
      onToggleOpen={() => props.item.setOpen((value) => !value)}
      onToggleResolved={
        target()
          ? () => {
              const route = target()
              if (!route || props.item.pending()) return
              const next = !comment().resolved
              props.item.setError(undefined)
              props.item.setPending({ route, resolved: next })
              vscode.postMessage({
                type: next ? "agentManager.resolveComment" : "agentManager.unresolveComment",
                ...route,
                threadId: comment().threadId,
              } as never)
            }
          : undefined
      }
      onSend={() => {
        const value = comment()
        sendReviewComments([prPayload(value)], props.activeTerminalId())
        props.item.setSent(true)
        props.onSendClick?.()
      }}
      onOpenFile={
        comment().file && props.onOpenFile
          ? () =>
              props.onOpenFile?.(
                comment().file!,
                comment().outdated || comment().side === "deletions" ? undefined : comment().line,
              )
          : undefined
      }
      onOpenUrl={
        githubUrl(comment().url) && props.onOpenUrl
          ? () => props.onOpenUrl?.(githubUrl(comment().url)!)
          : undefined
      }
      {...reactions}
    />
  )
}
