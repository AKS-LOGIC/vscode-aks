import { Component, Show, createSignal, onCleanup, onMount, type JSX } from "solid-js"
import { Switch } from "@aks-copilot/ui/switch"
import { Card } from "@aks-copilot/ui/card"
import { Button } from "@aks-copilot/ui/button"
import { Select } from "@aks-copilot/ui/select"
import { TextField } from "@aks-copilot/ui/text-field"
import { useVSCode } from "../../context/vscode"
import { useLanguage } from "../../context/language"
import type { BrowserSettings, BrowserSearchEngine } from "../../types/messages"
import SettingsRow from "./SettingsRow"

const Header: Component<{ title: string }> = (props) => (
  <h4
    style={{
      margin: "0 0 12px",
      "padding-bottom": "10px",
      "border-bottom": "1px solid var(--vscode-panel-border)",
      color: "var(--text-base, var(--vscode-foreground))",
      "font-size": "var(--aks-copilot-font-size-18, 18px)",
      "font-weight": 600,
      "line-height": "1.4",
    }}
  >
    {props.title}
  </h4>
)

const Note: Component<{ children: JSX.Element }> = (props) => (
  <p
    style={{
      margin: "0 0 12px",
      color: "var(--vscode-descriptionForeground)",
      "font-size": "var(--aks-copilot-font-size-12)",
      "line-height": "1.5",
    }}
  >
    {props.children}
  </p>
)

type ModeOption = { value: "builtin" | "external"; label: string }
type EngineOption = { value: BrowserSearchEngine; label: string }

const BrowserTab: Component = () => {
  const { postMessage, onMessage } = useVSCode()
  const { t } = useLanguage()

  const [settings, setSettings] = createSignal<BrowserSettings>({
    enabled: false,
    useSystemChrome: true,
    headless: false,
    mode: "builtin",
    searchViaBrowser: false,
    searchEngine: "google",
    searchEngineCustomUrl: "",
  })

  onMount(() => {
    postMessage({ type: "requestBrowserSettings" })
  })

  // Subscribe outside onMount to catch early pushes (per AGENTS.md pattern)
  const unsubscribe = onMessage((msg) => {
    if (msg.type === "browserSettingsLoaded") {
      setSettings(msg.settings)
    }
  })
  onCleanup(unsubscribe)

  const update = (key: keyof BrowserSettings, value: boolean | string) => {
    setSettings((prev) => ({ ...prev, [key]: value }))
    postMessage({ type: "updateSetting", key: `browserAutomation.${key}`, value })
  }

  const updateSearch = (key: keyof BrowserSettings, value: boolean | string) => {
    setSettings((prev) => ({ ...prev, [key]: value }))
    postMessage({ type: "updateSetting", key, value })
  }

  const modeOptions = (): ModeOption[] => [
    { value: "builtin", label: t("settings.browserAutomation.mode.builtin") },
    { value: "external", label: t("settings.browserAutomation.mode.external") },
  ]

  const engineOptions = (): EngineOption[] => [
    { value: "google", label: t("settings.webTools.searchEngine.google") },
    { value: "bing", label: t("settings.webTools.searchEngine.bing") },
    { value: "duckduckgo", label: t("settings.webTools.searchEngine.duckduckgo") },
    { value: "brave", label: t("settings.webTools.searchEngine.brave") },
    { value: "custom", label: t("settings.webTools.searchEngine.custom") },
  ]

  return (
    <div style={{ display: "flex", "flex-direction": "column", gap: "16px" }}>
      {/* Info text */}
      <div
        style={{
          background: "var(--vscode-textBlockQuote-background)",
          border: "1px solid var(--vscode-panel-border)",
          "border-radius": "4px",
          padding: "12px 16px",
        }}
      >
        <p
          style={{
            "font-size": "var(--aks-copilot-font-size-12)",
            color: "var(--vscode-descriptionForeground)",
            margin: 0,
            "line-height": "1.5",
          }}
        >
          {t("settings.webTools.description")}
        </p>
      </div>

      <div>
        <Header title={t("settings.browserAutomation.mode.title")} />
        <Note>{t("settings.browserAutomation.mode.description")}</Note>
        <Card>
          <div style={{ padding: "16px" }}>
            <Select
              options={modeOptions()}
              current={modeOptions().find((option) => option.value === settings().mode)}
              value={(option: ModeOption) => option.value}
              label={(option: ModeOption) => option.label}
              onSelect={(option: ModeOption | undefined) => option && update("mode", option.value)}
              variant="secondary"
              size="large"
            />
          </div>
        </Card>
      </div>

      <Show when={settings().mode === "external"}>
        <div>
          <Header title={t("settings.browserAutomation.mode.external")} />
          <Card>
            <div style={{ padding: "16px", display: "flex", "flex-direction": "column", gap: "10px" }}>
              <Note>{t("settings.browserAutomation.external.step1")}</Note>
              <Note>{t("settings.browserAutomation.external.step2")}</Note>
              <Note>{t("settings.browserAutomation.external.step3")}</Note>
              <Note>{t("settings.browserAutomation.external.notFound")}</Note>
            </div>
          </Card>
        </div>
      </Show>

      <div>
        <Header title={t("settings.webTools.browserAutomation")} />
        <Note>{t("settings.browser.description")}</Note>
        <Card>
          {/* Enable toggle */}
          <SettingsRow
            title={t("settings.browser.enable.title")}
            description={t("settings.browser.enable.description")}
          >
            <Switch checked={settings().enabled} onChange={(checked: boolean) => update("enabled", checked)} hideLabel>
              {t("settings.browser.enable.title")}
            </Switch>
          </SettingsRow>

          <Show when={settings().mode === "builtin"}>
            {/* Use System Chrome */}
            <SettingsRow
              title={t("settings.browser.systemChrome.title")}
              description={t("settings.browser.systemChrome.description")}
            >
              <Switch
                checked={settings().useSystemChrome}
                onChange={(checked: boolean) => update("useSystemChrome", checked)}
                hideLabel
              >
                {t("settings.browser.systemChrome.title")}
              </Switch>
            </SettingsRow>

            {/* Headless mode */}
            <SettingsRow
              title={t("settings.browser.headless.title")}
              description={t("settings.browser.headless.description")}
              last
            >
              <Switch
                checked={settings().headless}
                onChange={(checked: boolean) => update("headless", checked)}
                hideLabel
              >
                {t("settings.browser.headless.title")}
              </Switch>
            </SettingsRow>
          </Show>
        </Card>
      </div>

      <div>
        <Header title={t("settings.webTools.searchViaBrowser.title")} />
        <Note>{t("settings.webTools.searchViaBrowser.description")}</Note>
        <Card>
          <SettingsRow
            title={t("settings.webTools.searchViaBrowser.title")}
            description={t("settings.webTools.searchViaBrowser.description")}
          >
            <Switch
              checked={settings().searchViaBrowser}
              onChange={(checked: boolean) => updateSearch("searchViaBrowser", checked)}
              hideLabel
            >
              {t("settings.webTools.searchViaBrowser.title")}
            </Switch>
          </SettingsRow>

          <Show when={settings().searchViaBrowser}>
            <Show when={settings().mode === "builtin"}>
              <div
                style={{
                  padding: "12px 16px",
                  display: "flex",
                  "align-items": "center",
                  gap: "12px",
                  "border-top": "1px solid var(--vscode-panel-border)",
                }}
              >
                <Note>{t("settings.browserAutomation.mode.description")}</Note>
                <Button variant="secondary" onClick={() => update("mode", "external")}>
                  {t("settings.browserAutomation.mode.external")}
                </Button>
              </div>
            </Show>
            <SettingsRow title={t("settings.webTools.searchEngine.title")}>
              <Select
                options={engineOptions()}
                current={engineOptions().find((option) => option.value === settings().searchEngine)}
                value={(option: EngineOption) => option.value}
                label={(option: EngineOption) => option.label}
                onSelect={(option: EngineOption | undefined) => option && updateSearch("searchEngine", option.value)}
                variant="secondary"
                size="large"
              />
            </SettingsRow>
            <Show when={settings().searchEngine === "custom"}>
              <SettingsRow title={t("settings.webTools.searchEngine.custom")} last>
                <TextField
                  value={settings().searchEngineCustomUrl}
                  placeholder="https://example.com/search?q=%s"
                  onChange={(value: string) => updateSearch("searchEngineCustomUrl", value)}
                />
              </SettingsRow>
            </Show>
          </Show>
        </Card>
      </div>
    </div>
  )
}

export default BrowserTab
