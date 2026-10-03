import { cloudProviderDict } from "./cloud-provider"

import { part00 } from "./parts/nl/00-session"
import { part01 } from "./parts/nl/01-task"
import { part02 } from "./parts/nl/02-sidebar"
import { part03 } from "./parts/nl/03-session"
import { part04 } from "./parts/nl/04-settings"
import { part05 } from "./parts/nl/05-settings"
import { part06 } from "./parts/nl/06-diffviewer"

export const anacondaDesktopDict = {
  "provider.anaconda.title.connect": "Anaconda Desktop verbinden",
  "provider.anaconda.title.manage": "Anaconda Desktop beheren",
  "provider.anaconda.status.checking": "Anaconda Desktop controleren...",
  "provider.anaconda.status.opening": "Anaconda Desktop openen...",
  "provider.anaconda.status.syncing": "Providermodellen vernieuwen...",
  "provider.anaconda.status.ready": "Klaar om te verbinden",
  "provider.anaconda.status.waiting": "Wachten op Desktop",
  "provider.anaconda.status.attention": "Vereist aandacht",
  "provider.anaconda.status.unavailable": "Niet beschikbaar",
  "provider.anaconda.state.unsupported": "Anaconda Desktop wordt niet ondersteund op {{platform}}.",
  "provider.anaconda.state.notInstalled":
    "Installeer Anaconda Desktop op deze machine en kom hier dan terug. aks_copilot voert het installatieprogramma niet voor je uit.",
  "provider.anaconda.state.notRunning":
    "Open Anaconda Desktop, voltooi de installatie en meld je aan, kies daarna Opnieuw controleren.",
  "provider.anaconda.state.invalidConfig":
    "De installatie van Anaconda Desktop is onvolledig. Open Desktop, voltooi de installatie en herstart het indien nodig.",
  "provider.anaconda.state.signedOut": "Open Anaconda Desktop en meld je aan voordat je aks_copilot verbindt.",
  "provider.anaconda.state.unauthorized":
    "aks_copilot kon geen toegang krijgen tot Anaconda Desktop. Open Desktop, meld je opnieuw aan en herstart het indien nodig.",
  "provider.anaconda.state.unavailable":
    "Anaconda Desktop reageert nog niet. Open het en wacht tot de applicatie volledig is opgestart.",
  "provider.anaconda.state.noModel":
    "Download in Anaconda Desktop een tekstgeneratiemodel. Kies er indien mogelijk een met ondersteuning voor toolaanroepen en start daarna de server.",
  "provider.anaconda.state.noServer_one":
    "Er is 1 gedownload tekstgeneratiemodel beschikbaar. Start een modelserver in Anaconda Desktop. Modellen met ondersteuning voor toolaanroepen worden sterk aanbevolen.",
  "provider.anaconda.state.noServer_other":
    "Er zijn {{count}} gedownloade tekstgeneratiemodellen beschikbaar. Start een modelserver in Anaconda Desktop. Modellen met ondersteuning voor toolaanroepen worden sterk aanbevolen.",
  "provider.anaconda.state.unhealthy":
    "De actieve inferentieserver is nog niet gezond. Controleer deze in Anaconda Desktop en herstart de server indien nodig.",
  "provider.anaconda.state.ready":
    "aks_copilot heeft een gezonde lokale tekstgeneratieserver gevonden en kan de huidige verbindingsinstellingen importeren.",
  "provider.anaconda.server": "Actieve inferentieserver",
  "provider.anaconda.context": "Contextvenster",
  "provider.anaconda.contextValue": "{{count}} tokens",
  "provider.anaconda.tools": "Toolaanroepen",
  "provider.anaconda.tools.supported": "Ondersteund",
  "provider.anaconda.tools.unsupported": "Niet ingeschakeld",
  "provider.anaconda.tools.unknown": "Onbekend",
  "provider.anaconda.warning.title": "Toolondersteuning is beperkt",
  "provider.anaconda.warning.description":
    "Deze server bevestigt geen toolaanroepen. Acties van de codeeragent kunnen mislukken of niet beschikbaar zijn. Ga alleen verder als je deze beperkingen accepteert.",
  "provider.anaconda.action.download": "Anaconda Desktop downloaden",
  "provider.anaconda.action.open": "Anaconda Desktop openen",
  "provider.anaconda.action.checkAgain": "Opnieuw controleren",
  "provider.anaconda.action.continue": "Toch doorgaan",
  "provider.anaconda.action.manage": "Beheren / Vernieuwen",
  "provider.anaconda.toast.refreshed.title": "Anaconda Desktop vernieuwd",
  "provider.anaconda.toast.refreshed.description": "De actieve lokale server en modellen zijn up-to-date in aks_copilot.",
  "settings.providers.note.anacondaDesktop": "Voer een model uit dat lokaal door Anaconda Desktop wordt aangeboden.",
  "settings.providers.tag.local": "Lokaal",
} as const

export const dict = {
  ...part00,
  ...anacondaDesktopDict,
  ...cloudProviderDict,
  ...part01,
  ...part02,
  ...part03,
  ...part04,
  ...part05,
  ...part06,
}
