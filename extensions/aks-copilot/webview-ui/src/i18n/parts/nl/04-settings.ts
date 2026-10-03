// aks-copilot i18n chunk for nl (5).

export const part04 = {
  "settings.autocomplete.autoTrigger.title": "Automatische inline aanvullingen inschakelen",
  "settings.autocomplete.autoTrigger.description":
    "Toon automatisch suggesties voor inline aanvullingen tijdens het typen",
  "settings.autocomplete.smartKeybinding.title": "Slimme inline taak-sneltoets inschakelen",
  "settings.autocomplete.smartKeybinding.description":
    "Gebruik een slimme sneltoets voor het activeren van inline taken",
  "settings.autocomplete.chatAutocomplete.title": "Chat tekstveld automatisch aanvullen inschakelen",
  "settings.autocomplete.chatAutocomplete.description":
    "Toon suggesties voor automatisch aanvullen in het chat tekstveld",
  "settings.autocomplete.modelsHint":
    "Om te kiezen welk model wordt gebruikt voor automatisch aanvullen, zie de Modellen-instellingen.",
  "settings.notifications.sounds": "Geluiden",
  "settings.notifications.enable.title": "Geluidsmeldingen inschakelen",
  "settings.notifications.enable.description":
    "Geluiden afspelen wanneer sessies worden voltooid, er een fout optreedt of uw invoer vereist is",
  "settings.notifications.workbench.title": "VS Code-meldingen inschakelen",
  "settings.notifications.workbench.description":
    "VS Code-meldingen tonen wanneer aks_copilot een taak voltooit of uw invoer vereist",
  "settings.notifications.os.title": "Besturingssysteemmeldingen inschakelen",
  "settings.notifications.os.description":
    "Systeemeigen meldingswaarschuwingen tonen wanneer aks_copilot een taak voltooit of uw invoer vereist terwijl VS Code niet actief is.",
  "settings.notifications.testSound": "Testen",
  "settings.notifications.testOS": "Testen",
  "settings.notifications.testOS.testing": "Testmelding wordt verzonden…",
  "settings.notifications.testOS.success": "Testmelding verzonden.",
  "settings.notifications.testOS.error": "Testmelding mislukt",
  "settings.notifications.sound.default": "Standaard",
  "settings.notifications.sound.system": "Systeem",
  "settings.notifications.sound.description":
    "Standaard worden verschillende geluiden gebruikt voor voltooiing, invoer en fouten. Andere keuzes gebruiken voor elke gebeurtenis hetzelfde geluid.",
  "settings.experimental.share.title": "Deelmodus",
  "settings.experimental.share.description": "Hoe sessiedelen zich gedraagt",
  "settings.experimental.share.manual": "Handmatig",
  "settings.experimental.share.auto": "Auto",
  "settings.experimental.share.disabled": "Uitgeschakeld",
  "settings.experimental.formatter.title": "Formatter",
  "settings.experimental.formatter.description": "Schakel de automatische code formatter in",
  "settings.experimental.lsp.title": "LSP",
  "settings.experimental.lsp.description": "Schakel language server protocol integratie in",
  "settings.experimental.batch.title": "Batch Tool",
  "settings.experimental.batch.description": "Schakel batching van meerdere tool calls in",
  "settings.experimental.imageGeneration.title": "Afbeeldingsgeneratie",
  "settings.experimental.imageGeneration.description": "AI-afbeeldingsgeneratie inschakelen",
  "settings.agentBehaviour.sharedAgentBoard.title": "aks_copilot Swarm",
  "settings.agentBehaviour.sharedAgentBoard.description":
    "Deel een bord tussen een hoofdsessie en de subagenten die haar taken uitvoeren, inclusief geneste subagenten. Gebruik het voor parallelle oplossingspogingen of werkzaamheden die elkaar aanvullen, niet voor elke taak.",
  "settings.experimental.imageGenerationModel.title": "Afbeeldingsmodel",
  "settings.experimental.imageGenerationModel.description": "Afbeeldingsgeneratiemodel",
  "settings.experimental.imageGenerationModel.placeholder": "Standaard (Auto Router)",
  "settings.models.speechToTextModel.customDescription":
    "Model-ID die naar uw eigen transcriptie-eindpunt wordt gestuurd, bijvoorbeeld whisper-1.",
  "settings.models.speechToTextModel.customPlaceholder": "whisper-1",
  "settings.models.speechToTextBaseUrl.title": "Spraak-naar-tekst-basis-URL",
  "settings.models.speechToTextBaseUrl.description":
    "Gebruik een OpenAI-compatibele transcriptie-API in plaats van aks_copilot Gateway. Modellen worden gelezen van /models en audio gaat naar /audio/transcriptions. Laat leeg om aks_copilot Gateway te gebruiken.",
  "settings.models.speechToTextBaseUrl.placeholder": "https://api.openai.com/v1",
  "settings.models.speechToTextApiKey.title": "Spraak-naar-tekst-API-sleutel",
  "settings.models.speechToTextApiKey.description":
    "Bearer-token dat naar de eigen transcriptie-basis-URL wordt gestuurd. Opgeslagen in uw aks_copilot-configuratiebestand.",
  "settings.models.speechToTextApiKey.placeholder": "sk-...",
  "settings.models.speechToText.disabledDescription":
    "Schakel de aks_copilot-provider in en meld u aan om Speech to Text te gebruiken, of stel hieronder een eigen transcriptie-basis-URL in.",
  "settings.models.speechToText.remoteDescription":
    "Spraakinvoer is niet beschikbaar in externe vensters. Open aks_copilot in een lokaal venster om de microfoon te gebruiken.",
  "settings.models.speechToTextModel.title": "Spraak-naar-tekst-model",
  "settings.models.speechToTextModel.description": "Kies het aks_copilot Gateway-transcriptiemodel voor spraakinvoer.",
  "settings.experimental.nativeNotebookTools.title": "Native notebooktools",
  "settings.experimental.nativeNotebookTools.description":
    "Experimentele tools inschakelen voor het lezen, bewerken en uitvoeren van VS Code-notebooks",
  "settings.experimental.continueOnDeny.title": "Doorgaan bij weigering",
  "settings.experimental.continueOnDeny.description":
    "Ga door met de agent loop wanneer een toestemming wordt geweigerd",
  "settings.sandboxing.title": "Sandbox",
  "settings.sandboxing.network.title": "Netwerktoegang beperken",
  "settings.sandboxing.network.description":
    "Blokkeer directe uitgaande toegang vanuit opdrachten die door het model zijn geïnitieerd en HTTP-hulpprogramma's. Lokale en externe MCP-hulpprogramma's zijn niet beschikbaar zolang deze beperking actief is. Verkeer van providers en hooks van vertrouwde plug-ins vallen buiten deze beperking.",
  "settings.sandboxing.allowedHosts.title": "Toegestane netwerkbestemmingen",
  "settings.sandboxing.allowedHosts.description":
    "DNS-host- en poortbestemmingen voor HTTP- en HTTPS-proxyverkeer in een sandbox. GitHub CLI en HTTPS Git hebben doorgaans github.com:443 en api.github.com:443 nodig.",
  "settings.sandboxing.writablePaths.title": "Extra schrijfbare paden",
  "settings.sandboxing.writablePaths.description":
    "Extra bestandssysteempaden waar de sandbox schrijftoestemming voor geeft (bijv. /tmp, /var/log). Deze worden samengevoegd met de standaard schrijfbare paden wanneer de sandbox actief is.",
  "settings.experimental.multiProject.title": "Multi-project Agent Manager",
  "settings.experimental.claudeMigration.title": "Claude Code-migratie",
  "settings.experimental.claudeMigration.description":
    "Importeer ondersteunde globale CLAUDE.md-instructies, eenvoudige vaardigheden en uitgeschakelde MCP-definities één keer. Originele Claude-bestanden blijven ongewijzigd; herstart de backend na inschakelen.",
  "settings.experimental.multiProject.description":
    "Schakel het beheren van sessies en worktrees over meerdere repositories in Agent Manager in. De huidige workspace-repository is altijd het standaardproject.",
  "settings.experimental.mcpTimeout.title": "MCP Timeout (ms)",
  "settings.experimental.mcpTimeout.description": "Timeout voor MCP-serververzoeken in milliseconden",
  "settings.experimental.remote.title": "Remote-bediening",
  "settings.experimental.remote.description":
    "Schakel Remote-bediening van sessies in via aks_copilot Cloud. Dit heeft ook invloed op CLI's op deze machine.",
  "settings.experimental.remote.current": "Huidige status:",
  "settings.experimental.remote.startup": "Automatisch inschakelen bij opstarten:",
  "settings.experimental.remote.active": "Actief",
  "settings.experimental.remote.inactive": "Inactief",
  "settings.experimental.remote.hint": "Gebruik /remote in de chat om te schakelen",
  "settings.experimental.toolToggles": "Tool Schakelaars",
  "settings.experimental.codeMode.title": "Programmatische toolaanroepen",
  "settings.experimental.codeMode.description":
    "Leidt MCP-toolaanroepen via een afgeschermde JavaScript-runtime met on-demand tooldetectie, in plaats van elke MCP-tool direct beschikbaar te stellen. Bespaart context wanneer veel MCP-tools zijn verbonden.",
  "settings.sandboxing.enabled.title": "Sandbox",
  "settings.sandboxing.enabled.description":
    "Shell-opdrachten van de agent uitvoeren in een sandbox op besturingssysteemniveau die schrijfbewerkingen beperkt tot de project- en aks_copilot-statusmappen",
  "settings.agentBehaviour.defaultAgent.title": "Standaard Agent",
  "settings.agentBehaviour.defaultAgent.description": "Agent om te gebruiken wanneer er geen is opgegeven",
  "settings.agentBehaviour.availableAgents": "Beschikbare Agents",
  "settings.agentBehaviour.modelOverride.title": "Model Overschrijven",
  "settings.agentBehaviour.modelOverride.description": "Overschrijf het standaard model voor deze agent",
  "settings.agentBehaviour.variantOverride.title": "Variant Overschrijven",
  "settings.agentBehaviour.variantOverride.description": "Overschrijf de modelvariant voor deze agent",
  "settings.agentBehaviour.temperature.title": "Temperatuur",
  "settings.agentBehaviour.temperature.description":
    "Bepaalt hoe willekeurig AI-antwoorden zijn (0–2). Lagere waarden (bijv. 0.2) leveren gerichte, consistente uitvoer op. Hogere waarden (bijv. 1.0) leveren gevarieerdere, creatievere antwoorden op. Laat leeg om de standaardwaarde van het model te gebruiken.",
  "settings.agentBehaviour.topP.title": "Top P",
  "settings.agentBehaviour.topP.description":
    "Drempel voor nucleus-sampling (0–1). Beperkt de tokenkeuze tot de kleinste verzameling waarvan de cumulatieve waarschijnlijkheid P bereikt. Lagere waarden maken de uitvoer gerichter; hogere waarden laten meer variatie toe. Laat leeg om de standaardwaarde van het model te gebruiken.",
  "settings.agentBehaviour.maxSteps.title": "Max Stappen",
  "settings.agentBehaviour.maxSteps.description":
    "Maximaal aantal agentstappen. Bij het bereiken van de limiet krijgt de agent de instructie om geen tools meer te gebruiken en een definitief antwoord te geven. Verhoog dit voor complexe taken met meerdere stappen; verlaag het om antwoorden korter en voorspelbaarder te houden.",
  "settings.agentBehaviour.hidden.title": "Verborgen",
  "settings.agentBehaviour.hidden.description": "Verberg deze agent uit de modusschakelaar in de chatinvoer",
  "settings.agentBehaviour.disable.title": "Uitgeschakeld",
  "settings.agentBehaviour.disable.description": "Schakel deze agent volledig uit — deze verschijnt nergens",
  "settings.agentBehaviour.badge.hidden": "verborgen",
  "settings.agentBehaviour.badge.disabled": "uitgeschakeld",
  "settings.agentBehaviour.badge.deprecated": "Verouderd",
  "settings.agentBehaviour.discoveredSkills": "Ontdekte Skills",
  "settings.agentBehaviour.noSkillsFound":
    "Geen skills ontdekt. Voeg hieronder skill mappaden of URL's toe om skills beschikbaar te maken.",
  "settings.agentBehaviour.noAgentsFound": "Geen agenten gevonden.",
  "settings.agentBehaviour.importMode": "Importeren",
  "settings.agentBehaviour.importMode.invalidName":
    "Ongeldige modusnaam in bestand. De naam moet beginnen met een kleine letter en mag alleen kleine letters, cijfers en streepjes bevatten.",
  "settings.agentBehaviour.importMode.nameTaken": "Er bestaat al een modus met deze naam.",
  "settings.agentBehaviour.importMode.invalidJson":
    "Ongeldig JSON-bestand. Selecteer een geldig agentdefinitiebestand.",
  "settings.agentBehaviour.importMode.tooLarge": "Bestand is te groot. Agentdefinities moeten kleiner zijn dan 1 MB.",
  "settings.agentBehaviour.exportMode": "Agentdefinitie exporteren",
  "settings.agentBehaviour.removeAgent.title": "Verwijder agent",
  "settings.agentBehaviour.removeAgent.confirm":
    'Agent "{{name}}" verwijderen? Dit schakelt de agent uit door uw configuratie bij te werken.',
  "settings.agentBehaviour.removeAgent.button": "Verwijderen",
  "settings.agentBehaviour.skillPaths": "Skill Mappaden",
  "settings.agentBehaviour.skillUrls": "Skill URL's",
  "settings.agentBehaviour.removeSkill.title": "Verwijder skill",
  "settings.agentBehaviour.removeSkill.confirm":
    'Skill "{{name}}" verwijderen? Dit verwijdert de skill bestanden van schijf.',
  "settings.agentBehaviour.removeSkill.button": "Verwijderen",
  "settings.agentBehaviour.rules.description":
    "Regels zijn instructiebestanden die het gedrag van de agent sturen. Ze worden opgenomen in de systeemprompt voor elk gesprek. Voeg hieronder bestandspaden toe om aanvullende regels op te nemen.",
  "settings.agentBehaviour.instructionFiles": "Aanvullende Instructiebestanden",
  "settings.agentBehaviour.instructionFiles.description":
    "Paden naar aanvullende instructiebestanden die zijn opgenomen in de systeem prompt",
  "settings.agentBehaviour.pushFixes.title": "Pull request-fixes pushen",
  "settings.agentBehaviour.pushFixes.description":
    "Wanneer je CI-fouten of reviewopmerkingen van een pull request naar de agent stuurt, of een worktree bijwerkt vanaf de basis, vraag de agent dan te committen en te pushen zodat de pull request wordt bijgewerkt. Toestemmingsvragen blijven gelden. Schakel uit om handmatig te committen.",
  "settings.agentBehaviour.claudeCompat.heading": "Claude Code-compatibiliteit",
  "settings.agentBehaviour.claudeCompat.title": "Claude Code-bestanden laden",
  "settings.agentBehaviour.claudeCompat.description":
    "Laad CLAUDE.md instructies en vaardigheden uit je Claude Code configuratiemap in sessies. Schakel dit in als je wilt dat aks_copilot je Claude Code instructies en vaardigheden gebruikt. Herstart vereist.",
  "settings.agentBehaviour.removeMcp.title": "Verwijder MCP-server",
  "settings.agentBehaviour.removeMcp.confirm":
    'MCP-server "{{name}}" verwijderen? Dit zal deze uit je configuratie verwijderen.',
  "settings.agentBehaviour.removeMcp.button": "Verwijderen",
  "settings.agentBehaviour.mcpDetail.command": "Opdracht",
  "settings.agentBehaviour.mcpDetail.args": "Argumenten",
  "settings.agentBehaviour.mcpDetail.env": "Omgeving",
  "settings.agentBehaviour.editMcp": "MCP-server bewerken",
  "settings.agentBehaviour.editMcp.transportLocal": "Lokale server (stdio-transport)",
  "settings.agentBehaviour.editMcp.transportRemote": "Externe server (SSE/HTTP-transport)",
  "settings.agentBehaviour.editMcp.env": "Omgevingsvariabelen",
  "settings.agentBehaviour.editMcp.env.help": "Variabelen die worden doorgegeven aan het MCP-serverproces.",
  "settings.agentBehaviour.addMcp.command": "Opdracht",
  "settings.agentBehaviour.addMcp.command.placeholder": "e.g. npx",
  "settings.agentBehaviour.addMcp.args": "Argumenten",
  "settings.agentBehaviour.addMcp.args.help":
    "Eén argument per regel. Paden met spaties worden ongewijzigd overgenomen.",
  "settings.agentBehaviour.addMcp.args.placeholder": "e.g.\n-y\n@modelcontextprotocol/server-filesystem\n/tmp",
  "settings.agentBehaviour.addMcp.url": "Server-URL",
  "settings.agentBehaviour.addMcp.url.placeholder": "e.g. http://localhost:3000/sse",
  "settings.agentBehaviour.mcpBrowseMarketplace": "Bladeren door Marketplace",
  "settings.agentBehaviour.mcpEmpty":
    "Geen MCP-servers geconfigureerd. Voeg MCP-servers toe in kilo.jsonc of vraag de agent om ze toe te voegen.",
  "settings.agentBehaviour.workflows.description":
    "Workflows zijn aangepaste slash-commando's gedefinieerd in je configuratie. Typ /command-name in de chat om ze aan te roepen. Commando's worden geconfigureerd in opencode.json onder de sectie 'command'.",
  "settings.agentBehaviour.workflows.empty":
    "Geen aangepaste commando's geconfigureerd. Voeg commando's toe aan opencode.json om ze hier te zien.",
  "settings.agentBehaviour.workflows.detail.description": "Beschrijving",
  "settings.agentBehaviour.workflows.detail.template": "Sjabloon",
  "settings.agentBehaviour.workflows.model": "model",
  "settings.agentBehaviour.workflows.variant": "variant",
  "settings.agentBehaviour.workflows.modelDescription": "Globale modeloverride",
  "settings.autoApprove.description":
    "Definieer hoe tools mogen worden uitgevoerd. De meeste tools staan standaard op Toestaan. doom_loop en external_directory staan standaard op Vragen.",
  "settings.autoApprove.maxCost.title": "Sessiekostenwaarschuwing",
  "settings.autoApprove.maxCost.description":
    "Waarschuw voordat een sessie doorgaat nadat de kosten dit USD-bedrag overschrijden. Gebruik hele dollars; laat leeg om uit te schakelen.",
  "settings.autoApprove.level.allow": "Toestaan",
  "settings.autoApprove.level.ask": "Vragen",
  "settings.autoApprove.level.deny": "Weigeren",
  "settings.autoApprove.wildcardLabel.commands": "Alle commando's (*)",
  "settings.autoApprove.wildcardLabel.paths": "Alle paden (*)",
  "settings.autoApprove.exceptions": "Uitzonderingen",
  "settings.autoApprove.addCommand": "Commando toevoegen",
  "settings.autoApprove.addPath": "Pad toevoegen",
  "settings.autoApprove.placeholder.command": "bijv. git *",
  "settings.autoApprove.placeholder.path": "bijv. *.env",
  "settings.autoApprove.tool.external_directory":
    "Toegang tot bestanden buiten workspace. Geactiveerd bij toegang tot bestanden buiten de huidige projectmap.",
  "settings.autoApprove.tool.bash":
    "Voer terminal commando's uit. Staat uitvoering van shell commando's toe (bijv. git status).",
  "settings.autoApprove.tool.read":
    "Bestanden lezen. Staat de agent toe om bestanden te lezen die overeenkomen met het opgegeven pad.",
  "settings.autoApprove.tool.edit":
    "Bestanden wijzigen. Staat de agent toe om bestanden te maken of te bewerken, inclusief patches en multi-file updates.",
  "settings.autoApprove.tool.glob":
    "Bestanden matchen op patroon. Staat bestandsmatching toe met behulp van glob-patronen (bijv. src/**/*.ts).",
  "settings.autoApprove.tool.grep": "Bestandsinhoud zoeken. Staat regex-gebaseerd zoeken in bestanden toe.",
  "settings.autoApprove.tool.list":
    "Mapinhoud weergeven. Staat het bekijken van bestanden en mappen binnen een map toe.",
  "settings.autoApprove.tool.task":
    "Sub-agents starten. Staat het starten van gespecialiseerde sub-agents toe voor specifieke taken.",
  "settings.autoApprove.tool.skill": "Skills laden. Staat het laden van vooraf gedefinieerde skills op naam toe.",
  "settings.autoApprove.tool.lsp":
    "Language server raadplegen. Staat het uitvoeren van language server queries toe voor code-intelligentie.",
  "settings.autoApprove.tool.todoreadwrite":
    "Takenlijst beheren. Staat het lezen en bijwerken van de interne takenlijst toe.",
  "settings.autoApprove.tool.webfetch": "Een URL ophalen. Staat het ophalen van inhoud van een specifieke URL toe.",
  "settings.autoApprove.tool.websearch": "Search the web through your browser. Allows performing browser-backed web searches.",
  "settings.autoApprove.tool.doom_loop":
    "Voorkom herhaalde identieke acties. Geactiveerd wanneer dezelfde tool call herhaald wordt met identieke invoer.",
  "settings.checkpoints.enable.title": "Snapshots inschakelen",
  "settings.checkpoints.enable.description":
    "Maak checkpoints aan voor het bewerken van bestanden zodat je eerdere staten kunt herstellen",
  "settings.autoCleanup.enable.title": "Automatische sessieopschoning inschakelen",
  "settings.autoCleanup.enable.description":
    "Verwijdert oude sessiegeschiedenis automatisch na een vast aantal dagen, in alle projecten en alle aks_copilot-clients op deze machine, niet alleen in dit venster. Actieve sessies en sessies met een recente fork worden nooit verwijderd. Verwijderen is definitief.",
  "settings.autoCleanup.defaultRetention.title": "Sessies bewaren (dagen)",
  "settings.autoCleanup.defaultRetention.description":
    "Hoe lang sessiegeschiedenis wordt bewaard voordat automatische opschoning deze verwijdert.",
  "settings.autoCleanup.lastRun.title": "Laatste opschoning",
  "settings.autoCleanup.lastRun.never": "Nooit uitgevoerd",
  "settings.autoCleanup.result":
    "{{date}}: {{deleted}} van {{scanned}} sessies verwijderd ({{active}} actief overgeslagen, {{failed}} mislukt) in {{seconds}}s",
  "settings.autoCleanup.starting": "Sessieopschoning wordt gestart...",
  "settings.autoCleanup.error.status":
    "De status van de sessieopschoning is tijdelijk niet beschikbaar. Opnieuw proberen...",
  "settings.autoCleanup.error.timeout": "Wachten op de opschoningsstatus. De backend doet er langer over dan verwacht.",
}
