/** @jsxImportSource solid-js */
/**
 * StoryProviders — wraps composite stories with all required contexts.
 *
 * Instead of instantiating the full VSCodeProvider → ServerProvider → SessionProvider
 * chain (which requires a real extension host / SSE connection), we provide mock
 * context values directly. Where a real provider is safe to instantiate without an
 * extension host (VSCodeProvider, ServerProvider, ProviderProvider), we use the real
 * thing so components that call useVSCode()/useServer()/useProvider()/useIndexing()
 * don't throw.
 */

import { createSignal, createMemo, type ParentComponent } from "solid-js"
import { VSCodeProvider } from "../context/vscode"
import { ServerProvider } from "../context/server"
import { FeedbackProvider } from "../context/feedback"
import { ProviderContext } from "../context/provider"
import { flattenModels, findModel as _findModel } from "../context/provider-utils"
import { ConfigProvider, ConfigContext } from "../context/config"
import { DisplayProvider } from "../context/display"
import { DataProvider, type OpenDiffFn, type OpenFileFn } from "@aks-copilot/ui/context/data"
import { DiffComponentProvider } from "@aks-copilot/ui/context/diff"
import { CodeComponentProvider } from "@aks-copilot/ui/context/code"
import { FileComponentProvider } from "@aks-copilot/ui/context/file"
import { DialogProvider } from "@aks-copilot/ui/context/dialog"
import { MarkedProvider } from "@aks-copilot/ui/context/marked"
import { I18nProvider, pluralCategory, pluralKey } from "@aks-copilot/ui/context"
import type { UiI18nPluralKey } from "@aks-copilot/ui/context"
import { Diff } from "@aks-copilot/ui/diff"
import { Code } from "@aks-copilot/ui/code"
import { File } from "@aks-copilot/ui/file"
import { SessionContext } from "../context/session"
import { NotificationsContext } from "../context/notifications"
import { LanguageContext } from "../context/language"
import { IndexingProvider } from "../context/indexing"
import { aks_copilot_embedding_models_provider } from "../context/aks-copilot-embedding-models"
import { MemoryProvider } from "../context/memory"
import { TranscriptSearchProvider } from "../context/transcript-search"
import { dict as uiEn } from "@aks-copilot/ui/i18n/en"
import { dict as appEn } from "../i18n/en"
import { dict as amEn } from "../../agent-manager/i18n/en"
import { dict as kiloEn } from "@aks-copilot/i18n/en"
import { hasIndexingPlugin } from "@aks-copilot/indexing/detect"
import { resolveTemplate } from "../context/language-utils"
import type {
  Config,
  FeatureFlags,
  aks_copilot_notification,
  PermissionRequest,
  ProviderAuthState,
  SessionCloseReason,
  QuestionRequest,
  SuggestionRequest,
} from "../types/messages"
import { noop } from "./story-providers/noop"
import { t, plural } from "./story-providers/dict"
import { MockProviderProvider, defaultMockData } from "./story-providers/mock-providers"
import { mockSessionValue } from "./story-providers/session-mock"
import { ConfigWrapper } from "./story-providers/config-wrapper"

interface StoryProvidersProps {
  data?: any
  permissions?: PermissionRequest[]
  questions?: QuestionRequest[]
  suggestions?: SuggestionRequest[]
  notifications?: aks_copilot_notification[]
  status?: string
  sessionID?: string
  /** When provided, injects a mock ConfigContext with this config instead of the real ConfigProvider. */
  config?: Config
  features?: Partial<FeatureFlags>
  globalConfig?: Config
  projectConfig?: Config
  onConfigChange?: (config: Config) => void
  onGlobalConfigChange?: (config: Config) => void
  onProjectConfigChange?: (config: Config) => void
  onOpenDiff?: OpenDiffFn
  onOpenFile?: OpenFileFn
  kiloAuth?: boolean
  training?: boolean
  /** When true, renders children without the default 12px padding wrapper */
  noPadding?: boolean
}

// ---------------------------------------------------------------------------
// Mock NotificationsContext value
// ---------------------------------------------------------------------------
function mockNotificationsValue(items: aks_copilot_notification[] = []) {
  return {
    notifications: () => items,
    filteredNotifications: () => items,
    dismiss: noop,
  }
}

export const StoryProviders: ParentComponent<StoryProvidersProps> = (props) => {
  const data = () => props.data ?? defaultMockData
  const session = mockSessionValue({
    id: props.sessionID,
    permissions: props.permissions,
    questions: props.questions,
    suggestions: props.suggestions,
    status: props.status,
  })
  const notifications = mockNotificationsValue(props.notifications)
  const [locale] = createSignal<"en">("en")
  return (
    <VSCodeProvider>
      <ServerProvider>
        <FeedbackProvider>
          <ConfigWrapper
            config={props.config}
            features={props.features}
            globalConfig={props.globalConfig}
            projectConfig={props.projectConfig}
            onConfigChange={props.onConfigChange}
            onGlobalConfigChange={props.onGlobalConfigChange}
            onProjectConfigChange={props.onProjectConfigChange}
          >
            <DisplayProvider>
              <MockProviderProvider kiloAuth={props.kiloAuth} training={props.training}>
                <DialogProvider>
                  <LanguageContext.Provider
                    value={{
                      locale,
                      setLocale: noop,
                      userOverride: () => "" as any,
                      t,
                    }}
                  >
                    <I18nProvider value={{ locale: () => "en", t, plural }}>
                      <NotificationsContext.Provider value={notifications}>
                        <SessionContext.Provider value={session as any}>
                          <MemoryProvider>
                            <IndexingProvider>
                              <aks_copilot_embedding_models_provider>
                                <DataProvider
                                  data={data()}
                                  directory="/project/"
                                  onOpenDiff={props.onOpenDiff}
                                  onOpenFile={props.onOpenFile}
                                >
                                  <DiffComponentProvider component={Diff}>
                                    <CodeComponentProvider component={Code}>
                                      <FileComponentProvider component={File}>
                                        <MarkedProvider>
                                          <TranscriptSearchProvider>
                                            {props.noPadding ? (
                                              props.children
                                            ) : (
                                              <div style={{ padding: "12px" }}>{props.children}</div>
                                            )}
                                          </TranscriptSearchProvider>
                                        </MarkedProvider>
                                      </FileComponentProvider>
                                    </CodeComponentProvider>
                                  </DiffComponentProvider>
                                </DataProvider>
                              </aks_copilot_embedding_models_provider>
                            </IndexingProvider>
                          </MemoryProvider>
                        </SessionContext.Provider>
                      </NotificationsContext.Provider>
                    </I18nProvider>
                  </LanguageContext.Provider>
                </DialogProvider>
              </MockProviderProvider>
            </DisplayProvider>
          </ConfigWrapper>
        </FeedbackProvider>
      </ServerProvider>
    </VSCodeProvider>
  )
}

export { t, defaultMockData, mockSessionValue }
