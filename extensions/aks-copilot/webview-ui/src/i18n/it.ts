import { cloudProviderDict } from "./cloud-provider"

import { part00 } from "./parts/it/00-session"
import { part01 } from "./parts/it/01-task"
import { part02 } from "./parts/it/02-sound"
import { part03 } from "./parts/it/03-profile"
import { part04 } from "./parts/it/04-settings"
import { part05 } from "./parts/it/05-settings"
import { part06 } from "./parts/it/06-settings"
import { part07 } from "./parts/it/07-settings"

export const anacondaDesktopDict = {
  "provider.anaconda.title.connect": "Connetti Anaconda Desktop",
  "provider.anaconda.title.manage": "Gestisci Anaconda Desktop",
  "provider.anaconda.status.checking": "Controllo di Anaconda Desktop in corso...",
  "provider.anaconda.status.opening": "Apertura di Anaconda Desktop in corso...",
  "provider.anaconda.status.syncing": "Aggiornamento dei modelli del provider in corso...",
  "provider.anaconda.status.ready": "Pronto per la connessione",
  "provider.anaconda.status.waiting": "In attesa di Desktop",
  "provider.anaconda.status.attention": "Richiede attenzione",
  "provider.anaconda.status.unavailable": "Non disponibile",
  "provider.anaconda.state.unsupported": "Anaconda Desktop non è supportato su {{platform}}.",
  "provider.anaconda.state.notInstalled":
    "Installa Anaconda Desktop su questo computer, poi torna qui. aks_copilot non esegue il programma di installazione per te.",
  "provider.anaconda.state.notRunning":
    "Apri Anaconda Desktop, completa la configurazione e accedi, poi scegli Controlla di nuovo.",
  "provider.anaconda.state.invalidConfig":
    "La configurazione di Anaconda Desktop è incompleta. Apri Desktop, completa la configurazione e riavvialo se necessario.",
  "provider.anaconda.state.signedOut": "Apri Anaconda Desktop e accedi prima di connettere aks_copilot.",
  "provider.anaconda.state.unauthorized":
    "aks_copilot non è riuscito ad accedere ad Anaconda Desktop. Apri Desktop, accedi di nuovo e riavvialo se necessario.",
  "provider.anaconda.state.unavailable":
    "Anaconda Desktop non risponde ancora. Aprilo e attendi che l'applicazione finisca di avviarsi.",
  "provider.anaconda.state.noModel":
    "In Anaconda Desktop, scarica un modello di generazione del testo. Quando possibile, scegline uno con il supporto alle chiamate agli strumenti, poi avvia il suo server.",
  "provider.anaconda.state.noServer_one":
    "È disponibile 1 modello di generazione del testo scaricato. In Anaconda Desktop, avvia un server di modelli. I modelli che supportano le chiamate agli strumenti sono fortemente consigliati.",
  "provider.anaconda.state.noServer_other":
    "Sono disponibili {{count}} modelli di generazione del testo scaricati. In Anaconda Desktop, avvia un server di modelli. I modelli che supportano le chiamate agli strumenti sono fortemente consigliati.",
  "provider.anaconda.state.unhealthy":
    "Il server di inferenza attivo non è ancora integro. Controllalo in Anaconda Desktop e riavvia il server se necessario.",
  "provider.anaconda.state.ready":
    "aks_copilot ha trovato un server locale di generazione del testo integro e può importare le sue attuali impostazioni di connessione.",
  "provider.anaconda.server": "Server di inferenza attivo",
  "provider.anaconda.context": "Finestra di contesto",
  "provider.anaconda.contextValue": "{{count}} token",
  "provider.anaconda.tools": "Chiamata agli strumenti",
  "provider.anaconda.tools.supported": "Supportata",
  "provider.anaconda.tools.unsupported": "Non abilitata",
  "provider.anaconda.tools.unknown": "Sconosciuta",
  "provider.anaconda.warning.title": "Il supporto agli strumenti è limitato",
  "provider.anaconda.warning.description":
    "Questo server non conferma la chiamata agli strumenti. Le azioni dell'agente di programmazione potrebbero non riuscire o non essere disponibili. Continua solo se accetti queste limitazioni.",
  "provider.anaconda.action.download": "Scarica Anaconda Desktop",
  "provider.anaconda.action.open": "Apri Anaconda Desktop",
  "provider.anaconda.action.checkAgain": "Controlla di nuovo",
  "provider.anaconda.action.continue": "Continua comunque",
  "provider.anaconda.action.manage": "Gestisci / Aggiorna",
  "provider.anaconda.toast.refreshed.title": "Anaconda Desktop aggiornato",
  "provider.anaconda.toast.refreshed.description": "Il server locale attivo e i modelli sono aggiornati in aks_copilot.",
  "settings.providers.note.anacondaDesktop": "Esegui un modello servito localmente da Anaconda Desktop.",
  "settings.providers.tag.local": "Locale",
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
  ...part07,
} as const
