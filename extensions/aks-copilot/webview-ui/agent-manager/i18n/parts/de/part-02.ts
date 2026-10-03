// aks-copilot i18n chunk for de (3/3)
export const part02 = {
  "agentManager.worktree.health.absent-goneNote":
    "Weder Ordner noch Branch existieren noch. Entferne den Eintrag zum Aufräumen; Sitzungen bleiben unter „Lokal“.",
  "agentManager.worktree.health.unregistered": "Kein git-Worktree",
  "agentManager.worktree.health.unregisteredNote":
    "Der Ordner existiert, aber git verfolgt ihn nicht mehr als Worktree. Sein Status ist nicht lesbar.",
  "agentManager.worktree.health.unavailable": "Status nicht verfügbar",
  "agentManager.worktree.health.unavailableNote":
    "Git oder GitHub CLI hat nicht rechtzeitig geantwortet. Das Abfragen dieses Worktrees pausiert und wird wiederholt.",
  "agentManager.worktree.restore": "Worktree wiederherstellen",
  "agentManager.worktree.removeKeepSessions": "Entfernen, Sitzungen behalten",
  "agentManager.orphans.resolve": "Beheben…",
  "agentManager.orphans.summaryCount": "{{count}} übrig gebliebene(r) Worktree-Ordner",
  "agentManager.orphans.summarySize": "{{count}} übrig gebliebene(r) Worktree-Ordner · {{size}}",
  "agentManager.orphans.calculating": "Größe wird berechnet…",
  "agentManager.orphans.sizeUnknown": "unbekannt",
  "agentManager.orphans.dialogTitle": "Übrig gebliebene Worktree-Ordner",
  "agentManager.orphans.helpIntro":
    "aks_copilot legt jeden Worktree, den es erstellt, im Ordner .kilo/worktrees dieses Repositorys ab. Die folgenden Ordner liegen in diesem Ordner, aber git führt keinen davon als Worktree, sodass sie von nichts mehr verwendet werden.",
  "agentManager.orphans.helpCheckout":
    "Ein Ordner, der als git-Checkout markiert ist, enthält noch einen .git-Eintrag und möglicherweise nicht committete Arbeit. Diese Ordner bleiben nicht ausgewählt; öffnen Sie einen davon und prüfen Sie ihn, bevor Sie ihn löschen.",
  "agentManager.orphans.helpCauses":
    "Übrig gebliebene Ordner entstehen meist durch eine abgebrochene Löschung, einen außerhalb von aks_copilot entfernten Worktree oder ein Tool, das nach dem Entfernen noch in den Ordner geschrieben hat. Löschvorgänge, die noch laufen, werden hier nicht aufgeführt.",
  "agentManager.orphans.helpDelete":
    "Beim Löschen werden die ausgewählten Ordner endgültig von der Festplatte entfernt, ohne den Papierkorb zu durchlaufen. Kein Branch und kein aktiver Worktree wird angetastet. Die Größen zeigen, wie viel Speicherplatz jeder Ordner aktuell belegt.",
  "agentManager.orphans.helpMore": "Mehr anzeigen",
  "agentManager.orphans.helpLess": "Weniger anzeigen",
  "agentManager.orphans.columnPath": "Pfad",
  "agentManager.orphans.columnSize": "Größe",
  "agentManager.orphans.columnContents": "Inhalt",
  "agentManager.orphans.checkoutWarning": "enthält einen git-Checkout",
  "agentManager.orphans.footerSelected": "{{count}} ausgewählt · {{size}}",
  "agentManager.orphans.footerCheckouts": "{{count}} enthalten noch einen git-Checkout",
  "agentManager.orphans.reveal": "Im Dateisystem anzeigen",
  "agentManager.orphans.revealMac": "Im Finder anzeigen",
  "agentManager.orphans.revealWindows": "Im Explorer anzeigen",
  "agentManager.orphans.revealLinux": "In Dateien anzeigen",
  "agentManager.orphans.deleteButton": "{{count}} Ordner löschen ({{size}})",
  "agentManager.orphans.cancel": "Abbrechen",
  "agentManager.error.title": "Agent-Manager-Fehler",
}
