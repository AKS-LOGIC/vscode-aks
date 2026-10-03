import type { aks_copilot_client } from "@aks-copilot/sdk/v2/client"
import type { WorktreeStateManager } from "../WorktreeStateManager"
import type { Request, Result, Failure, Options, Connection, Active, Origin, ReplyRoute, Outcome } from "./types"
import { OrchestrationError, answer, prompt, sameManagedDirectory } from "../orchestration-domain"
import { truncate, peerPrompt, peerReply, metadata, route } from "./protocol"
import { attribute } from "../prompt-attribution"
import { RETAINED, MAX_PROMPT, MAX_CONTEXT } from "./types"


export abstract class BridgeRuntime {

  protected disposed = false
  protected readonly replyRoutes = new Map<string, ReplyRoute>()
  protected readonly outcomes = new Map<string, Outcome>()
  protected readonly origins = new Map<string, Origin>()
  protected constructor(protected readonly connection: Connection, protected readonly options: Options) {}



  protected async deliverPrompt(input: {
    client: aks_copilot_client
    root: string
    state: WorktreeStateManager
    request: Extract<Request, { operation: "prompt" }>
    origin: Origin
    active: Active
  }): Promise<Outcome | undefined> {
    const reply = await this.resolveReply(input)
    if (reply) await this.validateReply(reply, input)
    const source = input.request.sourceSessionID ?? input.origin.sessionID
    const targetSessionID = reply?.sessionID ?? input.request.targetSessionID
    await prompt({
      client: input.client,
      root: input.root,
      state: input.state,
      sessionID: targetSessionID,
      text: truncate(
        attribute(reply ? peerReply(input.request, reply) : peerPrompt(input.request, input.origin), source),
        MAX_PROMPT,
      ),
      messageID: input.request.id,
      signal: input.active.controller.signal,
      ...(reply ? { directory: reply.directory } : {}),
      ...(reply ? {} : { managed: this.options.resolve?.(input.request.targetSessionID, input.origin.directory) }),
      ...(!reply
        ? {
            metadata: metadata({
              kind: "request",
              requestID: input.request.id,
              sourceSessionID: source,
              sourceDirectory: input.origin.directory,
              targetSessionID: input.request.targetSessionID,
              prompt: truncate(input.request.prompt, MAX_CONTEXT),
            }),
          }
        : {}),
    })
    if (this.disposed || input.active.cancelled) return
    if (!reply) {
      this.rememberReplyRoute(input.request.id, {
        directory: input.origin.directory,
        sessionID: input.request.sessionID,
        targetSessionID: input.request.targetSessionID,
        prompt: truncate(input.request.prompt, 4_000),
      })
    }
    return { result: { operation: "prompt", sessionID: targetSessionID, delivered: true } }
  }

  protected async resolveReply(input: {
    client: aks_copilot_client
    request: Extract<Request, { operation: "prompt" }>
    origin: Origin
  }): Promise<ReplyRoute | undefined> {
    if (!input.request.replyTo) return
    const reply =
      this.replyRoutes.get(input.request.replyTo) ??
      (await this.restoreReplyRoute(input.client, input.origin, input.request))
    if (!reply) {
      throw new OrchestrationError("unknown_session", `Agent Manager reply request ${input.request.replyTo} is unknown`)
    }
    if (reply.targetSessionID !== input.request.sessionID || reply.sessionID !== input.request.targetSessionID) {
      throw new OrchestrationError(
        "unknown_session",
        `Agent Manager reply request ${input.request.replyTo} does not belong to this session`,
      )
    }
    return reply
  }

  protected async validateReply(reply: ReplyRoute, input: { root: string }): Promise<void> {
    if (!this.options.managed(reply.sessionID, reply.directory)) {
      throw new OrchestrationError("unknown_session", "The original Agent Manager sender is no longer available")
    }
    const routeRoot = this.options.root(reply.directory)
    if (!routeRoot || !(await sameManagedDirectory(routeRoot, input.root))) {
      throw new OrchestrationError(
        "cross_workspace",
        "The Agent Manager reply belongs to a different workspace directory",
      )
    }
  }

  protected async restoreReplyRoute(
    client: aks_copilot_client,
    origin: Origin,
    request: Extract<Request, { operation: "prompt" }>,
  ): Promise<ReplyRoute | undefined> {
    if (!request.replyTo) return
    const result = await client.session
      .messages({ sessionID: request.sessionID, directory: origin.directory, limit: 0 })
      .catch((error: unknown) => {
        this.options.log(`Agent Manager reply route recovery failed for ${request.replyTo}:`, error)
        return undefined
      })
    if (!result?.data) return
    for (const message of result.data) {
      for (const part of message.parts) {
        if (part.type !== "text") continue
        if (!part.metadata || typeof part.metadata !== "object") continue
        const id = (part.metadata as { agentManager?: { requestID?: unknown } }).agentManager?.requestID
        if (id !== request.replyTo) continue
        const reply = route(part.metadata)
        if (!reply || reply.targetSessionID !== request.sessionID) continue
        this.rememberReplyRoute(request.replyTo, reply)
        return reply
      }
    }
  }

  protected async deactivate(sessionID: string, originDirectory: string, active: Active): Promise<Outcome | undefined> {
    if (!this.options.managed(sessionID, originDirectory)) {
      throw new OrchestrationError("unknown_session", "The session is not managed by this Agent Manager workspace")
    }
    await this.options.close(sessionID, originDirectory)
    if (this.disposed || active.cancelled) return
    return { result: { operation: "stop", sessionID, stopped: true } }
  }

  protected async resolveQuestion(
    client: aks_copilot_client,
    root: string,
    state: WorktreeStateManager,
    request: Extract<Request, { operation: "answer" }>,
    origin: Origin,
    active: Active,
  ): Promise<Outcome | undefined> {
    const resolved = await answer({
      client,
      root,
      state,
      sessionID: request.targetSessionID,
      questionID: request.questionID,
      answers: request.answers,
      managed: this.options.resolve?.(request.targetSessionID, origin.directory),
    })
    if (this.disposed || active.cancelled) return
    return {
      result: {
        operation: "answer",
        sessionID: request.targetSessionID,
        questionID: resolved.questionID,
        resolved: true,
      },
    }
  }

  protected async reply(requestID: string, directory: string, result: Result): Promise<boolean> {
    try {
      const response = await this.connection.getClient().kilocode.agentManager.reply({ requestID, directory, result })
      if (!response.error) return true
      this.options.log(`Agent Manager reply ${requestID} failed:`, response.error)
    } catch (error) {
      this.options.log(`Agent Manager reply ${requestID} failed:`, error)
    }
    return false
  }

  protected async reject(requestID: string, directory: string, error: Failure): Promise<boolean> {
    try {
      const response = await this.connection.getClient().kilocode.agentManager.reject({ requestID, directory, error })
      if (!response.error) return true
      this.options.log(`Agent Manager rejection ${requestID} failed:`, response.error)
    } catch (cause) {
      this.options.log(`Agent Manager rejection ${requestID} failed:`, cause)
    }
    return false
  }

  protected rememberOutcome(id: string, outcome: Outcome): void {
    this.outcomes.set(id, outcome)
    if (this.outcomes.size <= RETAINED) return
    const oldest = this.outcomes.keys().next().value
    if (oldest !== undefined) this.outcomes.delete(oldest)
  }

  protected rememberOrigin(id: string, origin: Origin): void {
    this.origins.set(id, origin)
    if (this.origins.size <= RETAINED) return
    const oldest = this.origins.keys().next().value
    if (oldest !== undefined) this.origins.delete(oldest)
  }

  protected rememberReplyRoute(id: string, route: ReplyRoute): void {
    this.replyRoutes.set(id, route)
    if (this.replyRoutes.size <= RETAINED) return
    const oldest = this.replyRoutes.keys().next().value
    if (oldest !== undefined) this.replyRoutes.delete(oldest)
  }

  protected remember(set: Set<string>, id: string): void {
    set.add(id)
    if (set.size <= RETAINED) return
    const oldest = set.keys().next().value
    if (oldest !== undefined) set.delete(oldest)
  }}
