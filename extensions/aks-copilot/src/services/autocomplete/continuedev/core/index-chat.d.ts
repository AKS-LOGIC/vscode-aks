import Parser from "web-tree-sitter"
import type { RangeInFile } from "./index-ranges"

export type ChatMessageRole = "user" | "assistant" | "system" | "tool"

export type TextMessagePart = {
  type: "text"
  text: string
}

export type MessagePart = TextMessagePart

export type MessageContent = string | MessagePart[]

export interface UserChatMessage {
  role: "user"
  content: MessageContent
}

/**
 * This is meant to be equivalent to the OpenAI [usage object](https://platform.openai.com/docs/api-reference/chat/object#chat/object-usage)
 * but potentially with additional information that is needed for other providers.
 */
export interface Usage {
  completionTokens: number
  promptTokens: number
  promptTokensDetails?: {
    cachedTokens?: number
    /** This an Anthropic-specific property */
    cacheWriteTokens?: number
    audioTokens?: number
  }
}

export interface AssistantChatMessage {
  role: "assistant"
  content: MessageContent
  usage?: Usage
}

export interface SystemChatMessage {
  role: "system"
  content: string
}

export type ChatMessage = UserChatMessage | AssistantChatMessage | SystemChatMessage

export interface ContextItemId {
  providerTitle: string
  itemId: string
}

export type ContextItemUriTypes = "file" | "url"

export interface ContextItemUri {
  type: ContextItemUriTypes
  value: string
}

export interface SymbolWithRange extends RangeInFile {
  name: string
  type: Parser.SyntaxNode["type"]
  content: string
}

export interface PromptLog {
  modelTitle: string
  modelProvider: string
  prompt: string
  completion: string
}

export type PromptTemplateFunction = (
  history: ChatMessage[],
  otherData: Record<string, string>,
) => string | ChatMessage[]

export type PromptTemplate = string | PromptTemplateFunction

export interface CompiledMessagesResult {
  compiledChatMessages: ChatMessage[]
  didPrune: boolean
  contextPercentage: number
}

export interface MessageOption {
  precompiled: boolean
}

export type MockMessage = ChatMessage
