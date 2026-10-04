/** @jsxImportSource solid-js */
import { For, Match, Show, Switch, createMemo } from "solid-js"
import { Button } from "@aks-copilot/ui/button"
import { useLanguage } from "../../src/context/language"
import { useVSCode } from "../../src/context/vscode"
import { actionableConversation, sendConversation } from "./pr-actions"
import { commentState, createReactionController, patchCommentState } from "./pr-comment-state"
import { githubUrl, SEND_LIMIT } from "./pr-comment-payload"
import type { PRConversationComment, PRTimelineItem } from "../../../src/webview-shared/pr-types.ts"
import { PRCommentForm } from "./PRCommentForm"
import { PRDescription } from "./PRDescription"
import { PRTimelineRow } from "./PRTimelineRow"
import { SectionHeading } from "./SectionHeading"
import { PRConversationCard } from "./PRConversation/card"
import { CommitGroup } from "./PRConversation/commits"
import { groupItems } from "./PRConversation/groups"
import { EventRow, ReviewRow } from "./PRConversation/rows"

interface Props {
  prNumber: number
  prUrl: string
  items: PRTimelineItem[]
  hasEarlier?: boolean
  description?: string
  author?: string
  createdAt?: number
  projectId?: string
  worktreeId: string
  activeTerminalId?: string
  onOpenUrl?: (url: string) => void
}

export function PRConversation(props: Props) {
  const { t } = useLanguage()
  const vscode = useVSCode()
  const reactions = createReactionController({
    worktree: () => props.worktreeId,
    project: () => props.projectId,
    post: vscode.postMessage,
    onMessage: vscode.onMessage,
    fail: (error) => t("agentManager.pr.comment.reactionFailed", { error: error || t("common.requestFailed") }),
  })
  const index = createMemo(() => new Map(groupItems(props.items).map((group) => [group.id, group])))
  const state = () => commentState(props.worktreeId)
  const patch = (fn: (prev: ReturnType<typeof state>) => Partial<ReturnType<typeof state>>) =>
    patchCommentState(props.worktreeId, fn)

  const open = () => state().conversationOpen ?? true
  const setOpen = (v: boolean) => patch(() => ({ conversationOpen: v }))

  const sent = (id: string) => !!state().sent[id]
  const dismissed = (id: string) => !!state().dismissed[id]
  const expandedFor = (comment: PRConversationComment) =>
    state().expanded[comment.id] ?? (!comment.isBot && !sent(comment.id) && !dismissed(comment.id))

  const toggleOpen = (comment: PRConversationComment) => {
    const next = !expandedFor(comment)
    patch((prev) => ({ expanded: { ...prev.expanded, [comment.id]: next } }))
  }

  const toggleDismiss = (comment: PRConversationComment) => {
    const next = !dismissed(comment.id)
    patch((prev) => ({
      dismissed: { ...prev.dismissed, [comment.id]: next },
      expanded: { ...prev.expanded, [comment.id]: !next },
    }))
  }

  const toggleCommits = (id: string) => {
    const next = !(state().commitsOpen[id] ?? false)
    patch((prev) => ({ commitsOpen: { ...prev.commitsOpen, [id]: next } }))
  }

  const actionable = createMemo(() => actionableConversation(props.items, state()))

  function send(ids: string[]) {
    sendConversation(props.worktreeId, props.items, ids, state(), props.activeTerminalId)
  }

  const earlier = () => {
    const url = githubUrl(props.prUrl)
    return url && props.onOpenUrl ? () => props.onOpenUrl?.(url) : undefined
  }

  return (
    <>
      <div class="am-pr-panel-divider" />
      <div class="am-pr-panel-section">
        <SectionHeading
          title={t("agentManager.pr.conversation.title")}
          open={open()}
          onToggle={() => setOpen(!open())}
          count={props.items.length > 0 ? String(props.items.length) : undefined}
        />
        <Show when={open()}>
          <Show when={actionable().length > 1}>
            <Button variant="primary" size="small" class="am-pr-comment-send-all" onClick={() => send(actionable())}>
              {t(
                props.activeTerminalId
                  ? "agentManager.pr.conversation.sendAllToTerminal"
                  : "agentManager.pr.conversation.sendAll",
                { count: Math.min(actionable().length, SEND_LIMIT) },
              )}
            </Button>
          </Show>
          <Show when={props.description}>
            {(body) => <PRDescription body={body()} author={props.author} createdAt={props.createdAt} />}
          </Show>
          <Show when={props.hasEarlier}>
            <PRTimelineRow icon="history" label={t("agentManager.pr.timeline.earlier")} onClick={earlier()} />
          </Show>
          <div class="am-pr-panel-comment-list am-pr-col">
            <For each={[...index().keys()]}>
              {(id) => (
                <Show when={index().get(id)}>
                  {(group) => (
                    <Switch>
                      <Match when={group().comment}>
                        {(comment) => (
                          <Show
                            when={comment().kind === "review" && !comment().body.trim()}
                            fallback={
                              <PRConversationCard
                                projectId={props.projectId}
                                worktreeId={props.worktreeId}
                                prNumber={props.prNumber}
                                prUrl={props.prUrl}
                                comment={comment()}
                                open={expandedFor(comment())}
                                sent={sent(id)}
                                dismissed={dismissed(id)}
                                activeTerminalId={props.activeTerminalId}
                                onToggleOpen={() => toggleOpen(comment())}
                                onSend={() => send([id])}
                                onDismiss={() => toggleDismiss(comment())}
                                reactionError={reactions.error(id)}
                                reactions={reactions.list(id, comment().reactions)}
                                reactionPending={(content) => reactions.pending(id, content)}
                                onReaction={(content, add) => reactions.toggle(id, content, add)}
                                onOpenUrl={
                                  githubUrl(comment().url) && props.onOpenUrl
                                    ? () => props.onOpenUrl?.(githubUrl(comment().url)!)
                                    : undefined
                                }
                              />
                            }
                          >
                            <ReviewRow comment={comment()} />
                          </Show>
                        )}
                      </Match>
                      <Match when={group().commits}>
                        {(commits) => (
                          <CommitGroup
                            commits={commits()}
                            open={state().commitsOpen[id] ?? false}
                            onToggle={() => toggleCommits(id)}
                            onOpenUrl={props.onOpenUrl}
                          />
                        )}
                      </Match>
                      <Match when={group().event}>{(event) => <EventRow item={event()} />}</Match>
                    </Switch>
                  )}
                </Show>
              )}
            </For>
          </div>
          <PRCommentForm
            action="create"
            projectId={props.projectId}
            worktreeId={props.worktreeId}
            prNumber={props.prNumber}
            prUrl={props.prUrl}
          />
        </Show>
      </div>
    </>
  )
}
