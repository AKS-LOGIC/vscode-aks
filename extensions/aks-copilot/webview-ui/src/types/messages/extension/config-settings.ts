import type { WorkStyle, WorkStyleState } from "../../../../../src/shared/work-style-presets"
import type { Config, ConfigCollections, FeatureFlags } from "../config"
import type { aks_copilot_notification } from "../profile"

export interface ExtensionSettings {
  maxCost?: number
  multiProject?: boolean
  claudeMigration?: boolean
  [key: string]: unknown
}

export interface SettingsConfigBinding {
  id: string
  scope: "global" | "project"
  target: {
    scope: "global" | "project"
    path: string
    revision: string
    exists: boolean
    writable: boolean
    raw: Record<string, unknown>
  }
  project?: { id: string; root: string; generation: number; pinned: boolean }
}

export interface ConfigLoadedMessage {
  type: "configLoaded"
  config: Config
  globalConfig?: Config
  projectConfig?: Config
  bindings?: { global?: SettingsConfigBinding; project?: SettingsConfigBinding }
  collections?: ConfigCollections
  settings?: ExtensionSettings
  features: FeatureFlags
}

export interface ConfigUpdatedMessage {
  type: "configUpdated"
  config: Config
  globalConfig?: Config
  projectConfig?: Config
  bindings?: { global?: SettingsConfigBinding; project?: SettingsConfigBinding }
  collections?: ConfigCollections
  settings?: ExtensionSettings
  features: FeatureFlags
}

export interface ConfigUpdateFailedMessage {
  type: "configUpdateFailed"
  message: string
  details?: string
  completedScopes?: Array<"global" | "project">
  config?: Config
  globalConfig?: Config
  projectConfig?: Config
  bindings?: { global?: SettingsConfigBinding; project?: SettingsConfigBinding }
}

export interface ConfigBindingExpiredMessage {
  type: "configBindingExpired"
  reason: "project-changed" | "reconnected"
}

export interface GlobalConfigLoadedMessage {
  type: "globalConfigLoaded"
  config: Config
}

export interface NotificationSettingsLoadedMessage {
  type: "notificationSettingsLoaded"
  settings: {
    attentionEnabled: boolean
    attentionNotifications: boolean
    attentionOSNotifications: boolean
    attentionSound: string
    osNotificationsAvailable: boolean
  }
}

export interface OSNotificationTestResultMessage {
  type: "osNotificationTestResult"
  ok: boolean
  error?: string
}

export interface TimelineSettingLoadedMessage {
  type: "timelineSettingLoaded"
  visible: boolean
}

export interface AutoCleanupLastResult {
  at: number
  scanned: number
  deleted: number
  skippedActive: number
  failed: number
  durationMs: number
}

export interface AutoCleanupStateLoadedMessage {
  type: "autoCleanupStateLoaded"
  last: AutoCleanupLastResult | null
  requestID?: string
  pending?: boolean
  error?: "status" | "timeout" | "run"
  progress?: {
    phase: "scanning" | "deleting"
    total: number
    processed: number
    deleted: number
    failed: number
    skippedActive: number
  }
}

export interface ThroughputSettingLoadedMessage {
  type: "throughputSettingLoaded"
  visible: boolean
}

export interface AutoApprovalReasonSettingLoadedMessage {
  type: "autoApprovalReasonSettingLoaded"
  visible: boolean
}

export interface PushFixesSettingLoadedMessage {
  type: "pushFixesSettingLoaded"
  enabled: boolean
}

export interface WorkStyleLoadedMessage {
  type: "workStyleLoaded"
  style: WorkStyleState
}

export interface WorkStyleAppliedMessage {
  type: "workStyleApplied"
  style: WorkStyle
}

export interface WorkStyleApplyFailedMessage {
  type: "workStyleApplyFailed"
  message: string
  rollbackFailed: boolean
}

export interface NotificationsLoadedMessage {
  type: "notificationsLoaded"
  notifications: aks_copilot_notification[]
  dismissedIds: string[]
}
