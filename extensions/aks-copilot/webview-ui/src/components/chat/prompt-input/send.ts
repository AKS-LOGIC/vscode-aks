import { browserFeedbackData, formatBrowserFeedback } from "../../../../../src/shared/browser-feedback"
import { formatCodeContexts } from "../../../../../src/shared/code-context"
import { hasGitChangesMention } from "../../../hooks/git-changes-context-utils"
import { hasTerminalMention } from "../../../hooks/terminal-context-utils"
import { contextDrafts, drafts, imageDrafts, mentionDrafts, pasteDrafts, reviewDrafts, scrollDrafts } from "../../../utils/draft-store"
import { parseMemoryCommand } from "../../../utils/memory-command"
import { formatReviewCommentsMarkdown, pushInstruction } from "../../../utils/review-comment-markdown"
import { PromptInputContext } from "./context"
import { beginPending, finishPending, readTerminalContext } from "./helpers"
import { PromptInputProps } from "./types"
import { showToast } from "@aks-copilot/ui/toast"

export function installSend(input: PromptInputContext, props: PromptInputProps) {
  const handleSend = async () => {
    // Collapsed pastes are expanded to their full content before anything reads
    // the draft: sending, attachments, slash detection, and history all see the
    // real text, never the placeholder.
    const draft = input.paste.plainText(input.text()).trim()
    if (
      !input.goal.prepare(draft, () => {
        input.setText("")
        input.slash.close()
        input.ghost.dismiss()
        input.adjustHeight()
      })
    )
      return
    const objective = input.goal.active()

    const memory = objective ? undefined : parseMemoryCommand(draft)
    if (memory) {
      if (!input.runMemory(memory)) return
      input.history.append(draft)
      input.setMemoryText(memory)
      input.clearReviewComments()
      input.clear()
      input.clearContexts()
      input.imageAttach.clear()
      input.mention.closeMention()
      input.slash.close()
      drafts.delete(input.draftKey())
      reviewDrafts.delete(input.draftKey())
      contextDrafts.delete(input.draftKey())
      imageDrafts.delete(input.draftKey())
      mentionDrafts.delete(input.draftKey())
      scrollDrafts.delete(input.draftKey())
      pasteDrafts.delete(input.draftKey())
      if (input.textareaRef) input.textareaRef.style.height = "auto"
      return
    }

    // Detect slash command (hoisted for both client and server command checks).
    // Prioritize exact name matches over hint/alias matches so that a server
    // command named e.g. "continue" is not hijacked by a client alias.
    const parsed = input.command(objective ? "" : draft)
    const cmdMatch = parsed.match
    const matched = parsed.entry

    // Client-side slash command — runs locally without a backend round-trip
    if (matched?.action) {
      if (matched.enabled && !matched.enabled()) return
      input.setText("")
      input.clearReviewComments()
      input.clear()
      input.clearContexts()
      input.imageAttach.clear()
      input.mention.closeMention()
      input.slash.close()
      drafts.delete(input.draftKey())
      reviewDrafts.delete(input.draftKey())
      contextDrafts.delete(input.draftKey())
      imageDrafts.delete(input.draftKey())
      mentionDrafts.delete(input.draftKey())
      scrollDrafts.delete(input.draftKey())
      pasteDrafts.delete(input.draftKey())
      if (input.textareaRef) input.textareaRef.style.height = "auto"
      matched.action()
      return
    }

    const imgs = input.imageAttach.images()
    const pending = input.reviewComments()
    const review = pending.length > 0 ? formatReviewCommentsMarkdown(pending) : ""
    // The user's own text comes last so it can override the default push behavior.
    const push = pushInstruction(pending, input.settings()["agentManager.pushFixes"] !== false)
    const browserData = browserFeedbackData(input.browsers())
    const browserText = browserData ? formatBrowserFeedback(browserData.references) : ""
    const contextText = formatCodeContexts(input.contexts())
    const message = [review, browserText, push, contextText, draft].filter(Boolean).join("\n\n")
    if (input.canSendContinue()) {
      input.session.resume()
      return
    }
    const data = review ? { version: 1 as const, comments: pending } : undefined
    if ((!message && imgs.length === 0) || !input.sendReady() || input.speech.active()) return

    const mentionFiles = input.mention.parseFileAttachments(draft)
    const imgFiles = imgs.map((img) => ({ mime: img.mime, url: img.dataUrl, filename: img.filename }))
    const origin = input.session.currentSessionID()
    const pendingId = props.pendingSessionID ?? (!origin ? input.session.draftSessionID() : undefined)
    const id = origin ?? pendingId
    beginPending(pendingId)
    const sel = input.session.selected(id)
    const context = input.ctx()
    const key = input.draftKey()
    const stamp = input.fingerprint(key)

    const terminalFile = await input.terminal
      .resolveAttachment(message, id, readTerminalContext(props.terminalContext))
      .catch((err: Error) => {
        showToast({ variant: "error", title: "Terminal context unavailable", description: err.message })
        return undefined
      })
    if (hasTerminalMention(message) && !terminalFile) {
      finishPending(pendingId)
      return
    }

    const gitFile = await input.git.resolveAttachment(message, id, context).catch((err: Error) => {
      showToast({ variant: "error", title: "Git changes unavailable", description: err.message })
      return undefined
    })
    if (input.hasGit() && hasGitChangesMention(message) && !gitFile) {
      finishPending(pendingId)
      return
    }
    if (input.isDisabled()) {
      finishPending(pendingId)
      return
    }
    if (finishPending(pendingId)) return

    const allFiles = [
      ...mentionFiles,
      ...imgFiles,
      ...(terminalFile ? [terminalFile] : []),
      ...(gitFile ? [gitFile] : []),
    ]
    const attachments = allFiles.length > 0 ? allFiles : undefined

    if (objective) {
      input.mention.closeMention()
      input.slash.close()
      input.ghost.dismiss()
      input.goal.send(key, stamp, [
        "goal",
        `-- ${message}`,
        sel?.providerID,
        sel?.modelID,
        attachments,
        pendingId,
        context,
        origin ?? null,
      ])
      return
    }

    // Server-side slash command (cmdMatch/matched already computed above)
    if (matched && !input.hasStructuredInput(data, browserData)) {
      const args = draft.slice(cmdMatch![0].length).trim()
      const accepted = input.session.sendCommand(
        matched.name,
        args,
        sel?.providerID,
        sel?.modelID,
        attachments,
        pendingId,
        context,
        origin ?? null,
        {
          agent: matched.agent,
          model: matched.model,
          variant: matched.variant,
        },
      )
      if (!accepted) return
    } else {
      const accepted = input.session.sendMessage(
        message,
        sel?.providerID,
        sel?.modelID,
        attachments,
        pendingId,
        context,
        data,
        origin ?? null,
        browserData,
      )
      if (!accepted) return
    }

    input.clearDraft(key, draft)
  }
  input.handleSend = handleSend
}
