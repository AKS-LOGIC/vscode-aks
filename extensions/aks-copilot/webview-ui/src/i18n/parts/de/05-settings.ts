// aks-copilot i18n chunk for de (6).

export const part05 = {
  "settings.autocomplete.autoTrigger.title": "Automatische Inline-Vervollständigung aktivieren",
  "settings.autocomplete.autoTrigger.description":
    "Inline-Vervollständigungsvorschläge beim Tippen automatisch anzeigen",
  "settings.autocomplete.smartKeybinding.title": "Intelligente Inline-Aufgaben-Tastenkombination aktivieren",
  "settings.autocomplete.smartKeybinding.description":
    "Eine intelligente Tastenkombination zum Auslösen von Inline-Aufgaben verwenden",
  "settings.autocomplete.chatAutocomplete.title": "Chat-Textfeld-Autovervollständigung aktivieren",
  "settings.autocomplete.chatAutocomplete.description": "Autovervollständigungsvorschläge im Chat-Textfeld anzeigen",
  "settings.autocomplete.modelsHint":
    "Um zu wählen, welches Modell für die Autovervollständigung verwendet wird, siehe Modelleinstellungen.",
  "settings.notifications.sounds": "Töne",
  "settings.notifications.enable.title": "Tonbenachrichtigungen aktivieren",
  "settings.notifications.enable.description":
    "Töne wiedergeben, wenn Sitzungen abgeschlossen werden, ein Fehler auftritt oder Ihre Eingabe erforderlich ist",
  "settings.notifications.workbench.title": "VS Code-Benachrichtigungen aktivieren",
  "settings.notifications.workbench.description":
    "VS Code-Benachrichtigungen anzeigen, wenn aks_copilot eine Aufgabe abschließt oder Ihre Eingabe erforderlich ist",
  "settings.notifications.os.title": "Betriebssystem-Benachrichtigungen aktivieren",
  "settings.notifications.os.description":
    "Systemeigene Betriebssystem-Benachrichtigungen anzeigen, wenn aks_copilot eine Aufgabe abschließt oder Ihre Eingabe erforderlich ist, während VS Code nicht aktiv ist.",
  "settings.notifications.testSound": "Testen",
  "settings.notifications.testOS": "Testen",
  "settings.notifications.testOS.testing": "Testbenachrichtigung wird gesendet…",
  "settings.notifications.testOS.success": "Testbenachrichtigung gesendet.",
  "settings.notifications.testOS.error": "Testbenachrichtigung fehlgeschlagen",
  "settings.notifications.sound.default": "Standard",
  "settings.notifications.sound.system": "System",
  "settings.notifications.sound.description":
    "Die Standardeinstellung verwendet unterschiedliche Töne für Abschluss, Eingabe und Fehler. Bei anderen Optionen wird für alle Ereignisse derselbe Ton verwendet.",
  "settings.experimental.share.title": "Freigabemodus",
  "settings.experimental.share.description": "Verhalten der Sitzungsfreigabe",
  "settings.experimental.share.manual": "Manuell",
  "settings.experimental.share.auto": "Automatisch",
  "settings.experimental.share.disabled": "Deaktiviert",
  "settings.experimental.formatter.title": "Formatierer",
  "settings.experimental.formatter.description": "Automatischen Code-Formatierer aktivieren",
  "settings.experimental.lsp.title": "LSP",
  "settings.experimental.lsp.description": "Language-Server-Protokoll-Integration aktivieren",
  "settings.experimental.batch.title": "Batch-Werkzeug",
  "settings.experimental.batch.description": "Bündelung mehrerer Werkzeugaufrufe aktivieren",
  "settings.experimental.imageGeneration.title": "Bildgenerierung",
  "settings.experimental.imageGeneration.description": "KI-Bildgenerierung aktivieren",
  "settings.agentBehaviour.sharedAgentBoard.title": "aks_copilot Swarm",
  "settings.agentBehaviour.sharedAgentBoard.description":
    "Teilen Sie ein Board zwischen einer Hauptsitzung und ihren mit Aufgaben betrauten Unteragenten, einschließlich verschachtelter Unteragenten. Nutzen Sie es für parallele Lösungsversuche oder sich ergänzende Arbeiten, nicht für jede Aufgabe.",
  "settings.experimental.imageGenerationModel.title": "Bildmodell",
  "settings.experimental.imageGenerationModel.description": "Bildgenerierungsmodell",
  "settings.experimental.imageGenerationModel.placeholder": "Standard (Auto Router)",
  "settings.models.speechToTextModel.customDescription":
    "Modell-ID, die an Ihren eigenen Transkriptions-Endpunkt gesendet wird, zum Beispiel whisper-1.",
  "settings.models.speechToTextModel.customPlaceholder": "whisper-1",
  "settings.models.speechToTextBaseUrl.title": "Sprache-zu-Text-Basis-URL",
  "settings.models.speechToTextBaseUrl.description":
    "Eine OpenAI-kompatible Transkriptions-API statt aks_copilot Gateway verwenden. Modelle werden von /models gelesen, Audio geht an /audio/transcriptions. Leer lassen, um aks_copilot Gateway zu verwenden.",
  "settings.models.speechToTextBaseUrl.placeholder": "https://api.openai.com/v1",
  "settings.models.speechToTextApiKey.title": "Sprache-zu-Text-API-Schlüssel",
  "settings.models.speechToTextApiKey.description":
    "Bearer-Token, das an die eigene Transkriptions-Basis-URL gesendet wird. Wird in Ihrer aks_copilot-Konfigurationsdatei gespeichert.",
  "settings.models.speechToTextApiKey.placeholder": "sk-...",
  "settings.models.speechToText.disabledDescription":
    "Aktivieren Sie den aks_copilot-Anbieter und melden Sie sich an, um Speech to Text zu verwenden, oder legen Sie unten eine eigene Transkriptions-Basis-URL fest.",
  "settings.models.speechToText.remoteDescription":
    "Spracheingabe ist in Remote-Fenstern nicht verfügbar. Öffnen Sie aks_copilot in einem lokalen Fenster, um das Mikrofon zu verwenden.",
  "settings.models.speechToTextModel.title": "Sprache-zu-Text-Modell",
  "settings.models.speechToTextModel.description":
    "Wählen Sie das aks_copilot Gateway-Transkriptionsmodell für die Spracheingabe.",
  "settings.experimental.nativeNotebookTools.title": "Native Notebook-Tools",
  "settings.experimental.nativeNotebookTools.description":
    "Experimentelle Tools zum Lesen, Bearbeiten und Ausführen von VS Code-Notebooks aktivieren",
  "settings.experimental.continueOnDeny.title": "Bei Ablehnung fortfahren",
  "settings.experimental.continueOnDeny.description":
    "Agent-Schleife fortsetzen, wenn eine Berechtigung abgelehnt wird",
  "settings.sandboxing.title": "Sandbox",
  "settings.sandboxing.network.title": "Netzwerkzugriff einschränken",
  "settings.sandboxing.network.description":
    "Blockiert den direkten ausgehenden Zugriff durch vom Modell initiierte Befehle und HTTP-Tools. Lokale und entfernte MCP-Tools sind während der Einschränkung nicht verfügbar. Provider-Datenverkehr und vertrauenswürdige Plugin-Hooks bleiben von dieser Einschränkung ausgenommen.",
  "settings.sandboxing.allowedHosts.title": "Zulässige Netzwerkziele",
  "settings.sandboxing.allowedHosts.description":
    "DNS-Host- und Portziele für Sandbox-HTTP- und HTTPS-Proxy-Datenverkehr. GitHub CLI und HTTPS Git benötigen üblicherweise github.com:443 und api.github.com:443.",
  "settings.sandboxing.writablePaths.title": "Zusätzliche schreibbare Pfade",
  "settings.sandboxing.writablePaths.description":
    "Zusätzliche Dateisystempfade, in die die Sandbox Schreibvorgänge erlaubt (z. B. /tmp, /var/log). Diese werden mit den Standard-Schreibpfaden zusammengeführt, wenn die Sandbox aktiv ist.",
  "settings.experimental.multiProject.title": "Multi-Projekt Agent Manager",
  "settings.experimental.claudeMigration.title": "Claude-Code-Migration",
  "settings.experimental.claudeMigration.description":
    "Unterstützte globale CLAUDE.md-Anweisungen, einfache Skills und deaktivierte MCP-Definitionen einmalig importieren. Originale Claude-Dateien bleiben unverändert; Backend nach dem Aktivieren neu starten.",
  "settings.experimental.multiProject.description":
    "Aktivieren Sie die Verwaltung von Sitzungen und Worktrees über mehrere Repositories im Agent Manager. Das aktuelle Workspace-Repository ist immer das Standardprojekt.",
  "settings.experimental.mcpTimeout.title": "MCP-Zeitlimit (ms)",
  "settings.experimental.mcpTimeout.description": "Zeitlimit für MCP-Server-Anfragen in Millisekunden",
  "settings.experimental.remote.title": "Remote-Steuerung",
  "settings.experimental.remote.description":
    "Aktivieren Sie die Remote-Steuerung von Sitzungen über aks_copilot Cloud. Dies betrifft auch CLIs auf diesem Computer.",
  "settings.experimental.remote.current": "Aktueller Status:",
  "settings.experimental.remote.startup": "Automatisch beim Start aktivieren:",
  "settings.experimental.remote.active": "Aktiv",
  "settings.experimental.remote.inactive": "Inaktiv",
  "settings.experimental.remote.hint": "Verwende /remote im Chat zum Umschalten",
  "settings.experimental.toolToggles": "Werkzeug-Schalter",
  "settings.agentBehaviour.defaultAgent.title": "Standard-Agent",
  "settings.agentBehaviour.defaultAgent.description": "Agent, der verwendet wird, wenn keiner angegeben ist",
  "settings.agentBehaviour.availableAgents": "Verfügbare Agenten",
  "settings.agentBehaviour.modelOverride.title": "Modell-Überschreibung",
  "settings.agentBehaviour.modelOverride.description": "Standardmodell für diesen Agent überschreiben",
  "settings.agentBehaviour.variantOverride.title": "Varianten-Überschreibung",
  "settings.agentBehaviour.variantOverride.description": "Modellvariante für diesen Agent überschreiben",
  "settings.agentBehaviour.temperature.title": "Temperatur",
  "settings.agentBehaviour.temperature.description":
    "Steuert, wie zufällig KI-Antworten ausfallen (0–2). Niedrigere Werte (z. B. 0.2) erzeugen fokussierte, konsistente Ergebnisse. Höhere Werte (z. B. 1.0) erzeugen abwechslungsreichere, kreativere Antworten. Leer lassen, um den Standardwert des Modells zu verwenden.",
  "settings.agentBehaviour.topP.title": "Top P",
  "settings.agentBehaviour.topP.description":
    "Schwellenwert für Nucleus-Sampling (0–1). Beschränkt die Token-Auswahl auf die kleinste Menge, deren kumulierte Wahrscheinlichkeit P erreicht. Niedrigere Werte machen die Ausgabe fokussierter; höhere Werte ermöglichen mehr Vielfalt. Leer lassen, um den Standardwert des Modells zu verwenden.",
  "settings.agentBehaviour.maxSteps.title": "Max. Schritte",
  "settings.agentBehaviour.maxSteps.description":
    "Maximale Anzahl von Agentenschritten. Beim Erreichen des Limits wird der Agent angewiesen, keine Werkzeuge mehr zu verwenden und eine abschließende Antwort zu geben. Für komplexe mehrstufige Aufgaben erhöhen; für kürzere und besser vorhersehbare Antworten verringern.",
  "settings.agentBehaviour.hidden.title": "Versteckt",
  "settings.agentBehaviour.hidden.description": "Diesen Agent im Modus-Umschalter der Chat-Eingabe ausblenden",
  "settings.agentBehaviour.disable.title": "Deaktiviert",
  "settings.agentBehaviour.disable.description": "Diesen Agent vollständig deaktivieren — er wird nirgends angezeigt",
  "settings.agentBehaviour.badge.hidden": "versteckt",
  "settings.agentBehaviour.badge.disabled": "deaktiviert",
  "settings.agentBehaviour.badge.deprecated": "Veraltet",
  "settings.agentBehaviour.discoveredSkills": "Erkannte Skills",
  "settings.agentBehaviour.noSkillsFound":
    "Keine Skills gefunden. Fügen Sie unten Skill-Ordnerpfade oder URLs hinzu, um Skills verfügbar zu machen.",
  "settings.agentBehaviour.noAgentsFound": "Keine Agenten gefunden.",
  "settings.agentBehaviour.createMode": "Neuen Modus erstellen",
  "settings.agentBehaviour.createMode.name": "Name",
  "settings.agentBehaviour.createMode.name.placeholder": "z.B. reviewer",
  "settings.agentBehaviour.createMode.name.description":
    "Eindeutiger Bezeichner für den Modus. Nur Kleinbuchstaben, Zahlen und Bindestriche.",
  "settings.agentBehaviour.createMode.description": "Beschreibung",
  "settings.agentBehaviour.createMode.description.placeholder": "z.B. Überprüft Code auf Qualität und Best Practices",
  "settings.agentBehaviour.createMode.description.help": "Kurze Beschreibung, was dieser Modus macht.",
  "settings.agentBehaviour.createMode.prompt": "System-Prompt",
  "settings.agentBehaviour.createMode.prompt.placeholder":
    "z.B. Du bist ein Code-Reviewer. Konzentriere dich auf Codequalität, Best Practices und potenzielle Fehler.",
  "settings.agentBehaviour.createMode.prompt.help": "Anweisungen für den KI-Agenten bei Verwendung dieses Modus.",
  "settings.agentBehaviour.createMode.button": "Erstellen",
  "settings.agentBehaviour.createMode.cancel": "Abbrechen",
  "settings.agentBehaviour.createMode.nameRequired": "Name ist erforderlich",
  "settings.agentBehaviour.createMode.nameInvalid": "Name darf nur Kleinbuchstaben, Zahlen und Bindestriche enthalten",
  "settings.agentBehaviour.createMode.nameTaken": "Ein Modus mit diesem Namen existiert bereits",
  "settings.agentBehaviour.importMode": "Importieren",
  "settings.agentBehaviour.importMode.invalidName":
    "Ungültiger Modusname in der Datei. Der Name muss mit einem Kleinbuchstaben beginnen und darf nur Kleinbuchstaben, Zahlen und Bindestriche enthalten.",
  "settings.agentBehaviour.importMode.nameTaken": "Ein Modus mit diesem Namen existiert bereits.",
  "settings.agentBehaviour.importMode.invalidJson":
    "Ungültige JSON-Datei. Bitte wählen Sie eine gültige Agenten-Definitionsdatei aus.",
  "settings.agentBehaviour.importMode.tooLarge": "Datei ist zu groß. Agentdefinitionen müssen unter 1 MB sein.",
  "settings.agentBehaviour.exportMode": "Agenten-Definition exportieren",
  "settings.agentBehaviour.editMode": "Modus bearbeiten",
  "settings.agentBehaviour.editMode.description": "Beschreibung",
  "settings.agentBehaviour.editMode.prompt": "System-Prompt",
  "settings.agentBehaviour.editMode.save": "Fertig",
  "settings.agentBehaviour.editMode.back": "Zurück zur Liste",
  "settings.agentBehaviour.editMode.native":
    "Dies ist ein integrierter Modus. Seine Basisdefinition kann nicht geändert werden, aber Sie können unten Überschreibungen konfigurieren.",
  "settings.agentBehaviour.editMode.promptOverride":
    "Benutzerdefinierte Prompt-Überschreibung für diesen eingebauten Modus",
  "settings.agentBehaviour.badge.subagent": "Subagent",
  "settings.agentBehaviour.permissions.title": "Berechnete Berechtigungen",
  "settings.agentBehaviour.permissions.count": "{{count}} Regeln",
  "settings.agentBehaviour.permissions.effective": "Effektiv (Platzhalter):",
  "settings.agentBehaviour.permissions.col.tool": "Werkzeug",
  "settings.agentBehaviour.permissions.col.pattern": "Muster",
  "settings.agentBehaviour.permissions.col.action": "Aktion",
  "settings.agentBehaviour.permissions.copy": "Berechtigungen als JSON kopieren",
  "settings.agentBehaviour.permissions.hint":
    "Regeln werden der Reihe nach ausgewertet — die letzte übereinstimmende Regel gewinnt. Dies ist das aufgelöste Regelwerk vom CLI-Backend.",
  "settings.agentBehaviour.removeAgent.title": "Agent entfernen",
  "settings.agentBehaviour.removeAgent.confirm":
    'Agent "{{name}}" entfernen? Dies deaktiviert den Agenten durch Aktualisierung der Konfiguration.',
  "settings.agentBehaviour.removeAgent.button": "Entfernen",
  "settings.agentBehaviour.removeMcp.title": "MCP-Server entfernen",
  "settings.agentBehaviour.removeMcp.confirm":
    'MCP-Server "{{name}}" entfernen? Dadurch wird er aus Ihrer Konfiguration entfernt.',
  "settings.agentBehaviour.removeMcp.button": "Entfernen",
  "settings.agentBehaviour.editMcp": "MCP-Server bearbeiten",
  "settings.agentBehaviour.editMcp.transportLocal": "Lokaler Server (stdio-Transport)",
  "settings.agentBehaviour.editMcp.transportRemote": "Remote-Server (SSE/HTTP-Transport)",
  "settings.agentBehaviour.editMcp.env": "Umgebungsvariablen",
  "settings.agentBehaviour.editMcp.env.help": "Variablen, die an den MCP-Serverprozess übergeben werden.",
  "settings.agentBehaviour.addMcp.command": "Befehl",
  "settings.agentBehaviour.addMcp.command.placeholder": "e.g. npx",
  "settings.agentBehaviour.addMcp.args": "Argumente",
  "settings.agentBehaviour.addMcp.args.help":
    "Ein Argument pro Zeile. Pfade mit Leerzeichen werden unverändert übernommen.",
  "settings.agentBehaviour.addMcp.args.placeholder": "e.g.\n-y\n@modelcontextprotocol/server-filesystem\n/tmp",
  "settings.agentBehaviour.addMcp.url": "Server-URL",
  "settings.agentBehaviour.addMcp.url.placeholder": "e.g. http://localhost:3000/sse",
  "settings.agentBehaviour.skillPaths": "Skill-Ordnerpfade",
  "settings.agentBehaviour.skillUrls": "Skill-URLs",
  "settings.agentBehaviour.removeSkill.title": "Skill entfernen",
  "settings.agentBehaviour.removeSkill.confirm":
    'Skill "{{name}}" entfernen? Dadurch werden die Skill-Dateien vom Datenträger gelöscht.',
  "settings.agentBehaviour.removeSkill.button": "Entfernen",
  "settings.agentBehaviour.rules.description":
    "Regeln sind Anweisungsdateien, die das Verhalten des Agenten steuern. Sie werden in den System-Prompt für jede Konversation eingebunden. Fügen Sie unten Dateipfade hinzu, um zusätzliche Regeln einzubinden.",
  "settings.agentBehaviour.instructionFiles": "Zusätzliche Anweisungsdateien",
  "settings.agentBehaviour.instructionFiles.description": "Pfade zu zusätzlichen Anweisungsdateien im System-Prompt",
  "settings.agentBehaviour.pushFixes.title": "Pull-Request-Fixes pushen",
  "settings.agentBehaviour.pushFixes.description":
    "Wenn du CI-Fehler oder Review-Kommentare eines Pull Requests an den Agenten sendest oder einen Worktree von seiner Basis aktualisierst, wird der Agent gebeten, zu committen und zu pushen, damit der Pull Request aktualisiert wird. Berechtigungsabfragen gelten weiterhin. Deaktivieren, um manuell zu committen.",
  "settings.agentBehaviour.claudeCompat.heading": "Claude Code-Kompatibilität",
  "settings.agentBehaviour.claudeCompat.title": "Claude Code-Dateien laden",
  "settings.agentBehaviour.claudeCompat.description":
    "Lädt CLAUDE.md-Anweisungen und Skills aus Ihrem Claude Code-Konfigurationsverzeichnis in Sitzungen. Aktivieren Sie dies, wenn aks_copilot Ihre Claude Code-Anweisungen und Skills verwenden soll. Neustart erforderlich.",
  "settings.agentBehaviour.mcpDetail.command": "Befehl",
  "settings.agentBehaviour.mcpDetail.args": "Argumente",
  "settings.agentBehaviour.mcpDetail.env": "Umgebung",
  "settings.agentBehaviour.mcpBrowseMarketplace": "Marketplace durchsuchen",
  "settings.agentBehaviour.mcpEmpty":
    "Keine MCP-Server konfiguriert. Fügen Sie MCP-Server in kilo.jsonc hinzu oder bitten Sie den Agenten, sie hinzuzufügen.",
  "settings.agentBehaviour.workflows.description":
    "Workflows sind benutzerdefinierte Slash-Befehle, die in Ihrer Konfiguration definiert sind. Geben Sie /command-name im Chat ein, um sie aufzurufen. Befehle werden in opencode.json im Abschnitt 'command' konfiguriert.",
  "settings.agentBehaviour.workflows.empty":
    "Keine benutzerdefinierten Befehle konfiguriert. Fügen Sie Befehle zu opencode.json hinzu, um sie hier zu sehen.",
  "settings.agentBehaviour.workflows.detail.description": "Beschreibung",
  "settings.agentBehaviour.workflows.detail.template": "Vorlage",
  "settings.agentBehaviour.workflows.model": "Modell",
  "settings.agentBehaviour.workflows.variant": "Variante",
  "settings.agentBehaviour.workflows.modelDescription": "Globale Modellüberschreibung",
  "settings.experimental.codeMode.title": "Programmatische Werkzeugaufrufe",
  "settings.experimental.codeMode.description":
    "Leitet MCP-Tool-Aufrufe durch eine abgeschirmte JavaScript-Laufzeit mit bedarfsgesteuerter Tool-Erkennung, statt jedes MCP-Tool direkt bereitzustellen. Spart Kontext, wenn viele MCP-Tools verbunden sind.",
  "settings.sandboxing.enabled.title": "Sandbox",
  "settings.sandboxing.enabled.description":
    "Shell-Befehle des Agenten in einer Sandbox auf Betriebssystemebene ausführen, die Schreibvorgänge auf die Projekt- und aks_copilot-Statusverzeichnisse beschränkt",
  "settings.autoApprove.description":
    "Legen Sie fest, wie Tools ausgeführt werden dürfen. Die meisten Tools sind standardmäßig auf Zulassen eingestellt. doom_loop und external_directory sind standardmäßig auf Fragen eingestellt.",
  "settings.autoApprove.maxCost.title": "Sitzungskostenwarnung",
  "settings.autoApprove.maxCost.description":
    "Vor dem Fortsetzen einer Sitzung warnen, wenn ihre Kosten diesen USD-Betrag überschreiten. Ganze Dollarbeträge verwenden; zum Deaktivieren leer lassen.",
  "settings.autoApprove.level.allow": "Erlauben",
  "settings.autoApprove.level.ask": "Fragen",
  "settings.autoApprove.level.deny": "Ablehnen",
  "settings.autoApprove.wildcardLabel.commands": "Alle Befehle (*)",
  "settings.autoApprove.wildcardLabel.paths": "Alle Pfade (*)",
  "settings.autoApprove.exceptions": "Ausnahmen",
  "settings.autoApprove.addCommand": "Befehl hinzufügen",
  "settings.autoApprove.addPath": "Pfad hinzufügen",
  "settings.autoApprove.placeholder.command": "z. B. git *",
  "settings.autoApprove.placeholder.path": "z. B. *.env",
  "settings.autoApprove.tool.read":
    "Dateien lesen. Erlaubt dem Agenten, Dateien zu lesen, die dem angegebenen Pfad entsprechen.",
  "settings.autoApprove.tool.edit":
    "Dateien ändern. Erlaubt dem Agenten, Dateien zu erstellen oder zu bearbeiten, einschließlich Patches und Aktualisierungen mehrerer Dateien.",
  "settings.autoApprove.tool.glob":
    "Dateien nach Muster abgleichen. Erlaubt den Dateiabgleich mithilfe von Glob-Mustern (z. B. src/**/*.ts).",
}
