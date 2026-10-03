// aks-copilot i18n chunk for fr (3/3)
export const part02 = {
  "agentManager.worktree.health.unregistered": "Pas un worktree git",
  "agentManager.worktree.health.unregisteredNote":
    "Le dossier existe, mais git ne le suit plus comme worktree. Son état est illisible.",
  "agentManager.worktree.health.unavailable": "État indisponible",
  "agentManager.worktree.health.unavailableNote":
    "Git ou GitHub CLI n'a pas répondu à temps. L'interrogation de ce worktree est suspendue et sera réessayée.",
  "agentManager.worktree.restore": "Restaurer le worktree",
  "agentManager.worktree.removeKeepSessions": "Supprimer en gardant les sessions",
  "agentManager.orphans.resolve": "Résoudre…",
  "agentManager.orphans.summaryCount": "{{count}} dossier(s) de worktree résiduel(s)",
  "agentManager.orphans.summarySize": "{{count}} dossier(s) de worktree résiduel(s) · {{size}}",
  "agentManager.orphans.calculating": "calcul de la taille…",
  "agentManager.orphans.sizeUnknown": "inconnue",
  "agentManager.orphans.dialogTitle": "Dossiers de worktree résiduels",
  "agentManager.orphans.helpIntro":
    "aks_copilot place chaque worktree qu'il crée dans le dossier .kilo/worktrees de ce dépôt. Les dossiers ci-dessous se trouvent dans ce dossier, mais git n'en répertorie aucun comme worktree : plus rien ne les utilise.",
  "agentManager.orphans.helpCheckout":
    "Un dossier signalé comme contenant un checkout git possède encore une entrée .git et peut renfermer du travail non commité. Ces dossiers restent désélectionnés : ouvrez-en un et vérifiez-le avant de le supprimer.",
  "agentManager.orphans.helpCauses":
    "Les résidus proviennent généralement d'une suppression interrompue, d'un worktree supprimé en dehors de aks_copilot ou d'un outil qui a écrit dans le dossier après sa suppression. Les suppressions encore en cours ne sont pas listées ici.",
  "agentManager.orphans.helpDelete":
    "La suppression retire définitivement du disque les dossiers sélectionnés, sans passer par la Corbeille. Aucune branche ni aucun worktree actif n'est touché. Les tailles correspondent à l'espace disque occupé par chaque dossier en ce moment.",
  "agentManager.orphans.helpMore": "Afficher plus",
  "agentManager.orphans.helpLess": "Afficher moins",
  "agentManager.orphans.columnPath": "Chemin",
  "agentManager.orphans.columnSize": "Taille",
  "agentManager.orphans.columnContents": "Contenu",
  "agentManager.orphans.checkoutWarning": "contient un checkout git",
  "agentManager.orphans.footerSelected": "{{count}} sélectionné(s) · {{size}}",
  "agentManager.orphans.footerCheckouts": "{{count}} contiennent encore un checkout git",
  "agentManager.orphans.reveal": "Afficher dans l'explorateur du système",
  "agentManager.orphans.revealMac": "Afficher dans le Finder",
  "agentManager.orphans.revealWindows": "Afficher dans l'Explorateur",
  "agentManager.orphans.revealLinux": "Afficher dans les fichiers",
  "agentManager.orphans.deleteButton": "Supprimer {{count}} dossiers ({{size}})",
  "agentManager.orphans.cancel": "Annuler",
  "agentManager.error.title": "Erreur Agent Manager",
}
