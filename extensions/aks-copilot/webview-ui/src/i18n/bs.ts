import { cloudProviderDict } from "./cloud-provider"

import { part00 } from "./parts/bs/00-session"
import { part01 } from "./parts/bs/01-task"
import { part02 } from "./parts/bs/02-sidebar"
import { part03 } from "./parts/bs/03-session"
import { part04 } from "./parts/bs/04-settings"
import { part05 } from "./parts/bs/05-settings"
import { part06 } from "./parts/bs/06-diffviewer"

export const anacondaDesktopDict = {
  "provider.anaconda.title.connect": "Poveži Anaconda Desktop",
  "provider.anaconda.title.manage": "Upravljaj Anaconda Desktopom",
  "provider.anaconda.status.checking": "Provjeravanje Anaconda Desktopa...",
  "provider.anaconda.status.opening": "Otvaranje Anaconda Desktopa...",
  "provider.anaconda.status.syncing": "Osvježavanje modela provajdera...",
  "provider.anaconda.status.ready": "Spremno za povezivanje",
  "provider.anaconda.status.waiting": "Čekanje na Desktop",
  "provider.anaconda.status.attention": "Potrebna pažnja",
  "provider.anaconda.status.unavailable": "Nedostupno",
  "provider.anaconda.state.unsupported": "Anaconda Desktop nije podržan na {{platform}}.",
  "provider.anaconda.state.notInstalled":
    "Instalirajte Anaconda Desktop na ovom računaru, zatim se vratite ovdje. aks_copilot ne pokreće instalacijski program umjesto vas.",
  "provider.anaconda.state.notRunning":
    "Otvorite Anaconda Desktop, dovršite postavljanje i prijavite se, zatim odaberite Provjeri ponovo.",
  "provider.anaconda.state.invalidConfig":
    "Postavljanje Anaconda Desktopa nije dovršeno. Otvorite Desktop, dovršite postavljanje i ponovo ga pokrenite ako je potrebno.",
  "provider.anaconda.state.signedOut": "Otvorite Anaconda Desktop i prijavite se prije povezivanja Kila.",
  "provider.anaconda.state.unauthorized":
    "aks_copilot nije mogao pristupiti Anaconda Desktopu. Otvorite Desktop, ponovo se prijavite i ponovo ga pokrenite ako je potrebno.",
  "provider.anaconda.state.unavailable":
    "Anaconda Desktop još ne odgovara. Otvorite ga i sačekajte da se aplikacija u potpunosti pokrene.",
  "provider.anaconda.state.noModel":
    "U Anaconda Desktopu preuzmite model za generisanje teksta. Odaberite onaj s pozivanjem alata kad je moguće, zatim pokrenite njegov server.",
  "provider.anaconda.state.noServer_one":
    "Dostupan je 1 preuzeti model za generisanje teksta. U Anaconda Desktopu pokrenite server modela. Modeli s podrškom za pozivanje alata se snažno preporučuju.",
  "provider.anaconda.state.noServer_other":
    "Preuzeti modeli za generisanje teksta dostupni su (ukupno: {{count}}). U Anaconda Desktopu pokrenite server modela. Modeli s podrškom za pozivanje alata se snažno preporučuju.",
  "provider.anaconda.state.unhealthy":
    "Aktivni server za zaključivanje još nije ispravan. Provjerite ga u Anaconda Desktopu i ponovo pokrenite server ako je potrebno.",
  "provider.anaconda.state.ready":
    "aks_copilot je pronašao ispravan lokalni server za generisanje teksta i može uvesti njegove trenutne postavke veze.",
  "provider.anaconda.server": "Aktivni server za zaključivanje",
  "provider.anaconda.context": "Kontekstni prozor",
  "provider.anaconda.contextValue": "{{count}} tokena",
  "provider.anaconda.tools": "Pozivanje alata",
  "provider.anaconda.tools.supported": "Podržano",
  "provider.anaconda.tools.unsupported": "Nije omogućeno",
  "provider.anaconda.tools.unknown": "Nepoznato",
  "provider.anaconda.warning.title": "Podrška za alate je ograničena",
  "provider.anaconda.warning.description":
    "Ovaj server ne potvrđuje pozivanje alata. Radnje agenta za kodiranje mogu biti neuspješne ili nedostupne. Nastavite samo ako prihvatate ova ograničenja.",
  "provider.anaconda.action.download": "Preuzmi Anaconda Desktop",
  "provider.anaconda.action.open": "Otvori Anaconda Desktop",
  "provider.anaconda.action.checkAgain": "Provjeri ponovo",
  "provider.anaconda.action.continue": "Ipak nastavi",
  "provider.anaconda.action.manage": "Upravljaj / Osvježi",
  "provider.anaconda.toast.refreshed.title": "Anaconda Desktop osvježen",
  "provider.anaconda.toast.refreshed.description": "Aktivni lokalni server i modeli su ažurirani u Kilu.",
  "settings.providers.note.anacondaDesktop": "Pokrenite model koji lokalno poslužuje Anaconda Desktop.",
  "settings.providers.tag.local": "Lokalno",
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
