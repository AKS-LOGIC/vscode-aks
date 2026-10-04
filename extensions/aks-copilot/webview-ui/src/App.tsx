import { Component, createSignal, createMemo, createEffect, Switch, Match, Show, onMount, onCleanup } from "solid-js"
import Settings from "./components/settings/Settings"
import ProfileView from "./components/profile/ProfileView"
import { useVSCode } from "./context/vscode"
import { useServer } from "./context/server"
import { WorkStyleProvider } from "./context/work-style"
import { useSession, useSessionVisibility } from "./context/session"
import { LocalTabsProvider, useLocalTabs } from "./context/local-tabs"
import { ProviderShell } from "./context/provider-shell"
import { ChatView } from "./components/chat"
import { aks_copilot_settings_notice } from "./components/shared/aks-copilot-settings-notice"
import { SidebarEmptyState } from "./components/chat/SidebarEmptyState"
import { SidebarTopBar } from "./components/chat/SidebarTopBar"
import { registerExpandedTaskTool } from "./components/chat/TaskToolExpanded"
import { registerVscodeToolOverrides } from "./components/chat/VscodeToolOverrides"
import { strongest } from "../../src/shared/session-activity"
import HistoryView from "./components/history/HistoryView"
import { MigrationWizard } from "./components/migration"
import { cycleAgent as cycle } from "./context/session-agent"
import { DataBridge } from "./components/shared/DataBridge"
import "./styles/chat.css"

export { DataBridge }

// Override the upstream "task" tool renderer with the fully-expanded version
// that shows child session parts inline in the VS Code sidebar.
registerExpandedTaskTool()
// Apply VS Code sidebar preferences to other tools (e.g. bash expanded by default).
registerVscodeToolOverrides()

type ViewType = "newTask" | "history" | "profile" | "settings" | "subAgentViewer"
const VALID_VIEWS = new Set<string>(["newTask", "history", "profile", "settings", "subAgentViewer"])

// Inner app component that uses the contexts
const AppContent: Component = () => {
  const [currentView, setCurrentView] = createSignal<ViewType>("newTask")
  const [settingsTab, setSettingsTab] = createSignal<string | undefined>()
  const [agentManagerProjectId, setAgentManagerProjectId] = createSignal<string | undefined>()
  const [migration, setMigration] = createSignal(false)
  const session = useSession()
  const tabs = useLocalTabs()
  const server = useServer()
  const vscode = useVSCode()
  const activity = createMemo(() =>
    strongest([session.currentSessionID(), ...(tabs?.ids() ?? [])].map(session.activityFor)),
  )
  createEffect(() => vscode.postMessage({ type: "sessionActivity", state: activity() }))
  useSessionVisibility(() =>
    !migration() && (currentView() === "newTask" || currentView() === "subAgentViewer")
      ? session.currentSessionID()
      : undefined,
  )

  const handleViewAction = (action: string) => {
    switch (action) {
      case "plusButtonClicked": {
        const chat = currentView() === "newTask"
        if (chat) window.dispatchEvent(new CustomEvent("newTaskRequest"))
        if (!chat && tabs) tabs.add()
        if (!chat && !tabs) session.clearCurrentSession()
        setCurrentView("newTask")
        break
      }
      case "historyButtonClicked":
        setCurrentView("history")
        break
      case "profileButtonClicked":
        setCurrentView("profile")
        break
      case "settingsButtonClicked":
        setCurrentView("settings")
        break
      case "cycleAgentMode":
        if (document.hasFocus()) cycleAgent(1)
        break
      case "cyclePreviousAgentMode":
        if (document.hasFocus()) cycleAgent(-1)
        break
      case "focusSearch":
        setCurrentView("newTask")
        window.dispatchEvent(new CustomEvent("focusTranscriptSearch"))
        break
    }
  }

  const cycleAgent = (direction: 1 | -1) => {
    const id = session.currentSessionID() ?? tabs?.pending() ?? session.draftSessionID()
    cycle({
      agents: session.agents(),
      scope: id,
      direction,
      selected: session.selectedAgent,
      select: session.selectAgent,
    })
  }

  const handleForked = (message: { type?: string; sessionID?: string; forkedFromID?: string }) => {
    if (message.type !== "sessionForked" || !message.sessionID) return
    if (tabs && message.forkedFromID) tabs.openAfter(message.forkedFromID, message.sessionID)
    if (tabs && !message.forkedFromID) tabs.open(message.sessionID)
    if (!tabs) session.selectSession(message.sessionID)
    setCurrentView("newTask")
  }

  const handleKiloModel = (message: { type?: string }) => {
    if (message.type === "selectKiloModel") setCurrentView("newTask")
  }

  const open = (message: { type?: string; sessionID?: string }) => {
    if (message.type !== "openSession" || !message.sessionID) return
    console.log("[aks-copilot New] App: opening local session:", message.sessionID)
    if (tabs) tabs.open(message.sessionID, { scrollToBottom: true })
    if (!tabs) session.selectSession(message.sessionID, { scrollToBottom: true })
    setCurrentView("newTask")
  }

  onMount(() => {
    const handler = (event: MessageEvent) => {
      const message = event.data
      if (message?.type === "action" && message.action) {
        console.log("[aks-copilot New] App: 🎬 action:", message.action)
        handleViewAction(message.action)
      }
      if (message?.type === "navigate" && message.view && VALID_VIEWS.has(message.view)) {
        console.log("[aks-copilot New] App: 🧭 navigate:", message.view, message.tab ? `tab=${message.tab}` : "")
        if (message.tab) setSettingsTab(message.tab)
        setAgentManagerProjectId(message.projectId)
        setCurrentView(message.view as ViewType)
        vscode.postMessage({ type: "settingsTabChanged", tab: message.tab })
      }
      if (message?.type === "openCloudSession" && message.sessionId) {
        console.log("[aks-copilot New] App: ☁️ openCloudSession:", message.sessionId)
        session.selectCloudSession(message.sessionId)
        setCurrentView("newTask")
      }
      open(message)
      handleKiloModel(message)
      handleForked(message)
      if (message?.type === "viewSubAgentSession" && message.sessionID) {
        console.log("[aks-copilot New] App: 🔍 viewSubAgentSession:", message.sessionID)
        session.setCurrentSessionID(message.sessionID)
        setCurrentView("subAgentViewer")
      }
    }
    window.addEventListener("message", handler)
    onCleanup(() => window.removeEventListener("message", handler))
  })

  const handleSelectSession = (id: string) => {
    if (tabs) tabs.open(id)
    if (!tabs) session.selectSession(id)
    setCurrentView("newTask")
  }

  const handleForkMessage = (sessionId: string, messageId: string) => {
    vscode.postMessage({ type: "forkSession", sessionId, messageId })
  }

  const emptyState = () => (
    <SidebarEmptyState onSelectSession={handleSelectSession} onShowHistory={() => setCurrentView("history")} />
  )

  // Set synchronously in the webview HTML by aks_copilot_provider so it's available
  // before this component ever mounts (see buildWebviewHtml/_getHtmlForWebview).
  const host = window as {
    KILO_TOP_BAR?: boolean
    KILO_TOP_BAR_SURFACE?: string
    KILO_AGENT_MANAGER_SETTINGS?: boolean
  }
  const showTopBar = host.KILO_TOP_BAR !== false
  const topBarSurface = host.KILO_TOP_BAR_SURFACE ?? "sidebar_title"

  return (
    <div class="container">
      <aks_copilot_settings_notice />
      <Show when={showTopBar}>
        <SidebarTopBar
          onNewTask={() => handleViewAction("plusButtonClicked")}
          onHistory={() => handleViewAction("historyButtonClicked")}
          surface={topBarSurface}
        />
      </Show>
      <Show
        when={migration()}
        fallback={
          <Switch
            fallback={
              <ChatView
                continueInWorktree
                onForkMessage={session.status() === "idle" ? handleForkMessage : undefined}
                promptBoxId="sidebar:fallback"
                emptyState={emptyState}
              />
            }
          >
            <Match when={currentView() === "newTask"}>
              <ChatView
                onSelectSession={handleSelectSession}
                onShowHistory={() => setCurrentView("history")}
                onForkMessage={session.status() === "idle" ? handleForkMessage : undefined}
                continueInWorktree
                promptBoxId="sidebar:new-task"
                emptyState={emptyState}
              />
            </Match>
            <Match when={currentView() === "history"}>
              <HistoryView onSelectSession={handleSelectSession} onBack={() => setCurrentView("newTask")} />
            </Match>
            <Match when={currentView() === "profile"}>
              <ProfileView
                profileData={server.profileData()}
                providerUsage={server.providerUsage()}
                providerUsageLoading={server.providerUsageLoading()}
                providerUsageError={server.providerUsageError()}
                deviceAuth={server.deviceAuth()}
                onLogin={server.startLogin}
                onRequestProviderUsage={server.requestProviderUsage}
                onRefreshProviderUsage={server.refreshProviderUsage}
              />
            </Match>
            <Match when={currentView() === "settings"}>
              <Settings
                tab={settingsTab()}
                agentManagerProjectId={agentManagerProjectId()}
                agentManagerSettings={host.KILO_AGENT_MANAGER_SETTINGS === true}
                onTabChange={setSettingsTab}
                onMigrationClick={() => setMigration(true)}
              />
            </Match>
            <Match when={currentView() === "subAgentViewer"}>
              <ChatView readonly />
            </Match>
          </Switch>
        }
      >
        <MigrationWizard onBack={() => setMigration(false)} onComplete={() => setMigration(false)} />
      </Show>
    </div>
  )
}

const App: Component = () => {
  return (
    <ProviderShell.Root>
      <WorkStyleProvider>
        <ProviderShell.Session>
          <LocalTabsProvider>
            <ProviderShell.Chat>
              <DataBridge>
                <AppContent />
              </DataBridge>
            </ProviderShell.Chat>
          </LocalTabsProvider>
        </ProviderShell.Session>
      </WorkStyleProvider>
    </ProviderShell.Root>
  )
}

export default App
