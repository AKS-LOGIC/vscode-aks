import type { WorkStyle, WorkStyleState } from "../../../../../src/shared/work-style-presets"
import type { Config } from "../config"

export interface RequestAutocompleteSettingsMessage {
  type: "requestAutocompleteSettings"
}

export interface RequestChatCompletionMessage {
  type: "requestChatCompletion"
  text: string
  requestId: string
}

export interface SpeechToTextPrewarmMessage {
  type: "speechToTextPrewarm"
}

export interface SpeechToTextStartMessage {
  type: "speechToTextStart"
  requestId: string
  model: string
  language?: string
}

export interface SpeechToTextStopMessage {
  type: "speechToTextStop"
  requestId: string
}

export interface SpeechToTextCancelMessage {
  type: "speechToTextCancel"
  requestId: string
}

export interface RequestFileSearchMessage {
  type: "requestFileSearch"
  query: string
  requestId: string
  sessionID?: string
}

export interface RequestSessionSearchMessage {
  type: "requestSessionSearch"
  requestId: string
  sessionID?: string
}

export interface RequestFilePickerMessage {
  type: "requestFilePicker"
  requestId: string
}

export interface RequestTerminalContextMessage {
  type: "requestTerminalContext"
  requestId: string
  sessionID?: string
  agentManagerContext?: string
}

export interface RequestGitChangesContextMessage {
  type: "requestGitChangesContext"
  requestId: string
  sessionID?: string
  agentManagerContext?: string
}

export interface ChatCompletionAcceptedMessage {
  type: "chatCompletionAccepted"
  suggestionLength?: number
}

export interface UpdateSettingRequest {
  type: "updateSetting"
  key: string
  value: unknown
}

export interface RequestTimelineSettingMessage {
  type: "requestTimelineSetting"
}

export interface RequestAutoCleanupStateMessage {
  type: "requestAutoCleanupState"
  requestID: string
}

export interface RunAutoCleanupNowMessage {
  type: "runAutoCleanupNow"
  requestID: string
}

export interface RequestThroughputSettingMessage {
  type: "requestThroughputSetting"
}

export interface RequestAutoApprovalReasonSettingMessage {
  type: "requestAutoApprovalReasonSetting"
}

export interface RequestWorkStyleMessage {
  type: "requestWorkStyle"
}

export interface SetWorkStyleMessage {
  type: "setWorkStyle"
  style: WorkStyleState
}

export interface ApplyWorkStyleMessage {
  type: "applyWorkStyle"
  style: WorkStyle
}

export interface StreamSessionVisibleMessage {
  type: "streamSessionVisible"
  sessionID: string
  visible: boolean
}

export interface RequestBrowserSettingsMessage {
  type: "requestBrowserSettings"
}

export interface RequestClaudeCompatSettingMessage {
  type: "requestClaudeCompatSetting"
}

export interface RequestConfigMessage {
  type: "requestConfig"
}

export interface RequestGlobalConfigMessage {
  type: "requestGlobalConfig"
}

export interface RequestIndexingStatusMessage {
  type: "requestIndexingStatus"
}

export interface RequestIndexingSettingsMessage {
  type: "requestIndexingSettings"
  projectId?: string
}

export interface SetIndexingConsentMessage {
  type: "setIndexingConsent"
  projectId: string
  enabled: boolean
}

export interface RequestChatSettingsMessage {
  type: "requestChatSettings"
}

export interface RequestKiloEmbeddingModelsMessage {
  type: "requestKiloEmbeddingModels"
}

export interface RequestImageModelsMessage {
  type: "requestImageModels"
}

export interface RequestSpeechToTextModelsMessage {
  type: "requestSpeechToTextModels"
}

export interface OpenSettingsTabRequest {
  type: "openSettingsTab"
  tab: string
}

export interface UpdateConfigMessage {
  type: "updateConfig"
  /** Global config patch written to ~/.config/kilo/kilo.json. */
  config: Partial<Config>
  globalUnset?: string[][]
  /** Project config patch written to the workspace's .kilo/kilo.jsonc or existing project config. */
  projectConfig?: Partial<Config>
  projectUnset?: string[][]
  globalBindingId?: string
  projectBindingId?: string
}

export interface RequestNotificationSettingsMessage {
  type: "requestNotificationSettings"
}

export interface TestNotificationMessage {
  type: "testNotification"
  sound: string
}

export interface TestOSNotificationMessage {
  type: "testOSNotification"
}

export interface ResetAllSettingsRequest {
  type: "resetAllSettings"
}

export interface ResetReadNotificationsRequest {
  type: "resetReadNotifications"
}

export interface SettingsTabChangedMessage {
  type: "settingsTabChanged"
  tab: string
}

export interface RequestNotificationsMessage {
  type: "requestNotifications"
}

export interface DismissNotificationMessage {
  type: "dismissNotification"
  notificationId: string
}

export interface SyncSessionRequest {
  type: "syncSession"
  sessionID: string
  parentSessionID?: string
  scope?: "task" | "inspector"
}

export interface UnsyncSessionRequest {
  type: "unsyncSession"
  sessionID: string
  scope?: "task" | "inspector"
}

export interface TelemetryRequest {
  type: "telemetry"
  event: string
  properties?: Record<string, unknown>
}
