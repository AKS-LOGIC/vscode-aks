import { dict as en } from "./en"
type Keys = keyof typeof en

import { cloudProviderDict } from "./cloud-provider"

import { part00 } from "./parts/no/00-session"
import { part01 } from "./parts/no/01-task"
import { part02 } from "./parts/no/02-session"
import { part03 } from "./parts/no/03-workstyle"
import { part04 } from "./parts/no/04-settings"
import { part05 } from "./parts/no/05-settings"
import { part06 } from "./parts/no/06-notifications"

export const anacondaDesktopDict = {
  "provider.anaconda.title.connect": "Koble til Anaconda Desktop",
  "provider.anaconda.title.manage": "Administrer Anaconda Desktop",
  "provider.anaconda.status.checking": "Sjekker Anaconda Desktop...",
  "provider.anaconda.status.opening": "Åpner Anaconda Desktop...",
  "provider.anaconda.status.syncing": "Oppdaterer leverandørmodeller...",
  "provider.anaconda.status.ready": "Klar til å koble til",
  "provider.anaconda.status.waiting": "Venter på Desktop",
  "provider.anaconda.status.attention": "Trenger oppmerksomhet",
  "provider.anaconda.status.unavailable": "Utilgjengelig",
  "provider.anaconda.state.unsupported": "Anaconda Desktop støttes ikke på {{platform}}.",
  "provider.anaconda.state.notInstalled":
    "Installer Anaconda Desktop på denne maskinen, og kom deretter tilbake hit. aks_copilot kjører ikke installasjonsprogrammet for deg.",
  "provider.anaconda.state.notRunning":
    "Åpne Anaconda Desktop, fullfør oppsettet og logg inn, og velg deretter Sjekk igjen.",
  "provider.anaconda.state.invalidConfig":
    "Oppsettet av Anaconda Desktop er ufullstendig. Åpne Desktop, fullfør oppsettet, og start det på nytt om nødvendig.",
  "provider.anaconda.state.signedOut": "Åpne Anaconda Desktop og logg inn før du kobler til aks_copilot.",
  "provider.anaconda.state.unauthorized":
    "aks_copilot fikk ikke tilgang til Anaconda Desktop. Åpne Desktop, logg inn på nytt, og start det på nytt om nødvendig.",
  "provider.anaconda.state.unavailable":
    "Anaconda Desktop svarer ikke ennå. Åpne det og vent til applikasjonen er ferdig med å starte.",
  "provider.anaconda.state.noModel":
    "Last ned en tekstgenereringsmodell i Anaconda Desktop. Velg en med støtte for verktøykall når det er mulig, og start deretter serveren.",
  "provider.anaconda.state.noServer_one":
    "1 nedlastet tekstgenereringsmodell er tilgjengelig. Start en modellserver i Anaconda Desktop. Modeller med støtte for verktøykall anbefales på det sterkeste.",
  "provider.anaconda.state.noServer_other":
    "{{count}} nedlastede tekstgenereringsmodeller er tilgjengelige. Start en modellserver i Anaconda Desktop. Modeller med støtte for verktøykall anbefales på det sterkeste.",
  "provider.anaconda.state.unhealthy":
    "Den aktive inferensserveren er ikke sunn ennå. Sjekk den i Anaconda Desktop og start serveren på nytt om nødvendig.",
  "provider.anaconda.state.ready":
    "aks_copilot fant en sunn lokal tekstgenereringsserver og kan importere de gjeldende tilkoblingsinnstillingene.",
  "provider.anaconda.server": "Aktiv inferensserver",
  "provider.anaconda.context": "Kontekstvindu",
  "provider.anaconda.contextValue": "{{count}} tokens",
  "provider.anaconda.tools": "Verktøykall",
  "provider.anaconda.tools.supported": "Støttet",
  "provider.anaconda.tools.unsupported": "Ikke aktivert",
  "provider.anaconda.tools.unknown": "Ukjent",
  "provider.anaconda.warning.title": "Verktøystøtte er begrenset",
  "provider.anaconda.warning.description":
    "Denne serveren bekrefter ikke verktøykall. Handlinger fra kodeagenten kan mislykkes eller være utilgjengelige. Fortsett bare hvis du godtar disse begrensningene.",
  "provider.anaconda.action.download": "Last ned Anaconda Desktop",
  "provider.anaconda.action.open": "Åpne Anaconda Desktop",
  "provider.anaconda.action.checkAgain": "Sjekk igjen",
  "provider.anaconda.action.continue": "Fortsett likevel",
  "provider.anaconda.action.manage": "Administrer / Oppdater",
  "provider.anaconda.toast.refreshed.title": "Anaconda Desktop oppdatert",
  "provider.anaconda.toast.refreshed.description": "Den aktive lokale serveren og modellene er oppdatert i aks_copilot.",
  "settings.providers.note.anacondaDesktop": "Kjør en modell som serveres lokalt av Anaconda Desktop.",
  "settings.providers.tag.local": "Lokal",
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
} satisfies Partial<Record<Keys, string>>
