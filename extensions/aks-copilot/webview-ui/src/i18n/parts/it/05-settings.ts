// aks-copilot i18n chunk for it (6).

export const part05 = {
  "settings.experimental.codeMode.title": "Chiamate programmatiche agli strumenti",
  "settings.experimental.codeMode.description":
    "Instrada le chiamate agli strumenti MCP attraverso un runtime JavaScript confinato con rilevamento degli strumenti su richiesta, invece di esporre direttamente ogni strumento MCP. Risparmia contesto quando sono connessi molti strumenti MCP.",
  "settings.sandboxing.enabled.title": "Sandbox",
  "settings.sandboxing.enabled.description":
    "Esegui i comandi shell dell'agente all'interno di un sandbox a livello di sistema operativo che limita le scritture alle directory di stato del progetto e di aks_copilot",
  "settings.agentBehaviour.skillPaths": "Percorsi cartelle skill",
  "settings.agentBehaviour.skillUrls": "URL skill",
  "settings.agentBehaviour.removeSkill.title": "Rimuovi skill",
  "settings.agentBehaviour.removeSkill.confirm":
    'Rimuovere la skill "{{name}}"? Questo eliminerà i file della skill dal disco.',
  "settings.agentBehaviour.removeSkill.button": "Rimuovi",
  "settings.agentBehaviour.rules.description":
    "Le regole sono file di istruzioni che guidano il comportamento dell'agente. Sono incluse nel prompt di sistema per ogni conversazione. Aggiungi i percorsi dei file qui sotto per includere regole aggiuntive.",
  "settings.agentBehaviour.instructionFiles": "File istruzioni aggiuntivi",
  "settings.agentBehaviour.instructionFiles.description":
    "Percorsi ai file istruzioni aggiuntivi inclusi nel prompt di sistema",
  "settings.agentBehaviour.pushFixes.title": "Esegui il push delle correzioni della pull request",
  "settings.agentBehaviour.pushFixes.description":
    "Quando invii all'agente errori CI o commenti di revisione di una pull request, o aggiorni un worktree dalla sua base, chiedigli di eseguire commit e push così che la pull request si aggiorni. Le richieste di autorizzazione restano attive. Disattiva per eseguire i commit manualmente.",
  "settings.agentBehaviour.claudeCompat.heading": "Compatibilità Claude Code",
  "settings.agentBehaviour.claudeCompat.title": "Carica file Claude Code",
  "settings.agentBehaviour.claudeCompat.description":
    "Carica istruzioni CLAUDE.md e skill dalla directory di configurazione Claude Code nelle sessioni. Abilitalo se vuoi che aks_copilot usi istruzioni e skill di Claude Code. Richiede riavvio.",
  "settings.agentBehaviour.removeMcp.title": "Rimuovi server MCP",
  "settings.agentBehaviour.removeMcp.confirm":
    'Rimuovere il server MCP "{{name}}"? Questo lo rimuoverà dalla configurazione.',
  "settings.agentBehaviour.removeMcp.button": "Rimuovi",
  "settings.agentBehaviour.mcpDetail.command": "Comando",
  "settings.agentBehaviour.mcpDetail.args": "Argomenti",
  "settings.agentBehaviour.mcpDetail.env": "Ambiente",
  "settings.agentBehaviour.editMcp": "Modifica server MCP",
  "settings.agentBehaviour.editMcp.transportLocal": "Server locale (trasporto stdio)",
  "settings.agentBehaviour.editMcp.transportRemote": "Server remoto (trasporto SSE/HTTP)",
  "settings.agentBehaviour.editMcp.env": "Variabili d'ambiente",
  "settings.agentBehaviour.editMcp.env.help": "Variabili passate al processo del server MCP.",
  "settings.agentBehaviour.addMcp.command": "Comando",
  "settings.agentBehaviour.addMcp.command.placeholder": "es. npx",
  "settings.agentBehaviour.addMcp.args": "Argomenti",
  "settings.agentBehaviour.addMcp.args.help":
    "Un argomento per riga. I percorsi con spazi vengono mantenuti così come sono.",
  "settings.agentBehaviour.addMcp.args.placeholder": "es.\n-y\n@modelcontextprotocol/server-filesystem\n/tmp",
  "settings.agentBehaviour.addMcp.url": "URL server",
  "settings.agentBehaviour.addMcp.url.placeholder": "es. http://localhost:3000/sse",
  "settings.agentBehaviour.mcpBrowseMarketplace": "Sfoglia Marketplace",
  "settings.agentBehaviour.mcpEmpty":
    "Nessun server MCP configurato. Aggiungi server MCP in kilo.jsonc, o chiedi all'agente di aggiungerli per te.",
  "settings.agentBehaviour.workflows.description":
    "I workflow sono comandi slash personalizzati definiti nella configurazione. Scrivi /nome-comando nella chat per invocarli. I comandi sono configurati in opencode.json nella sezione 'command'.",
  "settings.agentBehaviour.workflows.empty":
    "Nessun comando personalizzato configurato. Aggiungi comandi a opencode.json per vederli qui.",
  "settings.agentBehaviour.workflows.detail.description": "Descrizione",
  "settings.agentBehaviour.workflows.detail.template": "Template",
  "settings.agentBehaviour.workflows.model": "modello",
  "settings.agentBehaviour.workflows.variant": "variante",
  "settings.agentBehaviour.workflows.modelDescription": "Override globale del modello",
  "settings.agentBehaviour.createMode": "Crea nuova modalità",
  "settings.agentBehaviour.createMode.name": "Nome",
  "settings.agentBehaviour.createMode.name.placeholder": "es. reviewer",
  "settings.agentBehaviour.createMode.name.description":
    "Identificatore univoco per la modalità. Usa solo lettere minuscole, numeri e trattini.",
  "settings.agentBehaviour.createMode.description": "Descrizione",
  "settings.agentBehaviour.createMode.description.placeholder": "es. Revisiona il codice per qualità e best practice",
  "settings.agentBehaviour.createMode.description.help": "Breve descrizione di cosa fa questa modalità.",
  "settings.agentBehaviour.createMode.prompt": "Prompt di sistema",
  "settings.agentBehaviour.createMode.prompt.placeholder":
    "es. Sei un code reviewer. Concentrati su qualità del codice, best practice e potenziali bug.",
  "settings.agentBehaviour.createMode.prompt.help": "Istruzioni per l'agente AI quando usa questa modalità.",
  "settings.agentBehaviour.createMode.button": "Crea",
  "settings.agentBehaviour.createMode.cancel": "Annulla",
  "settings.agentBehaviour.createMode.nameRequired": "Nome obbligatorio",
  "settings.agentBehaviour.createMode.nameInvalid":
    "Il nome deve iniziare con una lettera minuscola e contenere solo lettere minuscole, numeri e trattini",
  "settings.agentBehaviour.createMode.nameTaken": "Esiste già una modalità con questo nome",
  "settings.agentBehaviour.importMode": "Importa",
  "settings.agentBehaviour.importMode.invalidName":
    "Nome modalità non valido nel file. Il nome deve iniziare con una lettera minuscola e contenere solo lettere minuscole, numeri e trattini.",
  "settings.agentBehaviour.importMode.nameTaken": "Esiste già una modalità con questo nome.",
  "settings.agentBehaviour.importMode.invalidJson":
    "File JSON non valido. Seleziona un file definizione agente valido.",
  "settings.agentBehaviour.importMode.tooLarge": "File troppo grande. Le definizioni agente devono essere sotto 1 MB.",
  "settings.agentBehaviour.exportMode": "Esporta definizione agente",
  "settings.agentBehaviour.editMode": "Modifica modalità",
  "settings.agentBehaviour.editMode.description": "Descrizione",
  "settings.agentBehaviour.editMode.prompt": "Prompt di sistema",
  "settings.agentBehaviour.editMode.save": "Fine",
  "settings.agentBehaviour.editMode.back": "Torna alla lista",
  "settings.agentBehaviour.editMode.native":
    "Questa è una modalità integrata. La sua definizione base non può essere modificata, ma puoi configurare override qui sotto.",
  "settings.agentBehaviour.editMode.promptOverride": "Override prompt personalizzato per questa modalità integrata",
  "settings.agentBehaviour.badge.subagent": "sub-agent",
  "settings.agentBehaviour.permissions.title": "Autorizzazioni calcolate",
  "settings.agentBehaviour.permissions.count": "{{count}} regole",
  "settings.agentBehaviour.permissions.effective": "Effettive (wildcard):",
  "settings.agentBehaviour.permissions.col.tool": "Tool",
  "settings.agentBehaviour.permissions.col.pattern": "Pattern",
  "settings.agentBehaviour.permissions.col.action": "Azione",
  "settings.agentBehaviour.permissions.copy": "Copia autorizzazioni come JSON",
  "settings.agentBehaviour.permissions.hint":
    "Le regole vengono valutate in ordine: l'ultima regola corrispondente vince. Questo è il set di regole risolto dal backend CLI.",
  "settings.autoApprove.description":
    "Definisci come i tool possono essere eseguiti. La maggior parte dei tool usa Consenti di default. doom_loop e external_directory usano Chiedi di default.",
  "settings.autoApprove.maxCost.title": "Avviso costo sessione",
  "settings.autoApprove.maxCost.description":
    "Avvisa prima di continuare una sessione quando la spesa supera questo importo in USD. Usa dollari interi; lascia vuoto per disattivare.",
  "settings.autoApprove.level.allow": "Consenti",
  "settings.autoApprove.level.ask": "Chiedi",
  "settings.autoApprove.level.deny": "Nega",
  "settings.autoApprove.wildcardLabel.commands": "Tutti i comandi (*)",
  "settings.autoApprove.wildcardLabel.paths": "Tutti i percorsi (*)",
  "settings.autoApprove.exceptions": "Eccezioni",
  "settings.autoApprove.addCommand": "Aggiungi comando",
  "settings.autoApprove.addPath": "Aggiungi percorso",
  "settings.autoApprove.placeholder.command": "es. git *",
  "settings.autoApprove.placeholder.path": "es. *.env",
  "settings.autoApprove.tool.external_directory":
    "Accedi a file fuori dal workspace. Si attiva quando si accede a file fuori dalla directory del progetto corrente.",
  "settings.autoApprove.tool.bash":
    "Esegui comandi terminale. Consente l'esecuzione di comandi shell (es. git status).",
  "settings.autoApprove.tool.read":
    "Leggi file. Consente all'agente di leggere file che corrispondono al percorso specificato.",
  "settings.autoApprove.tool.edit":
    "Modifica file. Consente all'agente di creare o modificare file, incluse patch e aggiornamenti multi-file.",
  "settings.autoApprove.tool.glob":
    "Abbina file per pattern. Consente matching file tramite pattern glob (es. src/**/*.ts).",
  "settings.autoApprove.tool.grep": "Cerca contenuti file. Consente ricerca regex nei file.",
  "settings.autoApprove.tool.list": "Elenca contenuto directory. Consente di vedere file e cartelle in una directory.",
  "settings.autoApprove.tool.task": "Avvia sub-agent. Consente di avviare sub-agent specializzati per task specifici.",
  "settings.autoApprove.tool.skill": "Carica skill. Consente di caricare skill predefinite per nome.",
  "settings.autoApprove.tool.lsp": "Interroga language server. Consente query language server per code intelligence.",
  "settings.autoApprove.tool.todoreadwrite":
    "Gestisci lista task. Consente lettura e aggiornamento della lista task interna.",
  "settings.autoApprove.tool.webfetch": "Recupera URL. Consente di recuperare contenuti da un URL specifico.",
  "settings.autoApprove.tool.websearch": "Search the web through your browser. Allows performing browser-backed web searches.",
  "settings.autoApprove.tool.doom_loop":
    "Previeni azioni identiche ripetute. Si attiva quando la stessa chiamata tool si ripete con input identico.",
  "settings.checkpoints.enable.title": "Abilita snapshot",
  "settings.checkpoints.enable.description":
    "Crea checkpoint prima delle modifiche ai file così puoi ripristinare stati precedenti",
  "settings.autoCleanup.enable.title": "Abilita pulizia automatica delle sessioni",
  "settings.autoCleanup.enable.description":
    "Elimina automaticamente la vecchia cronologia delle sessioni dopo un numero fisso di giorni, in tutti i progetti e in tutti i client aks_copilot di questo computer, non solo in questa finestra. Le sessioni in esecuzione e quelle con un fork recente non vengono mai eliminate. L'eliminazione è permanente.",
  "settings.autoCleanup.defaultRetention.title": "Conserva sessioni per (giorni)",
  "settings.autoCleanup.defaultRetention.description":
    "Per quanto tempo viene conservata la cronologia delle sessioni prima che la pulizia automatica la elimini.",
  "settings.autoCleanup.lastRun.title": "Ultima pulizia",
  "settings.autoCleanup.lastRun.never": "Mai eseguita",
  "settings.autoCleanup.result":
    "{{date}}: eliminate {{deleted}} di {{scanned}} sessioni ({{active}} attive ignorate, {{failed}} non riuscite) in {{seconds}}s",
  "settings.autoCleanup.starting": "Avvio della pulizia delle sessioni...",
  "settings.autoCleanup.error.status":
    "Lo stato della pulizia delle sessioni è temporaneamente non disponibile. Nuovo tentativo...",
  "settings.autoCleanup.error.timeout":
    "In attesa dello stato della pulizia. Il backend sta impiegando più tempo del previsto.",
  "settings.autoCleanup.error.run":
    "Impossibile confermare il completamento della pulizia delle sessioni. Controlla il risultato dell'ultima pulizia prima di riprovare.",
  "settings.autoCleanup.progress.scanning": "Analisi delle sessioni: {{processed}}/{{total}} elaborate",
  "settings.autoCleanup.progress.deleting":
    "Eliminazione delle sessioni: {{processed}}/{{total}} elaborate ({{deleted}} eliminate, {{failed}} non riuscite)",
  "settings.autoCleanup.runNow": "Esegui pulizia ora",
  "settings.autoCleanup.runNow.confirm":
    "Eliminare definitivamente le sessioni scadute in tutti i progetti e in tutti i client aks_copilot di questo computer?",
  "settings.context.autoCompaction.title": "Compattazione automatica",
  "settings.context.autoCompaction.description": "Compatta automaticamente il contesto quando è pieno",
  "settings.context.compaction.title": "Compattazione",
  "settings.context.compactionModel.title": "Modello di compattazione",
  "settings.context.compactionModel.description":
    "Modello usato per la compattazione automatica e manuale. Lascia non impostato per usare il modello di chat. Costo, velocità e qualità del riepilogo dipendono dal modello.",
  "settings.context.compactionModel.useChatModel": "Usa il modello di chat",
  "settings.context.compactionModel.hint":
    "Per scegliere quale modello usare per la compattazione, vedi le impostazioni Modelli.",
  "settings.context.prune.title": "Riduci output vecchi",
  "settings.context.prune.description": "Rimuovi output tool vecchi durante la compattazione",
  "settings.context.watcherPatterns": "Pattern ignore file watcher",
  "settings.context.watcherPatterns.description": "Pattern glob per file che il watcher deve ignorare",
  "settings.context.memory.title": "Memoria",
  "settings.context.memory.project.title": "Memoria del progetto",
  "settings.context.memory.autoSave.title": "Salvataggio automatico memoria progetto",
  "settings.context.memory.autoSave.description":
    "Salva automaticamente fatti durevoli del progetto dai turni completati quando la memoria è attiva.",
  "settings.context.memory.storage.title": "Storage",
  "settings.context.memory.status.notLoaded": "Non caricata",
  "settings.context.memory.status.disabled": "Disattivata",
  "settings.context.memory.status.enabledTokens": "Enabled - ~{{tokens}} stored tokens",
  "settings.context.memory.storage.path": "{{path}}",
  "settings.context.memory.storage.enable": "Enable memory to create project memory files.",
  "settings.context.memory.inspect": "Ispeziona",
  "chat.memory.project.disabled": "Memoria del progetto disattivata",
  "chat.memory.project.empty": "This project doesn't have any memory yet. It will start showing after you use aks_copilot.",
  "chat.memory.command.failed": "Comando memoria non riuscito",
  "chat.memory.updated": "Memory updated",
  "chat.memory.rebuild": "Memory index rebuilt",
} as const
