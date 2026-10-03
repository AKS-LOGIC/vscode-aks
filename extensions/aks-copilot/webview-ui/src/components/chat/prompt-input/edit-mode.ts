import { indexingButtonVisible } from "../../../context/indexing-utils"
import { revertPromptState } from "../../../context/session-utils"
import { hasGitChangesMention } from "../../../hooks/git-changes-context-utils"
import { hasTerminalMention } from "../../../hooks/terminal-context-utils"
import { contextDrafts, drafts, imageDrafts, mentionDrafts, reviewDrafts, savePromptDraft } from "../../../utils/draft-store"
import { canUseSpeechToText, selectedSpeechToTextModel } from "../../speech-to-text/availability"
import { atEnd, isPromptBusy } from "../prompt-input-utils"
import { PromptInputContext } from "./context"
import { PromptInputProps } from "./types"
import { createEffect, on } from "solid-js"

export function installEditMode(input: PromptInputContext, props: PromptInputProps) {
  const isBusy = () =>
    isPromptBusy(input.session.status(), !!props.suggesting?.(), !!props.questioning?.(), input.session.submitting())
  input.isBusy = isBusy
  const showIndexing = () =>
    indexingButtonVisible(
      input.features().indexing,
      Boolean(input.settings()["indexing.showButtonWhenDisabled"] ?? true),
      input.config(),
      input.globalConfig(),
    )
  input.showIndexing = showIndexing
  const isDisabled = () => !input.server.isConnected() || input.locked() || input.goal.pending()
  input.isDisabled = isDisabled
  const canUseSpeech = () => canUseSpeechToText(input.config(), input.provider.authStates(), input.features().speechToText)
  input.canUseSpeech = canUseSpeech
  const speechModel = () => selectedSpeechToTextModel(input.config(), input.speechModels.models())
  input.speechModel = speechModel
  const hasInput = () =>
    input.text().trim().length > 0 ||
    input.imageAttach.images().length > 0 ||
    input.reviewComments().length > 0 ||
    input.browsers().length > 0 ||
    input.contexts().length > 0
  input.hasInput = hasInput
  const hasStructuredInput = (data: unknown, browser: unknown) =>
    data != null || browser != null || input.contexts().length > 0
  input.hasStructuredInput = hasStructuredInput
  const sendReady = () => !input.isDisabled() && input.goalReady() && !input.terminal.pending() && !input.git.pending() && !props.blocked?.()
  input.sendReady = sendReady
  const canContinue = () => !input.goal.active() && input.speech.state() === "idle" && !input.hasInput() && input.session.canResume()
  input.canContinue = canContinue
  const goalReady = () => !input.goal.pending() && (!input.goal.active() || (!input.enhancing() && !input.imageAttach.pending()))
  input.goalReady = goalReady
  const canSend = () =>
    input.sendReady() &&
    (input.speech.state() === "recording" ||
      (!input.speech.active() && (input.goal.active() ? input.goal.ready(input.text()) : input.hasInput() || input.canContinue())))
  input.canSend = canSend
  const canSendContinue = () => input.sendReady() && !input.speech.active() && input.canContinue()
  input.canSendContinue = canSendContinue
  const sendLabel = () => {
    if (props.blocked?.()) return input.language.t("prompt.action.send.blocked")
    if (input.speech.state() === "recording") return input.language.t("prompt.action.send.recording")
    if (input.goal.active()) return input.language.t("prompt.goal.start")
    if (input.canSendContinue()) return input.language.t("prompt.action.continue")
    return input.language.t("prompt.action.send")
  }
  input.sendLabel = sendLabel
  const showStop = () =>
    !input.goal.active() &&
    (input.isBusy() || input.session.currentSession()?.goal?.active) &&
    !input.hasInput() &&
    input.speech.state() !== "recording"
  input.showStop = showStop
  const isAtEnd = () =>
    input.textareaRef ? atEnd(input.textareaRef.selectionStart, input.textareaRef.selectionEnd, input.textareaRef.value.length) : false
  input.isAtEnd = isAtEnd
  const highlightMentions = () => {
    const paths = new Set(input.mention.mentionedPaths())
    for (const token of input.mention.mentionedSessions().keys()) paths.add(token)
    for (const token of input.mention.mentionedModels()) paths.add(token)
    if (hasTerminalMention(input.text())) paths.add("terminal")
    if (input.hasGit() && hasGitChangesMention(input.text())) paths.add("git-changes")
    return paths
  }
  input.highlightMentions = highlightMentions
  const isModelMention = (text: string) => input.mention.mentionedModels().has(text.replace(/^@/, ""))
  input.isModelMention = isModelMention
  const placeholder = () => {
    switch (input.server.connectionState()) {
      case "connecting":
        return input.language.t("prompt.placeholder.connecting")
      case "error":
        return input.language.t("prompt.placeholder.error")
      default:
        return input.language.t("prompt.placeholder.default")
    }
  }
  input.placeholder = placeholder
  const canEdit = () =>
    input.server.isConnected() && !input.hasInput() && !input.enhancing() && !input.speech.active() && !input.terminal.pending() && !input.git.pending()
  input.canEdit = canEdit
  createEffect(() => props.onEditReady?.(input.canEdit()))
  const edit = async (request: NonNullable<PromptInputProps["edit"]>) => {
    try {
      if (!input.canEdit() || request.sessionID !== input.session.currentSessionID()) return
      const parts = input.session.getParts(request.messageID)
      if (
        parts.some(
          (part) =>
            part.type !== "text" &&
            (part.type !== "file" ||
              (!part.source && !(part.mime.startsWith("image/") && part.url.startsWith("data:")))),
        )
      )
        return
      const state = revertPromptState(parts)
      if (!state.text.trim() && state.images.length === 0) return
      const key = input.draftKey()
      input.mention.closeMention()
      input.slash.close()
      input.ghost.dismiss()
      if (!(await input.session.deleteQueuedMessage(request.sessionID, request.messageID))) return
      if (!input.session.sessions().some((item) => item.id === request.sessionID)) return
      const active = input.draftKey() === key && input.textareaRef?.isConnected
      const value = [state.text, active ? input.text() : drafts.get(key)].filter(Boolean).join("\n\n")
      const images = [
        ...state.images.map((image) => ({ ...image, id: crypto.randomUUID(), filename: image.filename ?? "image" })),
        ...(active ? input.imageAttach.images() : (imageDrafts.get(key) ?? [])),
      ]
      const comments = active ? input.reviewComments() : (reviewDrafts.get(key) ?? [])
      const pastes = active ? input.paste.pastes().map((item) => item.text) : undefined
      const codeContexts = active ? input.contexts() : (contextDrafts.get(key) ?? [])
      savePromptDraft(key, value, comments, images, undefined, undefined, codeContexts, pastes)
      mentionDrafts.set(key, { paths: state.paths, sessions: state.sessions })
      if (!active) return
      input.enhanceCounter++
      input.preEnhanceText = null
      input.preEnhancePastes = null
      input.history.reset()
      input.setText(value)
      input.mention.seedFromParts(state.paths, value)
      input.mention.seedSessions(state.sessions, value)
      input.replaceReviewComments(comments)
      input.setContexts(codeContexts)
      input.imageAttach.replace(images)
      input.adjustHeight()
      input.textareaRef?.focus()
      input.textareaRef?.setSelectionRange(value.length, value.length)
    } finally {
      props.onEditComplete?.()
    }
  }
  input.edit = edit
  createEffect(
    on(
      () => props.edit,
      (request) => {
        if (request) void input.edit(request)
      },
    ),
  )
}
