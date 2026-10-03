import { type Component, type JSX, createSignal, For, Show } from "solid-js"
import { Icon } from "@aks-copilot/ui/icon"
import { AnimatedKiloLogo, reduced } from "../brand/animated-aks-copilot-logo"
import { useDialog } from "@aks-copilot/ui/context/dialog"
import { useSession } from "../../context/session"
import { useLanguage } from "../../context/language"
import { recentSessions } from "../../context/session-utils"
import { formatRelativeDate } from "../../utils/date"
import { FeedbackDialog } from "./FeedbackDialog"

interface WelcomeEmptyStateProps {
  onSelectSession?: (id: string) => void
  onShowHistory?: () => void
  footer?: JSX.Element
}

/**
 * Square aks_copilot mark. Hover rotates the mark and crossfades to the yellow Lottie animation,
 * matching aks_copilot Cloud's header logo. The player mounts on first hover so the WASM renderer
 * never delays the empty state; the static mark stays visible until the player can draw, so a
 * slow or failed load never leaves an empty square.
 */
export const aks_copilot_logo = () => {
  const icons = (window as { ICONS_BASE_URI?: string }).ICONS_BASE_URI || ""
  const light =
    document.body.classList.contains("vscode-light") || document.body.classList.contains("vscode-high-contrast-light")
  const file = light ? "aks-light.svg" : "aks-dark.svg"
  const [hover, setHover] = createSignal(false)
  const [ready, setReady] = createSignal(false)
  const [mounted, setMounted] = createSignal(false)

  return (
    <div
      class="aks-logo"
      classList={{ "aks-logo-hover": hover(), "aks-logo-ready": hover() && ready() }}
      onMouseEnter={() => {
        if (reduced()) return
        setMounted(true)
        setHover(true)
      }}
      onMouseLeave={() => setHover(false)}
    >
      <Show when={mounted()}>
        <div class="aks-logo-layer aks-logo-animated">
          <AnimatedKiloLogo playing={hover() && ready()} onReady={setReady} />
        </div>
      </Show>
      <div class="aks-logo-layer aks-logo-static">
        <img src={`${icons}/${file}`} alt="aks-copilot" />
      </div>
    </div>
  )
}

export const WelcomeEmptyState: Component<WelcomeEmptyStateProps> = (props) => {
  const session = useSession()
  const language = useLanguage()
  const dialog = useDialog()
  const recent = () => recentSessions(session.sessions())

  return (
    <div class="message-list-empty">
      <aks_copilot_logo />
      <p class="aks-copilot-about-text">{language.t("session.messages.welcome")}</p>
      <Show when={recent().length > 0 && props.onSelectSession}>
        <div class="recent-sessions">
          <span class="recent-sessions-label">{language.t("session.recent")}</span>
          <For each={recent()}>
            {(item) => (
              <button class="recent-session-item" onClick={() => props.onSelectSession?.(item.id)}>
                <span class="recent-session-title" dir="auto">
                  {item.title || language.t("session.untitled")}
                </span>
                <span class="recent-session-date">{formatRelativeDate(item.updatedAt)}</span>
              </button>
            )}
          </For>
          <Show when={props.onShowHistory}>
            <button class="show-history-btn" onClick={() => props.onShowHistory?.()}>
              <Icon name="history" size="small" />
              {language.t("session.showHistory")}
            </button>
          </Show>
        </div>
      </Show>
      <button class="feedback-button" onClick={() => dialog.show(() => <FeedbackDialog />)}>
        <Icon name="bubble-5" size="small" />
        {language.t("feedback.button")}
      </button>
      {props.footer}
    </div>
  )
}
