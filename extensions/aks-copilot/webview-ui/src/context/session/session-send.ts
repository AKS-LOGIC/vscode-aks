/**
 * Message and command sending, including cloud import-then-send.
 */
import { Identifier } from "../../utils/id"
import { goalControl } from "../../../../src/aks-copilot-provider/command-completion"
import { parseModelString } from "../../../../src/shared/provider-model"
import { getSelected } from "../session-model-store"
import type { BrowserFeedbackData } from "../../../../src/shared/browser-feedback"
import type { ReviewMessageData } from "../../../../src/shared/review-comments"
import type { FileAttachment, ModelSelection } from "../../types/messages"
import type { SessionRuntime, SessionRuntimeDeps } from "./runtime"

export function createSessionSend(rt: SessionRuntime, deps: SessionRuntimeDeps) {
  const { post, isConnected } = deps
  const {
    setStore,
    currentSessionID,
    draftSessionID,
    setDraftSessionID,
    setUserClearedSession,
    cloudPreviewId,
    environment,
    preferences,
    pendingAgentSelection,
    defaultAgent,
  } = rt

  function sendMessage(
    text: string,
    providerID?: string,
    modelID?: string,
    files?: FileAttachment[],
    draftID?: string,
    context?: string,
    review?: ReviewMessageData,
    origin?: string | null,
    browserFeedback?: BrowserFeedbackData,
    injectedTitle?: string,
  ): boolean {
    if (!isConnected()) {
      console.warn("[aks-copilot New] Cannot send message: not connected")
      return false
    }

    const messageID = Identifier.ascending("message")

    const sid = origin === undefined ? currentSessionID() : (origin ?? undefined)
    const selection = providerID && modelID ? { providerID, modelID } : rt.selected(draftID ?? sid)
    if (!rt.available(selection)) return false
    rt.recordModelUsage(selection.providerID, selection.modelID)
    const preview = sid?.startsWith("cloud:")
      ? sid.slice("cloud:".length)
      : origin === undefined
        ? cloudPreviewId()
        : null
    if (preview) {
      const scope = draftID ?? sid
      const settings = rt.submission(scope, selection)
      post({
        type: "importAndSend",
        cloudSessionId: preview,
        text,
        messageID,
        providerID: settings.model?.providerID,
        modelID: settings.model?.modelID,
        agent: settings.agent,
        variant: settings.variant,
        files,
        review,
        browserFeedback,
        injectedTitle,
      })
      return true
    }

    rt.dismiss(sid)

    const effectiveDraftID = !sid && !draftID ? crypto.randomUUID() : draftID
    const scope = effectiveDraftID ?? sid
    if (!sid && !draftID && effectiveDraftID) rt.agentDrafts.seed(effectiveDraftID)
    if (scope) {
      if (!sid && (!draftID || draftSessionID() === scope)) {
        setUserClearedSession(false)
        setDraftSessionID(scope)
      }
    }
    const settings = rt.submission(scope, selection)

    rt.submit({
      type: "sendMessage",
      text,
      messageID,
      sessionID: sid,
      draftID: effectiveDraftID,
      providerID: settings.model?.providerID,
      modelID: settings.model?.modelID,
      agent: settings.agent,
      variant: settings.variant,
      files,
      review,
      browserFeedback,
      agentManagerContext: context,
      injectedTitle,
    })
    return true
  }

  function sendCommand(
    command: string,
    args: string,
    providerID?: string,
    modelID?: string,
    files?: FileAttachment[],
    draftID?: string,
    context?: string,
    origin?: string | null,
    overrides?: { agent?: string; model?: string; variant?: string; messageID?: string },
    projectId?: string,
  ): boolean {
    if (!isConnected()) {
      console.warn("[aks-copilot New] Cannot send command: not connected")
      return false
    }

    const sid = origin === undefined ? currentSessionID() : (origin ?? undefined)
    const control = goalControl(command, args)
    const effectiveSelection: ModelSelection | null = (() => {
      if (control) return null
      if (overrides?.model) return parseModelString(overrides.model)
      const scope = draftID ?? sid
      const model = scope
        ? rt.selected(scope)
        : getSelected(preferences(), environment(), undefined, pendingAgentSelection() ?? defaultAgent())
      return model ?? (providerID && modelID ? { providerID, modelID } : null)
    })()
    if (!control && !rt.available(effectiveSelection)) return false

    const effectiveDraftID = !sid && !draftID ? crypto.randomUUID() : draftID
    const scope = effectiveDraftID ?? sid
    if (!sid && !draftID && effectiveDraftID) {
      rt.agentDrafts.seed(effectiveDraftID)
      // This UUID is a known-new draft, not unopened history. Initialize it so a mode-only
      // command retains the outgoing model/effort together instead of mixing two modes.
      setStore("messages", effectiveDraftID, [])
    }

    if (effectiveSelection) {
      if (overrides?.agent) {
        rt.selectAgent(overrides.agent, scope)
      }
      if (overrides?.model) {
        rt.selectModel(effectiveSelection.providerID, effectiveSelection.modelID, scope)
      }
      if (overrides?.variant !== undefined) {
        rt.selectVariant(overrides.variant, scope)
      }
      rt.recordModelUsage(effectiveSelection.providerID, effectiveSelection.modelID)
    }

    const settings = (() => {
      if (!effectiveSelection) return
      const { model, ...settings } = rt.submission(scope, effectiveSelection)
      return { ...model, ...settings }
    })()
    const messageID = overrides?.messageID ?? Identifier.ascending("message")

    // Cloud previews need import-then-command; post importAndSend with command metadata
    const preview = sid?.startsWith("cloud:")
      ? sid.slice("cloud:".length)
      : origin === undefined
        ? cloudPreviewId()
        : null
    if (preview) {
      post({
        type: "importAndSend",
        cloudSessionId: preview,
        text: `/${command} ${args}`.trim(),
        messageID,
        ...settings,
        files,
        command,
        commandArgs: args,
      })
      return true
    }

    if (command !== "goal") rt.dismiss(sid)

    if (scope) {
      if (command !== "goal") {
        rt.clearClose(scope)
        rt.addOptimistic(scope, messageID, `/${command} ${args}`.trim(), files)
      }
      rt.startSubmission(scope, messageID)
      if (!sid && (!draftID || draftSessionID() === scope)) {
        setUserClearedSession(false)
        setDraftSessionID(scope)
      }
    }
    post({
      type: "sendCommand",
      command,
      arguments: args,
      messageID,
      sessionID: sid,
      draftID: effectiveDraftID,
      projectId,
      ...settings,
      files,
      agentManagerContext: context,
    })
    return true
  }

  return {
    sendMessage,
    sendCommand,
  }
}
