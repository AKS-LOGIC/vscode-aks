import { cloudProviderDict } from "./cloud-provider"

import { part00 } from "./parts/en/00-task"
import { part01 } from "./parts/en/01-common"
import { part02 } from "./parts/en/02-profile"
import { part03 } from "./parts/en/03-settings"
import { part04 } from "./parts/en/04-settings"
import { part05 } from "./parts/en/05-diffviewer"

export const anacondaDesktopDict = {
  "provider.anaconda.title.connect": "Connect Anaconda Desktop",
  "provider.anaconda.title.manage": "Manage Anaconda Desktop",
  "provider.anaconda.status.checking": "Checking Anaconda Desktop...",
  "provider.anaconda.status.opening": "Opening Anaconda Desktop...",
  "provider.anaconda.status.syncing": "Refreshing provider models...",
  "provider.anaconda.status.ready": "Ready to connect",
  "provider.anaconda.status.waiting": "Waiting for Desktop",
  "provider.anaconda.status.attention": "Needs attention",
  "provider.anaconda.status.unavailable": "Unavailable",
  "provider.anaconda.state.unsupported": "Anaconda Desktop is not supported on {{platform}}.",
  "provider.anaconda.state.notInstalled":
    "Install Anaconda Desktop on this machine, then return here. aks_copilot does not run the installer for you.",
  "provider.anaconda.state.notRunning": "Open Anaconda Desktop, finish setup and sign in, then choose Check again.",
  "provider.anaconda.state.invalidConfig":
    "Anaconda Desktop setup is incomplete. Open Desktop, finish setup, and restart it if needed.",
  "provider.anaconda.state.signedOut": "Open Anaconda Desktop and sign in before connecting aks_copilot.",
  "provider.anaconda.state.unauthorized":
    "aks_copilot could not access Anaconda Desktop. Open Desktop, sign in again, and restart it if needed.",
  "provider.anaconda.state.unavailable":
    "Anaconda Desktop is not responding yet. Open it and wait for the application to finish starting.",
  "provider.anaconda.state.noModel":
    "In Anaconda Desktop, download a text-generation model. Choose one with tool calling when possible, then start its server.",
  "provider.anaconda.state.noServer_one":
    "1 downloaded text-generation model is available. In Anaconda Desktop, start a model server. Models with tool calling support are strongly recommended.",
  "provider.anaconda.state.noServer_other":
    "{{count}} downloaded text-generation models are available. In Anaconda Desktop, start a model server. Models with tool calling support are strongly recommended.",
  "provider.anaconda.state.unhealthy":
    "The active inference server is not healthy yet. Check it in Anaconda Desktop and restart the server if needed.",
  "provider.anaconda.state.ready":
    "aks_copilot found a healthy local text-generation server and can import its current connection settings.",
  "provider.anaconda.server": "Active inference server",
  "provider.anaconda.context": "Context window",
  "provider.anaconda.contextValue": "{{count}} tokens",
  "provider.anaconda.tools": "Tool calling",
  "provider.anaconda.tools.supported": "Supported",
  "provider.anaconda.tools.unsupported": "Not enabled",
  "provider.anaconda.tools.unknown": "Unknown",
  "provider.anaconda.warning.title": "Tool support is limited",
  "provider.anaconda.warning.description":
    "This server does not confirm tool calling. Coding-agent actions may fail or be unavailable. Continue only if you accept these limitations.",
  "provider.anaconda.action.download": "Download Anaconda Desktop",
  "provider.anaconda.action.open": "Open Anaconda Desktop",
  "provider.anaconda.action.checkAgain": "Check again",
  "provider.anaconda.action.continue": "Continue anyway",
  "provider.anaconda.action.manage": "Manage / Refresh",
  "provider.anaconda.toast.refreshed.title": "Anaconda Desktop refreshed",
  "provider.anaconda.toast.refreshed.description": "The active local server and models are up to date in aks_copilot.",
  "settings.providers.note.anacondaDesktop": "Run a model served locally by Anaconda Desktop.",
  "settings.providers.tag.local": "Local",
} as const

export const dict = {
  ...anacondaDesktopDict,
  ...cloudProviderDict,
  ...part00,
  ...part01,
  ...part02,
  ...part03,
  ...part04,
  ...part05,
}
