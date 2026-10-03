// aks-copilot i18n chunk for it (5).

export const part04 = {
  "settings.autocomplete.model.title": "Modello autocompletamento",
  "settings.autocomplete.model.description": "Seleziona il modello usato per i completamenti inline del codice",
  "settings.autocomplete.autoTrigger.title": "Abilita completamenti inline automatici",
  "settings.autocomplete.autoTrigger.description":
    "Mostra automaticamente suggerimenti di completamento inline mentre scrivi",
  "settings.autocomplete.smartKeybinding.title": "Abilita scorciatoia smart per task inline",
  "settings.autocomplete.smartKeybinding.description": "Usa una scorciatoia smart per attivare task inline",
  "settings.autocomplete.chatAutocomplete.title": "Abilita autocompletamento textarea chat",
  "settings.autocomplete.chatAutocomplete.description":
    "Mostra suggerimenti di autocompletamento nella textarea della chat",
  "settings.notifications.sounds": "Suoni",
  "settings.notifications.enable.title": "Abilita le notifiche sonore",
  "settings.notifications.enable.description":
    "Riproduci suoni quando le sessioni si concludono, si verifica un errore o è richiesto il tuo intervento",
  "settings.notifications.workbench.title": "Abilita le notifiche di VS Code",
  "settings.notifications.workbench.description":
    "Mostra notifiche di VS Code quando aks_copilot completa un'attività o richiede il tuo intervento",
  "settings.notifications.os.title": "Abilita le notifiche del sistema operativo",
  "settings.notifications.os.description":
    "Mostra avvisi di notifica nativi del sistema operativo quando aks_copilot completa un'attività o richiede il tuo intervento mentre VS Code non è attivo.",
  "settings.notifications.testSound": "Prova",
  "settings.notifications.testOS": "Prova",
  "settings.notifications.testOS.testing": "Invio della notifica di prova…",
  "settings.notifications.testOS.success": "Notifica di prova inviata.",
  "settings.notifications.testOS.error": "Invio della notifica di prova non riuscito",
  "settings.notifications.sound.default": "Predefinito",
  "settings.notifications.sound.system": "Sistema",
  "settings.notifications.sound.description":
    "L'opzione predefinita usa suoni diversi per completamento, intervento ed errori. Le altre opzioni usano un unico suono per tutti gli eventi.",
  "settings.experimental.share.title": "Modalità condivisione",
  "settings.experimental.share.description": "Come si comporta la condivisione sessione",
  "settings.experimental.share.manual": "Manuale",
  "settings.experimental.share.auto": "Automatica",
  "settings.experimental.share.disabled": "Disabilitata",
  "settings.experimental.formatter.title": "Formatter",
  "settings.experimental.formatter.description": "Abilita il formatter automatico del codice",
  "settings.experimental.lsp.title": "LSP",
  "settings.experimental.lsp.description": "Abilita integrazione language server protocol",
  "settings.experimental.batch.title": "Tool batch",
  "settings.experimental.batch.description": "Abilita batching di più chiamate tool",
  "settings.experimental.semanticIndexing.title": "Indicizzazione semantica",
  "settings.experimental.semanticIndexing.description":
    "Abilita l'indicizzazione semantica del codebase e il tool semantic_search. Richiede configurazione indicizzazione.",
  "settings.experimental.imageGeneration.title": "Generazione di immagini",
  "settings.experimental.imageGeneration.description": "Abilita la generazione di immagini con AI",
  "settings.agentBehaviour.sharedAgentBoard.title": "aks_copilot Swarm",
  "settings.agentBehaviour.sharedAgentBoard.description":
    "Condividi una board tra una sessione principale e i suoi sotto-agenti incaricati dei task, inclusi quelli annidati. Usala per tentativi di soluzione in parallelo o attività complementari, non per ogni task.",
  "settings.experimental.imageGenerationModel.title": "Modello di immagine",
  "settings.experimental.imageGenerationModel.description": "Modello di generazione di immagini",
  "settings.experimental.imageGenerationModel.placeholder": "Predefinito (Auto Router)",
  "settings.experimental.nativeNotebookTools.title": "Strumenti nativi per notebook",
  "settings.experimental.nativeNotebookTools.description":
    "Abilita strumenti sperimentali per leggere, modificare ed eseguire i notebook di VS Code",
  "settings.experimental.continueOnDeny.title": "Continua dopo rifiuto",
  "settings.experimental.continueOnDeny.description": "Continua il loop agente quando un'autorizzazione viene negata",
  "settings.sandboxing.title": "Sandbox",
  "settings.sandboxing.network.title": "Limita l'accesso alla rete",
  "settings.sandboxing.network.description":
    "Blocca l'accesso in uscita diretto dai comandi avviati dal modello e dagli strumenti HTTP. Gli strumenti MCP locali e remoti non sono disponibili mentre la restrizione è attiva. Il traffico del provider e gli hook dei plugin attendibili restano al di fuori di questa restrizione.",
  "settings.sandboxing.allowedHosts.title": "Destinazioni di rete consentite",
  "settings.sandboxing.allowedHosts.description":
    "Destinazioni DNS di host e porta per il traffico proxy HTTP e HTTPS in sandbox. GitHub CLI e HTTPS Git richiedono comunemente github.com:443 e api.github.com:443.",
  "settings.sandboxing.writablePaths.title": "Percorsi di scrittura aggiuntivi",
  "settings.sandboxing.writablePaths.description":
    "Percorsi aggiuntivi del file system in cui la sandbox consente la scrittura (es. /tmp, /var/log). Vengono uniti con i percorsi di scrittura predefiniti quando la sandbox è attiva.",
  "settings.experimental.multiProject.title": "Agent Manager Multi-Progetto",
  "settings.experimental.claudeMigration.title": "Migrazione Claude Code",
  "settings.experimental.claudeMigration.description":
    "Importa una volta le istruzioni globali CLAUDE.md supportate, le competenze semplici e le definizioni MCP disabilitate. I file Claude originali restano invariati; riavvia il backend dopo l'attivazione.",
  "settings.experimental.multiProject.description":
    "Abilita la gestione di sessioni e worktree su più repository in Agent Manager. Il repository dell'area di lavoro corrente è sempre il progetto predefinito.",
  "settings.experimental.mcpTimeout.title": "Timeout MCP (ms)",
  "settings.experimental.mcpTimeout.description": "Timeout per richieste server MCP in millisecondi",
  "settings.experimental.remote.title": "Controllo remoto",
  "settings.experimental.remote.description":
    "Abilita controllo remoto delle sessioni tramite aks_copilot Cloud. Influenzerà anche le CLI su questa macchina.",
  "settings.experimental.remote.current": "Stato corrente:",
  "settings.experimental.remote.startup": "Abilita automaticamente all'avvio:",
  "settings.experimental.remote.active": "Attivo",
  "settings.experimental.remote.inactive": "Inattivo",
  "settings.experimental.remote.hint": "Usa /remote in chat per attivare/disattivare",
  "settings.experimental.toolToggles": "Controlli tool",
  "settings.agentBehaviour.defaultAgent.title": "Agente predefinito",
  "settings.agentBehaviour.defaultAgent.description": "Agente da usare quando non ne viene specificato uno",
  "settings.agentBehaviour.availableAgents": "Agenti disponibili",
  "settings.agentBehaviour.modelOverride.title": "Modello personalizzato",
  "settings.agentBehaviour.modelOverride.description": "Sostituisci il modello predefinito per questo agente",
  "settings.agentBehaviour.temperature.title": "Temperatura",
  "settings.agentBehaviour.temperature.description":
    "Controlla il grado di casualità delle risposte dell’IA (0–2). Valori più bassi (ad es. 0.2) producono risultati mirati e coerenti. Valori più alti (ad es. 1.0) producono risposte più varie e creative. Lascia vuoto per usare il valore predefinito del modello.",
  "settings.agentBehaviour.topP.title": "Top P",
  "settings.agentBehaviour.topP.description":
    "Soglia di campionamento nucleus (0–1). Limita la scelta dei token all’insieme più piccolo la cui probabilità cumulativa raggiunge P. Valori più bassi rendono il risultato più mirato; valori più alti consentono una maggiore varietà. Lascia vuoto per usare il valore predefinito del modello.",
  "settings.agentBehaviour.maxSteps.title": "Passaggi massimi",
  "settings.agentBehaviour.maxSteps.description":
    "Numero massimo di passaggi dell’agente. Al raggiungimento del limite, l’agente riceve l’istruzione di smettere di usare gli strumenti e fornire una risposta finale. Aumentalo per attività complesse in più passaggi; riducilo per mantenere le risposte più brevi e prevedibili.",
  "settings.agentBehaviour.hidden.title": "Nascosto",
  "settings.agentBehaviour.hidden.description": "Nascondi questo agente dal selettore modalità nell'input chat",
  "settings.agentBehaviour.disable.title": "Disabilitato",
  "settings.agentBehaviour.disable.description":
    "Disabilita completamente questo agente: non apparirà da nessuna parte",
  "settings.agentBehaviour.badge.hidden": "nascosto",
  "settings.agentBehaviour.badge.disabled": "disabilitato",
  "settings.agentBehaviour.badge.deprecated": "deprecato",
  "settings.agentBehaviour.discoveredSkills": "Skill rilevate",
  "settings.agentBehaviour.noSkillsFound":
    "Nessuna skill rilevata. Aggiungi percorsi cartella o URL di skill qui sotto per renderle disponibili.",
  "prompt.action.sandbox.enable": "Abilita sandbox",
  "prompt.action.sandbox.disable": "Disabilita sandbox",
  "prompt.action.sandbox.enabled":
    "Sandbox abilitata. I comandi shell dell'agente sono limitati alle directory del progetto e di aks_copilot.",
  "prompt.action.sandbox.disabled":
    "Sandbox disabilitata. Fai clic per limitare le scritture dei comandi shell dell'agente alle directory del progetto e di aks_copilot.",
  "prompt.action.sandbox.status.enabled": "Sandbox abilitata",
  "prompt.action.sandbox.status.disabled": "Sandbox disabilitata",
  "prompt.action.sandbox.filesystem": "File system",
  "prompt.action.sandbox.network": "Rete",
  "prompt.action.sandbox.filesystem.restricted": "Limitato",
  "prompt.action.sandbox.network.blocked": "Bloccata",
  "prompt.action.sandbox.network.allowed": "Consentita",
  "prompt.action.sandbox.unrestricted": "Senza restrizioni",
  "prompt.action.sandbox.description.enabled": "Le scritture sono limitate alle directory del progetto e di aks_copilot.",
  "prompt.action.sandbox.description.escalation":
    "Le regole di autorizzazione e l'approvazione automatica si applicano all'interno della sandbox. I comandi che devono uscirne chiedono sempre.",
  "prompt.action.sandbox.description.disabled":
    "Fai clic per limitare le scritture nel file system e l'accesso alla rete.",
  "prompt.action.sandbox.description.disabledNetworkAllowed":
    "Fai clic per limitare le scritture nel file system. L'accesso alla rete resta consentito dalle impostazioni della sandbox.",
} as const
