import { createSignal, type Accessor } from "solid-js"
import type { UiI18nParams } from "@aks-copilot/ui/context"
import type { ReviewComment } from "../review-comments"
import { postAllGithub, type CommentsGithub } from "../comments-github"

interface GithubSenderProps {
  comments: Accessor<ReviewComment[]>
  setComments: (comments: ReviewComment[]) => void
  preserveScroll: (run: () => void) => void
  label: (key: string, params?: UiI18nParams) => string
  onSendClick?: () => void
  commentsGithub?: CommentsGithub
}

export function createGithubSender(props: GithubSenderProps) {
  const [sendAllPending, setSendAllPending] = createSignal(false)
  const [sendAllError, setSendAllError] = createSignal<string>()

  const githubComments = () => {
    const github = props.commentsGithub
    if (!github) return []
    return props.comments().filter((comment) => {
      const context = github.resolve(comment)
      return !!context && !context.closed
    })
  }

  const sendAllGithubCount = () => githubComments().length
  const sendAllGithubAvailable = () => sendAllGithubCount() > 0

  const sendAllToGithub = async () => {
    const github = props.commentsGithub
    if (!github || sendAllPending()) return
    const pending = githubComments()
    if (pending.length === 0) return
    props.onSendClick?.()
    setSendAllPending(true)
    setSendAllError(undefined)
    const { posted, failure } = await postAllGithub(pending, github)
    if (posted.length > 0) {
      const ids = new Set(posted.map((comment) => comment.id))
      props.preserveScroll(() => props.setComments(props.comments().filter((comment) => !ids.has(comment.id))))
    }
    setSendAllPending(false)
    if (failure !== undefined || posted.length < pending.length) {
      setSendAllError(
        props.label("agentManager.review.sendAllToGithubFailed", {
          error: failure || props.label("common.requestFailed"),
        }),
      )
    }
  }

  return { sendAllGithubCount, sendAllGithubAvailable, sendAllToGithub, sendAllPending, sendAllError }
}
