// aks-copilot i18n chunk for fr (7).

export const part06 = {
  "settings.autoApprove.tool.glob":
    "Faire correspondre les fichiers par modèle. Permet la correspondance de fichiers à l'aide de modèles glob (ex. src/**/*.ts).",
  "settings.autoApprove.tool.grep":
    "Rechercher dans le contenu des fichiers. Permet la recherche basée sur les expressions régulières dans les fichiers.",
  "settings.autoApprove.tool.list":
    "Lister le contenu du répertoire. Permet de visualiser les fichiers et dossiers dans un répertoire.",
  "settings.autoApprove.tool.bash":
    "Exécuter des commandes de terminal. Permet l'exécution de commandes shell (ex. git status).",
  "settings.autoApprove.tool.task":
    "Lancer des sous-agents. Permet de démarrer des sous-agents spécialisés pour des tâches spécifiques.",
  "settings.autoApprove.tool.skill":
    "Charger des compétences. Permet de charger des compétences prédéfinies par leur nom.",
  "settings.autoApprove.tool.lsp":
    "Interroger le serveur de langage. Permet d'exécuter des requêtes de serveur de langage pour l'intelligence du code.",
  "settings.autoApprove.tool.todoreadwrite":
    "Gérer la liste des tâches. Permet de lire et de mettre à jour la liste des tâches interne.",
  "settings.autoApprove.tool.webfetch": "Récupérer une URL. Permet de récupérer le contenu d'une URL spécifique.",
  "settings.autoApprove.tool.websearch": "Search the web through your browser. Allows performing browser-backed web searches.",
  "settings.autoApprove.tool.external_directory":
    "Accéder aux fichiers en dehors de l'espace de travail. Déclenché lors de l'accès à des fichiers en dehors du répertoire de projet actuel.",
  "settings.autoApprove.tool.doom_loop":
    "Prévenir les actions identiques répétées. Déclenché lorsque le même appel d'outil se répète avec une entrée identique.",
  "settings.checkpoints.enable.title": "Activer les instantanés",
  "settings.checkpoints.enable.description": "Créer des points de contrôle avant les modifications de fichiers",
  "settings.autoCleanup.enable.title": "Activer le nettoyage automatique des sessions",
  "settings.autoCleanup.enable.description":
    "Supprime automatiquement l'ancien historique des sessions après un nombre de jours fixe, dans tous les projets et tous les clients aks_copilot de cette machine, pas seulement dans cette fenêtre. Les sessions en cours et celles avec un fork récent ne sont jamais supprimées. La suppression est définitive.",
  "settings.autoCleanup.defaultRetention.title": "Conserver les sessions (jours)",
  "settings.autoCleanup.defaultRetention.description":
    "Durée de conservation de l'historique des sessions avant sa suppression par le nettoyage automatique.",
  "settings.autoCleanup.lastRun.title": "Dernier nettoyage",
  "settings.autoCleanup.lastRun.never": "Jamais exécuté",
  "settings.autoCleanup.result":
    "{{date}} : {{deleted}} sessions supprimées sur {{scanned}} ({{active}} actives ignorées, {{failed}} échouées) en {{seconds}}s",
  "settings.autoCleanup.starting": "Démarrage du nettoyage des sessions...",
  "settings.autoCleanup.error.status":
    "L'état du nettoyage des sessions est temporairement indisponible. Nouvelle tentative...",
  "settings.autoCleanup.error.timeout": "En attente de l'état du nettoyage. Le backend prend plus de temps que prévu.",
  "settings.autoCleanup.error.run":
    "Impossible de confirmer que le nettoyage des sessions est terminé. Vérifiez le résultat du dernier nettoyage avant de réessayer.",
  "settings.autoCleanup.progress.scanning": "Analyse des sessions : {{processed}}/{{total}} traitées",
  "settings.autoCleanup.progress.deleting":
    "Suppression des sessions : {{processed}}/{{total}} traitées ({{deleted}} supprimées, {{failed}} échouées)",
  "settings.autoCleanup.runNow": "Lancer le nettoyage maintenant",
  "settings.autoCleanup.runNow.confirm":
    "Supprimer définitivement les sessions expirées dans tous les projets et tous les clients aks_copilot de cette machine ?",
  "settings.context.autoCompaction.title": "Compaction automatique",
  "settings.context.autoCompaction.description":
    "Compacter automatiquement le contexte avant qu'il n'atteigne la limite",
  "settings.context.compaction.title": "Compactage",
  "settings.context.compactionModel.title": "Modèle de compactage",
  "settings.context.compactionModel.description":
    "Modèle utilisé pour le compactage automatique et manuel. Laissez ce champ vide pour utiliser le modèle de chat. Le coût, la vitesse et la qualité du résumé dépendent du modèle.",
  "settings.context.compactionModel.useChatModel": "Utiliser le modèle de chat",
  "settings.context.compactionModel.hint":
    "Pour choisir le modèle utilisé pour le compactage, consultez les paramètres des Modèles.",
  "settings.context.compactionLimit.title": "Limite de compactage automatique",
  "settings.context.compactionLimit.description":
    "Compacter lorsque le contexte atteint ce pourcentage de la fenêtre du modèle. Laissez vide pour utiliser uniquement la marge de sécurité.",
  "settings.context.prune.title": "Élaguer les anciennes sorties",
  "settings.context.prune.description": "Supprimer les anciennes sorties d'outils pendant la compaction",
  "settings.context.watcherPatterns": "Motifs d'ignorance de l'observateur",
  "settings.context.watcherPatterns.description": "Motifs glob pour les fichiers que l'observateur doit ignorer",
  "settings.context.memory.title": "Mémoire",
  "settings.context.memory.project.title": "Mémoire du projet",
  "settings.context.memory.autoSave.title": "Enregistrement automatique de la mémoire du projet",
  "settings.context.memory.autoSave.description":
    "Enregistrer automatiquement les faits durables du projet à partir des tours terminés lorsque la mémoire est activée.",
  "settings.context.memory.storage.title": "Storage",
  "settings.context.memory.status.notLoaded": "Non chargée",
  "settings.context.memory.status.disabled": "Désactivée",
  "settings.context.memory.status.enabledTokens": "Enabled - ~{{tokens}} stored tokens",
  "settings.context.memory.storage.path": "{{path}}",
  "settings.context.memory.storage.enable": "Enable memory to create project memory files.",
  "settings.context.memory.inspect": "Inspecter",
  "chat.memory.project.disabled": "Mémoire du projet désactivée",
  "chat.memory.project.empty": "This project doesn't have any memory yet. It will start showing after you use aks_copilot.",
  "chat.memory.command.failed": "La commande de mémoire a échoué",
  "chat.memory.updated": "Memory updated",
  "chat.memory.rebuild": "Memory index rebuilt",
  "settings.commitMessage.title": "Commit Message",
  "settings.commitMessage.override.title": "Utiliser un prompt personnalisé",
  "settings.commitMessage.override.description":
    "Remplacer le prompt par défaut pour le commit message. Lorsque cette option est activée, votre prompt personnalisé remplace entièrement le prompt intégré pour les conventional commits.",
  "settings.commitMessage.prompt.title": "prompt personnalisé",
  "settings.commitMessage.prompt.description":
    "prompt système envoyé à l'IA lors de la génération des commit messages. Cela remplace entièrement le prompt par défaut.",
  "settings.commitMessage.prompt.placeholder":
    "par ex. Générer des commit messages en espagnol en suivant le format conventional commits. Retourner UNIQUEMENT le commit message.",
  "settings.commitMessage.language.sync": "Synchronisation avec la langue UI",
  "settings.commitMessage.language.description":
    "Choisissez la langue à utiliser pour les messages de commit générés par l'IA:",
  "settings.display.preview.title": "Aperçu",
  "settings.display.presets.title": "Préréglages d'affichage",
  "settings.display.presets.description":
    "Modifie les options d'affichage ci-dessous, pas les autorisations. Enregistrez pour appliquer.",
  "settings.display.preview.model": "Modèle d'exemple",
  "settings.display.preview.prompt": "Supprimez les espaces superflus dans la salutation et vérifiez les tests.",
  "settings.display.preview.reasoning":
    "**Vérifiez la salutation.** La fonction doit produire la même salutation pour un nom simple et un nom entouré d'espaces superflus. Je conserve la signature de fonction et le format de salutation existants et ne change que la manière dont le nom entre dans la chaîne renvoyée.\n\nPour une entrée comme `  Ada  `, les espaces indésirables appartiennent à l'entrée, pas au modèle de salutation. Rogner la salutation terminée laisserait des espaces à côté du nom. L'opération de rognage doit donc avoir lieu avant l'insertion du nom.\n\nJe consulterai la documentation sur les chaînes pour confirmer que `trim()` supprime les espaces blancs aux deux extrémités et renvoie une nouvelle chaîne. Elle devrait laisser l'entrée d'origine inchangée. Aucune expression régulière, dépendance supplémentaire ni fonction auxiliaire distincte n'est nécessaire pour cette modification.\n\nLes espaces à l'intérieur d'un nom doivent rester intacts. Un nom comme `Ada Lovelace` ne doit pas devenir `AdaLovelace`, et sa casse ne doit pas changer. Une entrée vide ou composée uniquement d'espaces ne nécessite pas de nouvelle salutation de repli dans le cadre de cette correction ciblée.\n\nLa modification peut rester dans l'expression de retour en utilisant `name.trim()` là où le modèle utilise actuellement `name`. Je préserverai la ponctuation environnante et l'espace intentionnel après la salutation. Cela garde le diff petit et rend le comportement facile à vérifier.\n\nEnfin, j'exécuterai `bun test greeting.test.ts` et vérifierai les deux résultats. Le cas du nom complété par des espaces devrait confirmer que les espaces superflus sont supprimés, tandis que le cas du nom simple protège la sortie existante. Je ne signalerai la modification et les résultats des tests qu'après la fin de la commande.",
  "settings.display.preview.shell": "Vérifiez le test de salutation",
  "settings.display.preview.shellOutput":
    "bun test greeting.test.ts\n\n[pass] supprime les espaces superflus\n[pass] préserve un nom simple\n\n2 tests réussis",
  "settings.display.preview.query": "Rognage de chaînes",
  "settings.display.preview.result": "trim() supprime les espaces aux deux extrémités d'une chaîne.",
  "settings.display.preview.answer":
    "Mise à jour de la salutation pour supprimer les espaces superflus. Les deux tests réussissent.",
  "settings.display.username.title": "Nom d'utilisateur",
  "settings.display.username.description": "Nom d'utilisateur personnalisé dans les conversations",
  "settings.display.fontSize.title": "Taille de la police",
  "settings.display.fontSize.description":
    "Ajustez la taille de la police de la webview UI de aks_copilot indépendamment de VS Code.",
  "settings.display.reasoningDisplay.title": "Blocs de raisonnement",
  "settings.display.reasoningDisplay.description":
    "Choisissez comment démarrent les blocs de raisonnement. Développés affiche le texte complet, Aperçu le limite à un court aperçu défilant, et En-tête affiche uniquement le titre et l'indicateur de streaming jusqu'à ce que vous l'ouvriez.",
  "settings.display.reasoningDisplay.expanded": "Développés",
  "settings.display.reasoningDisplay.preview": "Aperçu",
  "settings.display.reasoningDisplay.headline": "En-tête",
  "settings.display.shiftTabCycle.title": "Parcourir l'effort de raisonnement avec Shift+Tab",
  "settings.display.shiftTabCycle.description":
    "Appuyez sur Shift+Tab dans un champ de saisie de prompt pour passer au niveau d'effort de raisonnement suivant. Désactivez cette option pour conserver Shift+Tab pour la navigation du focus au clavier.",
  "settings.display.terminalCommand.title": "Blocs de commande de terminal",
  "settings.display.terminalCommand.description":
    "Choisissez si les blocs de commande de terminal sont initialement développés ou réduits.",
  "settings.display.terminalCommand.expanded": "Développés",
  "settings.display.terminalCommand.collapsed": "Réduits",
  "settings.display.codeEdit.title": "Blocs de modification du code",
  "settings.display.codeEdit.description":
    "Choisissez si les blocs de modification du code et de différences sont initialement développés ou réduits.",
  "settings.display.codeEdit.expanded": "Développés",
  "settings.display.codeEdit.collapsed": "Réduits",
  "settings.display.mcpTool.title": "Blocs d'outils MCP et génériques",
  "settings.display.mcpTool.description":
    "Choisissez si les blocs d'outils MCP et génériques sont initialement développés ou réduits.",
  "settings.display.mcpTool.expanded": "Développés",
  "settings.display.mcpTool.collapsed": "Réduits",
  "settings.display.tokenThroughput.title": "Afficher le débit de tokens",
  "settings.display.tokenThroughput.description":
    "Afficher la vitesse de génération du texte (tokens/sec) dans le dernier message de l’assistant et dans l’en-tête de la tâche. Affichée par défaut ; désactivez ce paramètre pour la masquer si nécessaire.",
  "settings.display.autoApprovalReason.title": "Afficher la raison de l'approbation automatique",
  "settings.display.autoApprovalReason.description":
    "Indique pourquoi un appel d'outil a été approuvé automatiquement, par exemple une règle d'autorisation correspondante ou une valeur par défaut d'agent.",
  "chat.throughput.tooltip":
    "Average {{speed}} tokens/s for this turn. Includes output and reasoning tokens; excludes tool execution and waiting time.",
  "chat.throughput.tooltip.missing": "Throughput metrics unavailable for this turn.",
  "settings.providers.defaultModel.title": "Modèle par défaut",
  "settings.providers.defaultModel.description": "Modèle principal pour les conversations",
  "settings.providers.smallModel.title": "Petit modèle",
  "settings.providers.smallModel.description":
    "Modèle léger pour la génération de titres, de messages de commit, l'amélioration de prompts et d'autres tâches rapides",
  "settings.providers.disabled": "Fournisseurs désactivés",
  "settings.providers.disabled.description": "Fournisseurs à masquer de la liste",
  "settings.providers.disabled.enable": "Activer",
  "settings.providers.notSet": "Non défini (utiliser la valeur par défaut du serveur)",
  "dialog.model.notSet": "Non défini",
  "profile.personalAccount": "Compte personnel",
  "profile.switchingAccount": "Changement de compte…",
  // Agent Manager strings live in webview-ui/agent-manager/i18n/fr.ts

  "question.summary": "{{n}} sur {{total}} questions",
  "common.review": "Réviser",
  "settings.aboutaks-copilot.rooImport.description":
    "Importer l'historique des conversations depuis une installation de Roo Code.",
  "settings.aboutaks-copilot.rooImport.button": "Importer les sessions depuis Roo Code",
  "migration.roo.button": "Importer les sessions",
  "migration.roo.empty": "Aucune session Roo Code trouvée.",
  "migration.migrate.selectLabel": "Sélectionnez ce que vous souhaitez migrer",
  "migration.migrate.chatHistory": "Sessions de discussion et historique",
  // Migrate — completion
  "migration.complete.summary": "{{success}} éléments sur {{total}} migrés avec succès.",
  "migration.complete.done": "Terminé",
  "migration.migrate.sessionsDetected": "{{count}} sessions détectées",
  "migration.error.continue": "Continuer",
  "migration.sessionSummary.title": "Résumé :",
  "migration.sessionSummary.copy": "Copier le rapport",
  "migration.sessionSummary.toast.copied": "Rapport copié",
  "migration.sessionSummary.successful": "Réussies",
  "migration.sessionSummary.skipped": "Ignorées",
  "migration.sessionSummary.alreadyMigrated": "Déjà migrées",
  "migration.sessionSummary.errored": "En erreur",
  "migration.sessionSummary.none": "Aucune",
  "migration.forceReimport.title": "Forcer la réimportation",
  "migration.forceReimport.description":
    "Réimporter {{target}} les écrasera et supprimera tous les nouveaux messages déjà créés dans ces sessions.",
  "migration.forceReimport.target.one": "cette session",
  "migration.forceReimport.target.many": "ces {{count}} sessions",
  "migration.forceReimport.button": "Forcer la réimportation",
  "migration.forceReimport.all": "Tout réimporter",
  "migration.forceReimport.proceed": "Continuer",
  "migration.forceReimport.toast.started": "Réimportation forcée lancée",
  "migration.running.title": "Migration en cours",
  "migration.running.description.line1":
    "Vous êtes sur le point de terminer alors que certaines sessions sont encore en cours de migration.",
  "migration.running.description.line2":
    "Si vous quittez maintenant, certaines sessions risquent de rester incomplètes.",
  "migration.running.stay": "Rester",
  "migration.running.proceed": "Continuer",
  "migration.sessionProgress.preparing": "Préparation de la session",
  "migration.sessionProgress.storing": "Enregistrement de la session",
  "migration.sessionProgress.skipped": "Session ignorée",
  "migration.sessionProgress.header": "Migration de {{current}} sur {{total}}",
  "migration.sessionFormat.unknownDate": "Date inconnue",
  "migration.sessionFormat.unknown": "Inconnu",
  "migration.sessionFormat.unknownError": "Erreur inconnue",
  "error.details.show": "Détails",
  "task.todos.progress": "{{done}}/{{total}} tâches terminées",
  "task.todos.allDone": "{{count}} tâches terminées",
  "task.backgroundAgents.running.one": "1 agent en arrière-plan",
  "task.backgroundAgents.running.many": "{{count}} agents en arrière-plan",
  "task.backgroundAgents.more": "+{{count}} de plus",
  "task.backgroundAgents.open": "Ouvrir l'agent en arrière-plan",
  "task.backgroundAgents.openAll": "Ouvrir tous les agents en arrière-plan",
  "task.backgroundAgents.cancel": "Arrêter",
  "task.backgroundAgents.continueInBackground": "Continuer en arrière-plan",
  "task.backgroundAgents.waiting": "Un agent en arrière-plan attend votre saisie",
  "task.backgroundAgents.needsInput": "Saisie requise",
  "task.backgroundAgents.dismiss": "Ignorer",
  "task.backgroundAgents.clearFinished": "Effacer les agents terminés",
  "task.backgroundAgents.summary": "{{running}} agent(s) en arrière-plan sur {{total}} en cours",
  "task.backgroundAgents.status.running": "En cours",
  "task.backgroundAgents.status.completed": "Terminé",
  "task.backgroundAgents.status.cancelled": "Annulé",
  "task.backgroundAgents.status.error": "Erreur",
  "task.backgroundAgents.untitled": "Agent en arrière-plan",
  "task.backgroundAgents.stopAll": "Tout arrêter ({{count}})",
  "settings.saveBar.unsavedChanges": "Modifications non enregistrées",
  "settings.saveBar.discard": "Ignorer",
  "settings.saveBar.save": "Enregistrer",
  "settings.saveBar.warning.one": "Une session est en cours et sera interrompue",
  "settings.saveBar.warning.many": "Plusieurs sessions sont en cours et seront interrompues",
  "settings.saveBar.saveAnyway": "Enregistrer quand même",
  "settings.saveBar.saving": "Enregistrement…",
  "settings.saveBar.saveFailed": "Impossible d'enregistrer les paramètres",
  "settings.saveBar.cancel": "Annuler",
  "notifications.action.next": "Suivant",
  "notifications.action.close": "Fermer",
  "notifications.action.tryModel": "Essayer {{model}}",
  "notifications.action.tryModelGeneric": "Essayer le modèle",
}
