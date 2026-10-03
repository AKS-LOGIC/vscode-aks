// aks-copilot i18n chunk for it (3/3)
export const part02 = {
  "agentManager.worktree.health.absent-goneNote":
    "Né la cartella né il branch esistono più. Rimuovi la voce per fare ordine; le sessioni restano sotto Locale.",
  "agentManager.worktree.health.unregistered": "Non è un worktree git",
  "agentManager.worktree.health.unregisteredNote":
    "La cartella esiste, ma git non la traccia più come worktree. Lo stato non è leggibile.",
  "agentManager.worktree.health.unavailable": "Stato non disponibile",
  "agentManager.worktree.health.unavailableNote":
    "Git o GitHub CLI non ha risposto in tempo. Il polling di questo worktree è in pausa e verrà ritentato.",
  "agentManager.worktree.restore": "Ripristina worktree",
  "agentManager.worktree.removeKeepSessions": "Rimuovi, mantieni le sessioni",
  "agentManager.orphans.resolve": "Risolvi…",
  "agentManager.orphans.summaryCount": "{{count}} cartella(e) di worktree rimasta(e)",
  "agentManager.orphans.summarySize": "{{count}} cartella(e) di worktree rimasta(e) · {{size}}",
  "agentManager.orphans.calculating": "calcolo delle dimensioni…",
  "agentManager.orphans.sizeUnknown": "sconosciuta",
  "agentManager.orphans.dialogTitle": "Cartelle di worktree rimaste",
  "agentManager.orphans.helpIntro":
    "aks_copilot tiene ogni worktree che crea nella cartella .kilo/worktrees di questa repository. Le cartelle elencate qui sotto si trovano in quella cartella, ma git non ne elenca nessuna come worktree, quindi non sono più usate da niente.",
  "agentManager.orphans.helpCheckout":
    "Una cartella segnalata come contenente un checkout git ha ancora una voce .git al suo interno e può contenere lavoro non committato. Quelle cartelle restano deselezionate, quindi aprine una e controllala prima di eliminarla.",
  "agentManager.orphans.helpCauses":
    "Le cartelle rimaste derivano di solito da un'eliminazione interrotta, da un worktree rimosso fuori da aks_copilot o da uno strumento che ha scritto nella cartella dopo la rimozione. Le eliminazioni ancora in corso non sono elencate qui.",
  "agentManager.orphans.helpDelete":
    "L'eliminazione rimuove definitivamente dal disco le cartelle selezionate, senza passare dal Cestino. Nessun branch e nessun worktree attivo viene toccato. Le dimensioni indicano lo spazio che ogni cartella occupa sul disco in questo momento.",
  "agentManager.orphans.helpMore": "Mostra altro",
  "agentManager.orphans.helpLess": "Mostra meno",
  "agentManager.orphans.columnPath": "Percorso",
  "agentManager.orphans.columnSize": "Dimensione",
  "agentManager.orphans.columnContents": "Contenuto",
  "agentManager.orphans.checkoutWarning": "contiene un checkout git",
  "agentManager.orphans.footerSelected": "{{count}} selezionate · {{size}}",
  "agentManager.orphans.footerCheckouts": "{{count}} contengono ancora un checkout git",
  "agentManager.orphans.reveal": "Mostra nel sistema",
  "agentManager.orphans.revealMac": "Mostra nel Finder",
  "agentManager.orphans.revealWindows": "Mostra in Esplora file",
  "agentManager.orphans.revealLinux": "Mostra nei file",
  "agentManager.orphans.deleteButton": "Elimina {{count}} cartelle ({{size}})",
  "agentManager.orphans.cancel": "Annulla",
  "agentManager.error.title": "Errore di Agent Manager",
}
