// aks-copilot i18n chunk for it (8).

export const part07 = {
  // Speech to Text
  "settings.models.speechToTextModel.customDescription":
    "ID del modello inviato al tuo endpoint di trascrizione personalizzato, ad esempio whisper-1.",
  "settings.models.speechToTextModel.customPlaceholder": "whisper-1",
  "settings.models.speechToTextBaseUrl.title": "URL di base Da voce a testo",
  "settings.models.speechToTextBaseUrl.description":
    "Usa un'API di trascrizione compatibile con OpenAI al posto di aks_copilot Gateway. I modelli vengono letti da /models e l'audio viene inviato a /audio/transcriptions. Lascia vuoto per usare aks_copilot Gateway.",
  "settings.models.speechToTextBaseUrl.placeholder": "https://api.openai.com/v1",
  "settings.models.speechToTextApiKey.title": "Chiave API Da voce a testo",
  "settings.models.speechToTextApiKey.description":
    "Token bearer inviato all'URL di base di trascrizione personalizzato. Salvato nel tuo file di configurazione aks_copilot.",
  "settings.models.speechToTextApiKey.placeholder": "sk-...",
  "settings.models.speechToText.disabledDescription":
    "Abilita e accedi al provider aks_copilot per usare Da voce a testo, oppure imposta di seguito un URL di base di trascrizione personalizzato.",
  "settings.models.speechToText.remoteDescription":
    "L'input vocale non è disponibile nelle finestre remote. Apri aks_copilot in una finestra locale per usare il microfono.",
  "settings.models.speechToTextModel.title": "Modello Da voce a testo",
  "settings.models.speechToTextModel.description": "Scegli il modello di trascrizione aks_copilot Gateway per l'input vocale.",
  // Compaction limit
  "settings.context.compactionLimit.title": "Limite compattazione automatica",
  "settings.context.compactionLimit.description":
    "Compatta quando il contesto raggiunge questa percentuale della finestra del modello. Lascia vuoto per usare solo il buffer di sicurezza.",
  // Subagent model
  "settings.providers.subagentModel.title": "Modello sub-agent",
  "settings.providers.subagentModel.description":
    "Modello e sforzo di ragionamento predefiniti per i sub-agent del tool task. Lascia non impostato per ereditare il modello dell'agente chiamante.",
  "settings.models.hidePromptTraining.title": "Nascondi i modelli che usano i prompt per l'addestramento",
  "settings.models.hidePromptTraining.description":
    "Nascondi i modelli aks_copilot Gateway i cui provider potrebbero usare i tuoi prompt per l'addestramento.",
  // Autocomplete hint
  "settings.autocomplete.modelsHint":
    "Per scegliere quale modello usare per l'autocompletamento, vedi le impostazioni Modelli.",
  // Indexing
  "settings.indexing.globalEnable.title": "Abilita globalmente",
  "settings.indexing.globalEnable.description": "Abilita l'indicizzazione per ogni workspace.",
  "settings.indexing.projectEnable.title": "Abilita per questo progetto",
  "settings.indexing.projectEnable.description":
    "Abilita l'indicizzazione per questo workspace quando l'indicizzazione globale è disattivata.",
  "settings.indexing.kiloModel.title": "Preset modello aks_copilot",
  "settings.indexing.kiloModel.description": "Scegli un modello embedding ospitato da aks_copilot.",
  "settings.indexing.kiloSignIn.title": "Accesso aks_copilot richiesto",
  "settings.indexing.kiloSignIn.description": "Accedi a aks_copilot per usare gli embedding ospitati.",
  // Azure provider
  "provider.connect.azure.endpointType.label": "Seleziona configurazione endpoint Azure",
  "provider.connect.azure.endpointType.resourceName.label": "Nome risorsa",
  "provider.connect.azure.endpointType.resourceName.hint": "Costruisci l'endpoint dal nome della risorsa Azure",
  "provider.connect.azure.endpointType.baseURL.label": "URL endpoint completo",
  "provider.connect.azure.endpointType.baseURL.hint": "Usa un endpoint Azure OpenAI personalizzato",
  "provider.connect.azure.resourceName.label": "Nome risorsa Azure",
  "provider.connect.azure.resourceName.placeholder": "es. my-models",
  "provider.connect.azure.baseURL.label": "URL endpoint Azure OpenAI",
  "provider.connect.azure.baseURL.placeholder": "es. https://my-models.openai.azure.com/openai",
  "provider.connect.prompt.required": "{{field}} è obbligatorio",
  // Prompt recording
  "prompt.action.send.recording": "Trascrivi e invia",
  // Session export
  "command.session.export": "Esporta trascrizione sessione",
  // Model groups

  // Plan exit
  "plan.exit.ready": "Il piano è pronto:",
  // Toast
  "toast.session.rename.invalid.title": "Titolo sessione non valido",
  // Error provider auth
  "error.providerAuth.title": "{{provider}} ti ha disconnesso",
  "error.providerAuth.description": "Riconnetti {{provider}}, quindi invia di nuovo il tuo messaggio.",
  "error.providerAuth.chatgpt.title": "OpenAI ti ha disconnesso",
  "error.providerAuth.chatgpt.description":
    "Accedi di nuovo con ChatGPT, quindi invia di nuovo il tuo messaggio per continuare a usare i modelli Codex.",
  // Speech to Text tooltips and errors
  "speechToText.tooltip.start": "Avvia input vocale",
  "speechToText.tooltip.shortcut":
    "Tocca o premi Cmd/Ctrl+K per avviare o interrompere la registrazione; tieni premuto mentre parli e rilascia per trascrivere e inviare.",
  "speechToText.tooltip.starting": "Avvio del microfono... Attendi prima di parlare.",
  "speechToText.tooltip.stop": "Interrompi acquisizione",
  "speechToText.tooltip.transcribing": "Trascrizione... Fai clic per annullare.",
  "speechToText.tooltip.error": "Input vocale fallito. Fai clic per cancellare.",
  "speechToText.error.title": "Input vocale fallito",
  "speechToText.error.loginRequired": "Accedi a aks_copilot per usare l'input vocale.",
  "speechToText.error.emptyTranscript": "Nessun parlato rilevato.",
  "chat.search.placeholder": "Cerca nella chat…",
  "chat.search.toggle": "Cerca nella chat",
  "chat.search.matchCase": "Maiuscole/minuscole",
  "chat.search.matchWholeWord": "Parola intera",
  "chat.search.useRegex": "Usa espressione regolare",
  "chat.search.previousMatch": "Risultato precedente",
  "chat.search.nextMatch": "Risultato successivo",
  "chat.search.close": "Chiudi ricerca",
  "chat.search.invalidRegex": "Espressione regolare non valida",
  "chat.search.noResults": "Nessun risultato",
  "settings.experimental.browserAutomation.title": "Browser integrato",
  "settings.experimental.browserAutomation.description":
    "Mostra le anteprime delle applicazioni locali in Agent Manager ed esponi lo strumento browser_open alle sessioni di Agent Manager.",
  "settings.experimental.browserAutomation.systemChrome.title": "Usa Chrome di sistema",
  "settings.experimental.browserAutomation.systemChrome.description":
    "Usa il Google Chrome installato per il Browser integrato. Disattivalo solo se è già installato un browser Playwright Chromium compatibile.",
  "chat.search.searchingHistory": "Ricerca nei messaggi precedenti…",
  "settings.providers.action.disable": "Disable",
  "settings.providers.smallModel.invalid": "Enter the small model as provider/model.",
  "settings.autocomplete.model.invalid": "Enter the model as provider/model.",
  "settings.providers.note.devpass": "Use DevPass (llmgateway.io) models with your DEVPASS_API_KEY.",
  "kilo.notice.unavailableProvider.title": "aks_copilot is disabled",
  "kilo.notice.unavailableProvider.description": "Your saved setting uses {{provider}}, which is disabled or signed out.",
  "kilo.notice.unavailableProvider.action": "Pick a replacement",
  "settings.browserAutomation.mode.title": "Browser mode",
  "settings.browserAutomation.mode.description": "Choose which browser the agent controls. External connects to your own Vivaldi through the Playwright Extension bridge.",
  "settings.browserAutomation.mode.builtin": "Built-in",
  "settings.browserAutomation.mode.external": "External (Vivaldi)",
  "settings.browserAutomation.external.step1": "Install Vivaldi, or use your existing installation.",
  "settings.browserAutomation.external.step2": "Install the Playwright Extension in Vivaldi, then run \"Set Browser Bridge Token\" from the command palette.",
  "settings.browserAutomation.external.step3": "For web search, close Vivaldi and relaunch it with --remote-debugging-port=9222, then enable Browser Automation.",
  "settings.browserAutomation.external.notFound": "Vivaldi was not found. Install it or configure its path.",
  "settings.webTools.searchViaBrowser.title": "Search the web through your browser",
  "settings.webTools.searchViaBrowser.description": "Run web searches in your own browser instead of the built-in search provider.",
  "settings.webTools.searchEngine.title": "Search engine",
  "settings.webTools.searchEngine.google": "Google",
  "settings.webTools.searchEngine.bing": "Bing",
  "settings.webTools.searchEngine.duckduckgo": "DuckDuckGo",
  "settings.webTools.searchEngine.brave": "Brave",
  "settings.webTools.searchEngine.custom": "Custom",
} as const
