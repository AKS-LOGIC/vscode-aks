// aks-copilot i18n chunk for fr (6).

export const part05 = {
  "settings.autocomplete.autoTrigger.title": "Activer la complétion automatique en ligne",
  "settings.autocomplete.autoTrigger.description":
    "Afficher automatiquement les suggestions de complétion lors de la saisie",
  "settings.autocomplete.smartKeybinding.title": "Activer le raccourci intelligent de tâche en ligne",
  "settings.autocomplete.smartKeybinding.description":
    "Utiliser un raccourci intelligent pour déclencher les tâches en ligne",
  "settings.autocomplete.chatAutocomplete.title": "Activer l'autocomplétion du chat",
  "settings.autocomplete.chatAutocomplete.description": "Afficher les suggestions d'autocomplétion dans le chat",
  "settings.autocomplete.modelsHint":
    "Pour choisir le modèle utilisé pour l'autocomplétion, consultez les paramètres des Modèles.",
  "settings.notifications.sounds": "Sons",
  "settings.notifications.enable.title": "Activer les notifications sonores",
  "settings.notifications.enable.description":
    "Lire des sons lorsque les sessions se terminent, rencontrent une erreur ou nécessitent votre intervention",
  "settings.notifications.workbench.title": "Activer les notifications VS Code",
  "settings.notifications.workbench.description":
    "Afficher des notifications VS Code lorsque aks_copilot termine une tâche ou nécessite votre intervention",
  "settings.notifications.os.title": "Activer les notifications du système d'exploitation",
  "settings.notifications.os.description":
    "Afficher des alertes de notification natives du système d'exploitation lorsque aks_copilot termine une tâche ou nécessite votre intervention alors que VS Code n'est pas actif.",
  "settings.notifications.testSound": "Tester",
  "settings.notifications.testOS": "Tester",
  "settings.notifications.testOS.testing": "Envoi de la notification de test…",
  "settings.notifications.testOS.success": "Notification de test envoyée.",
  "settings.notifications.testOS.error": "Échec de l'envoi de la notification de test",
  "settings.notifications.sound.default": "Par défaut",
  "settings.notifications.sound.system": "Système",
  "settings.notifications.sound.description":
    "L’option par défaut utilise des sons différents pour la fin des sessions, les demandes d’intervention et les erreurs. Les autres options utilisent un même son pour tous les événements.",
  "settings.experimental.share.title": "Mode de partage",
  "settings.experimental.share.description": "Comportement du partage de session",
  "settings.experimental.share.manual": "Manuel",
  "settings.experimental.share.auto": "Automatique",
  "settings.experimental.share.disabled": "Désactivé",
  "settings.experimental.formatter.title": "Formateur",
  "settings.experimental.formatter.description": "Activer le formateur de code automatique",
  "settings.experimental.lsp.title": "LSP",
  "settings.experimental.lsp.description": "Activer l'intégration du protocole de serveur de langage",
  "settings.experimental.batch.title": "Outil par lot",
  "settings.experimental.batch.description": "Activer le traitement par lot d'appels d'outils",
  "settings.experimental.imageGeneration.title": "Génération d'images",
  "settings.experimental.imageGeneration.description": "Activer la génération d'images par IA",
  "settings.agentBehaviour.sharedAgentBoard.title": "aks_copilot Swarm",
  "settings.agentBehaviour.sharedAgentBoard.description":
    "Partagez un tableau entre une session principale et ses sous-agents chargés de tâches, y compris les sous-agents imbriqués. Utilisez-le pour des tentatives de résolution en parallèle ou des travaux complémentaires, pas pour toutes les tâches.",
  "settings.experimental.imageGenerationModel.title": "Modèle d'image",
  "settings.experimental.imageGenerationModel.description": "Modèle de génération d'images",
  "settings.experimental.imageGenerationModel.placeholder": "Par défaut (Auto Router)",
  "settings.models.speechToTextModel.customDescription":
    "Identifiant de modèle envoyé à votre point de terminaison de transcription personnalisé, par exemple whisper-1.",
  "settings.models.speechToTextModel.customPlaceholder": "whisper-1",
  "settings.models.speechToTextBaseUrl.title": "URL de base de transcription vocale",
  "settings.models.speechToTextBaseUrl.description":
    "Utiliser une API de transcription compatible OpenAI au lieu de aks_copilot Gateway. Les modèles sont lus depuis /models et l'audio est envoyé à /audio/transcriptions. Laissez vide pour utiliser aks_copilot Gateway.",
  "settings.models.speechToTextBaseUrl.placeholder": "https://api.openai.com/v1",
  "settings.models.speechToTextApiKey.title": "Clé d'API de transcription vocale",
  "settings.models.speechToTextApiKey.description":
    "Jeton porteur envoyé à l'URL de base de transcription personnalisée. Stocké dans votre fichier de configuration aks_copilot.",
  "settings.models.speechToTextApiKey.placeholder": "sk-...",
  "settings.models.speechToText.disabledDescription":
    "Activez et connectez-vous au fournisseur aks_copilot pour utiliser Speech to Text, ou définissez ci-dessous une URL de base de transcription personnalisée.",
  "settings.models.speechToText.remoteDescription":
    "La saisie vocale n'est pas disponible dans les fenêtres distantes. Ouvrez aks_copilot dans une fenêtre locale pour utiliser le microphone.",
  "settings.models.speechToTextModel.title": "Modèle de transcription vocale",
  "settings.models.speechToTextModel.description":
    "Choisissez le modèle de transcription aks_copilot Gateway pour la saisie vocale.",
  "settings.experimental.nativeNotebookTools.title": "Outils de notebook natifs",
  "settings.experimental.nativeNotebookTools.description":
    "Activer les outils expérimentaux pour lire, modifier et exécuter les notebooks VS Code",
  "settings.experimental.continueOnDeny.title": "Continuer en cas de refus",
  "settings.experimental.continueOnDeny.description":
    "Continuer la boucle de l'agent lorsqu'une autorisation est refusée",
  "settings.sandboxing.title": "Mise en bac à sable",
  "settings.sandboxing.network.title": "Restreindre l'accès au réseau",
  "settings.sandboxing.network.description":
    "Bloque l’accès sortant direct des commandes lancées par le modèle et des outils HTTP. Les outils MCP locaux et distants ne sont pas disponibles tant que la restriction s’applique. Le trafic du fournisseur et les hooks de plugins approuvés restent en dehors de cette restriction.",
  "settings.sandboxing.allowedHosts.title": "Destinations réseau autorisées",
  "settings.sandboxing.allowedHosts.description":
    "Destinations d’hôte et de port DNS pour le trafic proxy HTTP et HTTPS isolé. GitHub CLI et HTTPS Git nécessitent généralement github.com:443 et api.github.com:443.",
  "settings.sandboxing.writablePaths.title": "Chemins en écriture supplémentaires",
  "settings.sandboxing.writablePaths.description":
    "Chemins système supplémentaires autorisés en écriture par le bac à sable (par ex. /tmp, /var/log). Ils sont fusionnés avec les chemins en écriture par défaut lorsque le bac à sable est actif.",
  "settings.experimental.multiProject.title": "Agent Manager Multi-Projet",
  "settings.experimental.claudeMigration.title": "Migration Claude Code",
  "settings.experimental.claudeMigration.description":
    "Importer une fois les instructions CLAUDE.md globales prises en charge, les compétences simples et les définitions MCP désactivées. Les fichiers Claude d'origine restent inchangés ; redémarrez le backend après activation.",
  "settings.experimental.multiProject.description":
    "Activer la gestion des sessions et worktrees sur plusieurs dépôts dans Agent Manager. Le dépôt de l'espace de travail actuel est toujours le projet par défaut.",
  "settings.experimental.mcpTimeout.title": "Délai MCP (ms)",
  "settings.experimental.mcpTimeout.description": "Délai des requêtes du serveur MCP en millisecondes",
  "settings.experimental.remote.title": "Contrôle Remote",
  "settings.experimental.remote.description":
    "Activez le contrôle Remote des sessions via aks_copilot Cloud. Cela affectera également les CLI sur cette machine.",
  "settings.experimental.remote.current": "État actuel :",
  "settings.experimental.remote.startup": "Activation automatique au démarrage :",
  "settings.experimental.remote.active": "Actif",
  "settings.experimental.remote.inactive": "Inactif",
  "settings.experimental.remote.hint": "Utilisez /remote dans le chat pour basculer",
  "settings.experimental.toolToggles": "Commutateurs d'outils",
  "settings.agentBehaviour.defaultAgent.title": "Agent par défaut",
  "settings.agentBehaviour.defaultAgent.description": "Agent à utiliser lorsqu'aucun n'est spécifié",
  "settings.agentBehaviour.availableAgents": "Agents disponibles",
  "settings.agentBehaviour.modelOverride.title": "Remplacement du modèle",
  "settings.agentBehaviour.modelOverride.description": "Remplacer le modèle par défaut pour cet agent",
  "settings.agentBehaviour.variantOverride.title": "Remplacement de la variante",
  "settings.agentBehaviour.variantOverride.description": "Remplacer la variante du modèle pour cet agent",
  "settings.agentBehaviour.temperature.title": "Température",
  "settings.agentBehaviour.temperature.description":
    "Contrôle le degré d’aléa des réponses de l’IA (0–2). Les valeurs plus faibles (par ex. 0.2) produisent des résultats ciblés et cohérents. Les valeurs plus élevées (par ex. 1.0) produisent des réponses plus variées et créatives. Laissez ce champ vide pour utiliser la valeur par défaut du modèle.",
  "settings.agentBehaviour.topP.title": "Top P",
  "settings.agentBehaviour.topP.description":
    "Seuil d’échantillonnage nucleus (0–1). Limite le choix des jetons au plus petit ensemble dont la probabilité cumulée atteint P. Les valeurs plus faibles rendent le résultat plus ciblé ; les valeurs plus élevées permettent davantage de diversité. Laissez ce champ vide pour utiliser la valeur par défaut du modèle.",
  "settings.agentBehaviour.maxSteps.title": "Étapes max.",
  "settings.agentBehaviour.maxSteps.description":
    "Nombre maximal d’étapes de l’agent. Lorsque la limite est atteinte, l’agent reçoit pour instruction de cesser d’utiliser les outils et de fournir une réponse finale. Augmentez cette valeur pour les tâches complexes à plusieurs étapes ; réduisez-la pour obtenir des réponses plus courtes et plus prévisibles.",
  "settings.agentBehaviour.hidden.title": "Masqué",
  "settings.agentBehaviour.hidden.description": "Masquer cet agent du sélecteur de mode dans la saisie du chat",
  "settings.agentBehaviour.disable.title": "Désactivé",
  "settings.agentBehaviour.disable.description": "Désactiver complètement cet agent — il n'apparaîtra nulle part",
  "settings.agentBehaviour.badge.hidden": "masqué",
  "settings.agentBehaviour.badge.disabled": "désactivé",
  "settings.agentBehaviour.badge.deprecated": "Déprécié",
  "settings.agentBehaviour.discoveredSkills": "Compétences découvertes",
  "settings.agentBehaviour.noSkillsFound":
    "Aucune compétence découverte. Ajoutez des chemins de dossiers ou des URLs ci-dessous pour rendre les compétences disponibles.",
  "settings.agentBehaviour.noAgentsFound": "Aucun agent trouvé.",
  "settings.agentBehaviour.createMode": "Créer un nouveau mode",
  "settings.agentBehaviour.createMode.name": "Nom",
  "settings.agentBehaviour.createMode.name.placeholder": "ex : reviewer",
  "settings.agentBehaviour.createMode.name.description":
    "Identifiant unique du mode. Utilisez uniquement des minuscules, des chiffres et des tirets.",
  "settings.agentBehaviour.createMode.description": "Description",
  "settings.agentBehaviour.createMode.description.placeholder":
    "ex : Examine le code pour la qualité et les meilleures pratiques",
  "settings.agentBehaviour.createMode.description.help": "Brève description de ce que fait ce mode.",
  "settings.agentBehaviour.createMode.prompt": "Prompt système",
  "settings.agentBehaviour.createMode.prompt.placeholder":
    "ex : Vous êtes un relecteur de code. Concentrez-vous sur la qualité, les bonnes pratiques et les bugs potentiels.",
  "settings.agentBehaviour.createMode.prompt.help": "Instructions pour l'agent IA lors de l'utilisation de ce mode.",
  "settings.agentBehaviour.createMode.button": "Créer",
  "settings.agentBehaviour.createMode.cancel": "Annuler",
  "settings.agentBehaviour.createMode.nameRequired": "Le nom est requis",
  "settings.agentBehaviour.createMode.nameInvalid":
    "Le nom ne doit contenir que des minuscules, des chiffres et des tirets",
  "settings.agentBehaviour.createMode.nameTaken": "Un mode avec ce nom existe déjà",
  "settings.agentBehaviour.importMode": "Importer",
  "settings.agentBehaviour.importMode.invalidName":
    "Nom de mode invalide dans le fichier. Le nom doit commencer par une lettre minuscule et ne contenir que des lettres minuscules, des chiffres et des tirets.",
  "settings.agentBehaviour.importMode.nameTaken": "Un mode avec ce nom existe déjà.",
  "settings.agentBehaviour.importMode.invalidJson":
    "Fichier JSON invalide. Veuillez sélectionner un fichier de définition d'agent valide.",
  "settings.agentBehaviour.importMode.tooLarge":
    "Le fichier est trop volumineux. Les définitions d'agent doivent faire moins de 1 Mo.",
  "settings.agentBehaviour.exportMode": "Exporter la définition de l'agent",
  "settings.agentBehaviour.editMode": "Modifier le mode",
  "settings.agentBehaviour.editMode.description": "Description",
  "settings.agentBehaviour.editMode.prompt": "Prompt système",
  "settings.agentBehaviour.editMode.save": "Terminé",
  "settings.agentBehaviour.editMode.back": "Retour à la liste",
  "settings.agentBehaviour.editMode.native":
    "Il s'agit d'un mode intégré. Sa définition de base ne peut pas être modifiée, mais vous pouvez configurer des surcharges ci-dessous.",
  "settings.agentBehaviour.editMode.promptOverride": "Remplacement de prompt personnalisé pour ce mode intégré",
  "settings.agentBehaviour.badge.subagent": "sous-agent",
  "settings.agentBehaviour.permissions.title": "Permissions calculées",
  "settings.agentBehaviour.permissions.count": "{{count}} règles",
  "settings.agentBehaviour.permissions.effective": "Effectif (wildcard) :",
  "settings.agentBehaviour.permissions.col.tool": "Outil",
  "settings.agentBehaviour.permissions.col.pattern": "Motif",
  "settings.agentBehaviour.permissions.col.action": "Action",
  "settings.agentBehaviour.permissions.copy": "Copier les permissions en JSON",
  "settings.agentBehaviour.permissions.hint":
    "Les règles sont évaluées dans l'ordre — la dernière règle correspondante l'emporte. Il s'agit de l'ensemble de règles résolu depuis le backend CLI.",
  "settings.agentBehaviour.removeAgent.title": "Supprimer l'agent",
  "settings.agentBehaviour.removeAgent.confirm":
    "Supprimer l'agent \"{{name}}\" ? Cela désactivera l'agent en mettant à jour votre configuration.",
  "settings.agentBehaviour.removeAgent.button": "Supprimer",
  "settings.agentBehaviour.removeMcp.title": "Supprimer le serveur MCP",
  "settings.agentBehaviour.removeMcp.confirm":
    'Supprimer le serveur MCP "{{name}}" ? Cela le supprimera de votre configuration.',
  "settings.agentBehaviour.removeMcp.button": "Supprimer",
  "settings.agentBehaviour.editMcp": "Modifier le serveur MCP",
  "settings.agentBehaviour.editMcp.transportLocal": "Serveur local (transport stdio)",
  "settings.agentBehaviour.editMcp.transportRemote": "Serveur distant (transport SSE/HTTP)",
  "settings.agentBehaviour.editMcp.env": "Variables d'environnement",
  "settings.agentBehaviour.editMcp.env.help": "Variables transmises au processus du serveur MCP.",
  "settings.agentBehaviour.addMcp.command": "Commande",
  "settings.agentBehaviour.addMcp.command.placeholder": "e.g. npx",
  "settings.agentBehaviour.addMcp.args": "Arguments",
  "settings.agentBehaviour.addMcp.args.help":
    "Un argument par ligne. Les chemins avec des espaces sont conservés tels quels.",
  "settings.agentBehaviour.addMcp.args.placeholder": "e.g.\n-y\n@modelcontextprotocol/server-filesystem\n/tmp",
  "settings.agentBehaviour.addMcp.url": "URL du serveur",
  "settings.agentBehaviour.addMcp.url.placeholder": "e.g. http://localhost:3000/sse",
  "settings.agentBehaviour.skillPaths": "Chemins des dossiers de compétences",
  "settings.agentBehaviour.skillUrls": "URLs de compétences",
  "settings.agentBehaviour.removeSkill.title": "Supprimer la compétence",
  "settings.agentBehaviour.removeSkill.confirm":
    'Supprimer la compétence "{{name}}" ? Cela supprimera les fichiers de la compétence du disque.',
  "settings.agentBehaviour.removeSkill.button": "Supprimer",
  "settings.agentBehaviour.rules.description":
    "Les règles sont des fichiers d'instructions qui guident le comportement de l'agent. Elles sont incluses dans le prompt système pour chaque conversation. Ajoutez des chemins de fichiers ci-dessous pour inclure des règles supplémentaires.",
  "settings.agentBehaviour.instructionFiles": "Fichiers d'instructions supplémentaires",
  "settings.agentBehaviour.instructionFiles.description": "Chemins vers des fichiers d'instructions supplémentaires",
  "settings.agentBehaviour.pushFixes.title": "Pousser les correctifs de la pull request",
  "settings.agentBehaviour.pushFixes.description":
    "Lorsque vous envoyez à l'agent des échecs de CI ou des commentaires de revue d'une pull request, ou que vous mettez à jour un worktree depuis sa base, lui demander de commiter et de pousser pour que la pull request soit mise à jour. Les demandes d'autorisation restent actives. Désactivez pour commiter manuellement.",
  "settings.agentBehaviour.claudeCompat.heading": "Compatibilité Claude Code",
  "settings.agentBehaviour.claudeCompat.title": "Charger les fichiers Claude Code",
  "settings.agentBehaviour.claudeCompat.description":
    "Charge les instructions et les compétences de CLAUDE.md depuis votre répertoire de configuration Claude Code dans les sessions. Activez cette option si vous souhaitez que aks_copilot utilise vos instructions et compétences Claude Code. Nécessite un redémarrage.",
  "settings.agentBehaviour.mcpDetail.command": "Commande",
  "settings.agentBehaviour.mcpDetail.args": "Arguments",
  "settings.agentBehaviour.mcpDetail.env": "Environnement",
  "settings.agentBehaviour.mcpBrowseMarketplace": "Parcourir le Marketplace",
  "settings.agentBehaviour.mcpEmpty":
    "Aucun serveur MCP configuré. Ajoutez des serveurs MCP dans kilo.jsonc ou demandez à l'agent de les ajouter.",
  "settings.agentBehaviour.workflows.description":
    "Les workflows sont des commandes slash personnalisées définies dans votre configuration. Tapez /command-name dans le chat pour les invoquer. Les commandes sont configurées dans opencode.json dans la section 'command'.",
  "settings.agentBehaviour.workflows.empty":
    "Aucune commande personnalisée configurée. Ajoutez des commandes à opencode.json pour les voir ici.",
  "settings.agentBehaviour.workflows.detail.description": "Description",
  "settings.agentBehaviour.workflows.detail.template": "Modèle",
  "settings.agentBehaviour.workflows.model": "modèle",
  "settings.agentBehaviour.workflows.variant": "variante",
  "settings.agentBehaviour.workflows.modelDescription": "Remplacement global du modèle",
  "settings.experimental.codeMode.title": "Appels d'outils programmatiques",
  "settings.experimental.codeMode.description":
    "Achemine les appels d'outils MCP via un environnement d'exécution JavaScript confiné avec découverte d'outils à la demande, au lieu d'exposer directement chaque outil MCP. Économise du contexte lorsque de nombreux outils MCP sont connectés.",
  "settings.sandboxing.enabled.title": "Sandbox",
  "settings.sandboxing.enabled.description":
    "Exécuter les commandes shell de l'agent dans un sandbox au niveau du système d'exploitation qui restreint les écritures aux répertoires d'état du projet et de aks_copilot",
  "settings.autoApprove.description":
    "Définissez comment les outils sont autorisés à s'exécuter. La plupart des outils sont définis sur Autoriser par défaut. doom_loop et external_directory sont définis sur Demander par défaut.",
  "settings.autoApprove.maxCost.title": "Alerte de coût de session",
  "settings.autoApprove.maxCost.description":
    "Alerter avant de continuer une session lorsque sa dépense dépasse ce montant en USD. Utilisez des dollars entiers ; laissez vide pour désactiver.",
  "settings.autoApprove.level.allow": "Autoriser",
  "settings.autoApprove.level.ask": "Demander",
  "settings.autoApprove.level.deny": "Refuser",
  "settings.autoApprove.wildcardLabel.commands": "Toutes les commandes (*)",
  "settings.autoApprove.wildcardLabel.paths": "Tous les chemins (*)",
  "settings.autoApprove.exceptions": "Exceptions",
  "settings.autoApprove.addCommand": "Ajouter une commande",
  "settings.autoApprove.addPath": "Ajouter un chemin",
  "settings.autoApprove.placeholder.command": "ex. git *",
  "settings.autoApprove.placeholder.path": "ex. *.env",
  "settings.autoApprove.tool.read":
    "Lire des fichiers. Permet à l'agent de lire les fichiers correspondant au chemin spécifié.",
  "settings.autoApprove.tool.edit":
    "Modifier des fichiers. Permet à l'agent de créer ou d'éditer des fichiers, y compris les patchs et les mises à jour de plusieurs fichiers.",
}
