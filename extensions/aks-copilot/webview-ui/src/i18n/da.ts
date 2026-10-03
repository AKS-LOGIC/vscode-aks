import { cloudProviderDict } from "./cloud-provider"

import { part00 } from "./parts/da/00-session"
import { part01 } from "./parts/da/01-task"
import { part02 } from "./parts/da/02-sidebar"
import { part03 } from "./parts/da/03-session"
import { part04 } from "./parts/da/04-settings"
import { part05 } from "./parts/da/05-settings"
import { part06 } from "./parts/da/06-chat"

export const anacondaDesktopDict = {
  "provider.anaconda.title.connect": "Forbind Anaconda Desktop",
  "provider.anaconda.title.manage": "Administrer Anaconda Desktop",
  "provider.anaconda.status.checking": "Tjekker Anaconda Desktop...",
  "provider.anaconda.status.opening": "Åbner Anaconda Desktop...",
  "provider.anaconda.status.syncing": "Opdaterer udbydermodeller...",
  "provider.anaconda.status.ready": "Klar til at forbinde",
  "provider.anaconda.status.waiting": "Venter på Desktop",
  "provider.anaconda.status.attention": "Kræver opmærksomhed",
  "provider.anaconda.status.unavailable": "Utilgængelig",
  "provider.anaconda.state.unsupported": "Anaconda Desktop understøttes ikke på {{platform}}.",
  "provider.anaconda.state.notInstalled":
    "Installer Anaconda Desktop på denne maskine, og vend derefter tilbage hertil. aks_copilot kører ikke installationsprogrammet for dig.",
  "provider.anaconda.state.notRunning":
    "Åbn Anaconda Desktop, færdiggør opsætningen og log ind, og vælg derefter Tjek igen.",
  "provider.anaconda.state.invalidConfig":
    "Opsætningen af Anaconda Desktop er ufuldstændig. Åbn Desktop, færdiggør opsætningen, og genstart den om nødvendigt.",
  "provider.anaconda.state.signedOut": "Åbn Anaconda Desktop og log ind, før du forbinder aks_copilot.",
  "provider.anaconda.state.unauthorized":
    "aks_copilot kunne ikke få adgang til Anaconda Desktop. Åbn Desktop, log ind igen, og genstart den om nødvendigt.",
  "provider.anaconda.state.unavailable":
    "Anaconda Desktop svarer ikke endnu. Åbn den, og vent på, at applikationen er færdig med at starte.",
  "provider.anaconda.state.noModel":
    "Download en tekstgenereringsmodel i Anaconda Desktop. Vælg en med understøttelse af værktøjskald, når det er muligt, og start derefter dens server.",
  "provider.anaconda.state.noServer_one":
    "Der er 1 downloadet tekstgenereringsmodel tilgængelig. Start en modelserver i Anaconda Desktop. Modeller med understøttelse af værktøjskald anbefales kraftigt.",
  "provider.anaconda.state.noServer_other":
    "Der er {{count}} downloadede tekstgenereringsmodeller tilgængelige. Start en modelserver i Anaconda Desktop. Modeller med understøttelse af værktøjskald anbefales kraftigt.",
  "provider.anaconda.state.unhealthy":
    "Den aktive inferensserver er ikke sund endnu. Tjek den i Anaconda Desktop, og genstart serveren om nødvendigt.",
  "provider.anaconda.state.ready":
    "aks_copilot fandt en sund lokal tekstgenereringsserver og kan importere dens aktuelle forbindelsesindstillinger.",
  "provider.anaconda.server": "Aktiv inferensserver",
  "provider.anaconda.context": "Kontekstvindue",
  "provider.anaconda.contextValue": "{{count}} tokens",
  "provider.anaconda.tools": "Værktøjskald",
  "provider.anaconda.tools.supported": "Understøttet",
  "provider.anaconda.tools.unsupported": "Ikke aktiveret",
  "provider.anaconda.tools.unknown": "Ukendt",
  "provider.anaconda.warning.title": "Værktøjsunderstøttelse er begrænset",
  "provider.anaconda.warning.description":
    "Denne server bekræfter ikke værktøjskald. Handlinger fra kodningsagenten kan mislykkes eller være utilgængelige. Fortsæt kun, hvis du accepterer disse begrænsninger.",
  "provider.anaconda.action.download": "Download Anaconda Desktop",
  "provider.anaconda.action.open": "Åbn Anaconda Desktop",
  "provider.anaconda.action.checkAgain": "Tjek igen",
  "provider.anaconda.action.continue": "Fortsæt alligevel",
  "provider.anaconda.action.manage": "Administrer / Opdater",
  "provider.anaconda.toast.refreshed.title": "Anaconda Desktop opdateret",
  "provider.anaconda.toast.refreshed.description": "Den aktive lokale server og modeller er opdaterede i aks_copilot.",
  "settings.providers.note.anacondaDesktop": "Kør en model, der serveres lokalt af Anaconda Desktop.",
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
}
