// aks-copilot i18n chunk for bs (5).

export const part04 = {
  "settings.autocomplete.autoTrigger.title": "Omogući automatsko inline dovršavanje",
  "settings.autocomplete.autoTrigger.description": "Automatski prikaži prijedloge inline dovršavanja tokom tipkanja",
  "settings.autocomplete.smartKeybinding.title": "Omogući pametnu prečicu inline zadatka",
  "settings.autocomplete.smartKeybinding.description": "Koristi pametnu prečicu za pokretanje inline zadataka",
  "settings.autocomplete.chatAutocomplete.title": "Omogući automatsko dovršavanje chata",
  "settings.autocomplete.chatAutocomplete.description": "Prikaži prijedloge automatskog dovršavanja u polju chata",
  "settings.autocomplete.modelsHint":
    "Da odaberete koji se model koristi za automatsko dovršavanje, pogledajte postavke Modela.",
  "settings.notifications.sounds": "Zvukovi",
  "settings.notifications.enable.title": "Omogući zvučne obavijesti",
  "settings.notifications.enable.description":
    "Reproduciraj zvukove kada se sesije završe, naiđu na grešku ili trebaju vaš unos",
  "settings.notifications.workbench.title": "Omogući VS Code obavijesti",
  "settings.notifications.workbench.description":
    "Prikaži VS Code obavijesti kada aks_copilot završi zadatak ili treba vaš unos",
  "settings.notifications.os.title": "Omogući obavijesti operativnog sistema",
  "settings.notifications.os.description":
    "Prikaži izvorna obavještenja operativnog sistema kada aks_copilot završi zadatak ili treba vaš unos dok VS Code nije aktivan.",
  "settings.notifications.testSound": "Testiraj",
  "settings.notifications.testOS": "Testiraj",
  "settings.notifications.testOS.testing": "Slanje testnog obavještenja…",
  "settings.notifications.testOS.success": "Testno obavještenje je poslano.",
  "settings.notifications.testOS.error": "Slanje testnog obavještenja nije uspjelo",
  "settings.notifications.sound.default": "Zadano",
  "settings.notifications.sound.system": "Sistem",
  "settings.notifications.sound.description":
    "Zadana opcija koristi različite zvukove za završetak, unos i greške. Ostale opcije koriste jedan zvuk za sve događaje.",
  "settings.experimental.share.title": "Način dijeljenja",
  "settings.experimental.share.description": "Ponašanje dijeljenja sesije",
  "settings.experimental.share.manual": "Ručno",
  "settings.experimental.share.auto": "Automatski",
  "settings.experimental.share.disabled": "Onemogućeno",
  "settings.experimental.formatter.title": "Formater",
  "settings.experimental.formatter.description": "Omogući automatsko formatiranje koda",
  "settings.experimental.lsp.title": "LSP",
  "settings.experimental.lsp.description": "Omogući integraciju jezičkog servera",
  "settings.experimental.batch.title": "Batch alat",
  "settings.experimental.batch.description": "Omogući batch obradu poziva alata",
  "settings.experimental.imageGeneration.title": "Generisanje slika",
  "settings.experimental.imageGeneration.description": "Omogući AI generisanje slika",
  "settings.agentBehaviour.sharedAgentBoard.title": "aks_copilot Swarm",
  "settings.agentBehaviour.sharedAgentBoard.description":
    "Dijelite ploču između glavne sesije i njenih podagenata za zadatke, uključujući ugniježđene podagente. Koristite je za paralelne pokušaje rješavanja problema ili rad na zadacima koji se međusobno nadopunjuju, a ne za svaki zadatak.",
  "settings.experimental.imageGenerationModel.title": "Model slike",
  "settings.experimental.imageGenerationModel.description": "Model za generisanje slika",
  "settings.experimental.imageGenerationModel.placeholder": "Zadano (Auto Router)",
  "settings.models.speechToTextModel.customDescription":
    "ID modela koji se šalje vašoj vlastitoj krajnjoj tački za transkripciju, na primjer whisper-1.",
  "settings.models.speechToTextModel.customPlaceholder": "whisper-1",
  "settings.models.speechToTextBaseUrl.title": "Osnovni URL za govor u tekst",
  "settings.models.speechToTextBaseUrl.description":
    "Koristite API za transkripciju kompatibilan s OpenAI umjesto aks_copilot Gatewaya. Modeli se čitaju s /models, a zvuk se šalje na /audio/transcriptions. Ostavite prazno da biste koristili aks_copilot Gateway.",
  "settings.models.speechToTextBaseUrl.placeholder": "https://api.openai.com/v1",
  "settings.models.speechToTextApiKey.title": "API ključ za govor u tekst",
  "settings.models.speechToTextApiKey.description":
    "Bearer token koji se šalje na vlastiti osnovni URL za transkripciju. Čuva se u vašoj aks_copilot konfiguracijskoj datoteci.",
  "settings.models.speechToTextApiKey.placeholder": "sk-...",
  "settings.models.speechToText.disabledDescription":
    "Omogućite i prijavite se na aks_copilot provajder da biste koristili Speech to Text ili ispod postavite vlastiti osnovni URL za transkripciju.",
  "settings.models.speechToText.remoteDescription":
    "Glasovni unos nije dostupan u udaljenim prozorima. Otvorite aks_copilot u lokalnom prozoru da biste koristili mikrofon.",
  "settings.models.speechToTextModel.title": "Model govora u tekst",
  "settings.models.speechToTextModel.description": "Odaberite aks_copilot Gateway model za transkripciju za glasovni unos.",
  "settings.experimental.nativeNotebookTools.title": "Izvorni alati za bilježnice",
  "settings.experimental.nativeNotebookTools.description":
    "Omogući eksperimentalne alate za čitanje, uređivanje i izvršavanje VS Code bilježnica",
  "settings.experimental.continueOnDeny.title": "Nastavi pri odbijanju",
  "settings.experimental.continueOnDeny.description": "Nastavi petlju agenta kada je dozvola odbijena",
  "settings.sandboxing.title": "Rad u izoliranom okruženju",
  "settings.sandboxing.network.title": "Ograniči pristup mreži",
  "settings.sandboxing.network.description":
    "Blokira direktni odlazni pristup iz naredbi koje potiču od modela i HTTP alata. Lokalni i udaljeni MCP alati nisu dostupni dok je ograničenje aktivno. Saobraćaj provajdera i pouzdane zakačke dodataka ostaju izvan ovog ograničenja.",
  "settings.sandboxing.allowedHosts.title": "Dozvoljena mrežna odredišta",
  "settings.sandboxing.allowedHosts.description":
    "DNS odredišta hosta i porta za sandboxirani HTTP i HTTPS proxy promet. GitHub CLI i HTTPS Git obično trebaju github.com:443 i api.github.com:443.",
  "settings.sandboxing.writablePaths.title": "Dodatne upisive putanje",
  "settings.sandboxing.writablePaths.description":
    "Dodatne putanje sistema datoteka u koje sandbox dozvoljava upis (npr. /tmp, /var/log). Spajaju se sa zadanim upisivim putanjama kada je sandbox aktivan.",
  "settings.experimental.multiProject.title": "Višeprojektni Agent Manager",
  "settings.experimental.claudeMigration.title": "Claude Code migracija",
  "settings.experimental.claudeMigration.description":
    "Jednom uvezite podržane globalne CLAUDE.md upute, jednostavne vještine i onemogućene MCP definicije. Originalne Claude datoteke ostaju nepromijenjene; ponovo pokrenite backend nakon uključivanja.",
  "settings.experimental.multiProject.description":
    "Omogući upravljanje sesijama i worktree-ima kroz više repozitorija u Agent Manager-u. Trenutni workspace repozitorij je uvijek zadani projekat.",
  "settings.experimental.mcpTimeout.title": "MCP istek vremena (ms)",
  "settings.experimental.mcpTimeout.description": "Istek vremena za MCP server zahtjeve u milisekundama",
  "settings.experimental.remote.title": "Remote kontrola",
  "settings.experimental.remote.description":
    "Omogućite Remote kontrolu sesija putem aks_copilot Cloud. Ovo će također utjecati na CLI-jeve na ovoj mašini.",
  "settings.experimental.remote.current": "Trenutno stanje:",
  "settings.experimental.remote.startup": "Automatsko uključivanje pri pokretanju:",
  "settings.experimental.remote.active": "Aktivno",
  "settings.experimental.remote.inactive": "Neaktivno",
  "settings.experimental.remote.hint": "Koristite /remote u chatu za prebacivanje",
  "settings.experimental.toolToggles": "Prekidači alata",
  "settings.agentBehaviour.defaultAgent.title": "Zadani agent",
  "settings.agentBehaviour.defaultAgent.description": "Agent koji se koristi kada nijedan nije naveden",
  "settings.agentBehaviour.availableAgents": "Dostupni agenti",
  "settings.agentBehaviour.modelOverride.title": "Zamjena modela",
  "settings.agentBehaviour.modelOverride.description": "Zamijeni zadani model za ovog agenta",
  "settings.agentBehaviour.variantOverride.title": "Zamjena varijante",
  "settings.agentBehaviour.variantOverride.description": "Zamijeni varijantu modela za ovog agenta",
  "settings.agentBehaviour.temperature.title": "Temperatura",
  "settings.agentBehaviour.temperature.description":
    "Kontroliše koliko su AI odgovori nasumični (0–2). Niže vrijednosti (npr. 0.2) daju fokusirane i dosljedne rezultate. Više vrijednosti (npr. 1.0) daju raznovrsnije i kreativnije odgovore. Ostavite prazno da biste koristili zadanu vrijednost modela.",
  "settings.agentBehaviour.topP.title": "Top P",
  "settings.agentBehaviour.topP.description":
    "Prag nucleus uzorkovanja (0–1). Ograničava izbor tokena na najmanji skup čija kumulativna vjerovatnoća dostiže P. Niže vrijednosti čine rezultat fokusiranijim; više vrijednosti omogućavaju veću raznolikost. Ostavite prazno da biste koristili zadanu vrijednost modela.",
  "settings.agentBehaviour.maxSteps.title": "Maks. koraci",
  "settings.agentBehaviour.maxSteps.description":
    "Maksimalan broj koraka agenta. Kada se dostigne ograničenje, agent dobija uputu da prestane koristiti alate i da završni odgovor. Povećajte za složene zadatke u više koraka; smanjite da bi odgovori bili kraći i predvidljiviji.",
  "settings.agentBehaviour.hidden.title": "Skriveno",
  "settings.agentBehaviour.hidden.description": "Sakrij ovog agenta iz prebacivača modova u unosu chata",
  "settings.agentBehaviour.disable.title": "Onemogućeno",
  "settings.agentBehaviour.disable.description": "Potpuno onemogući ovog agenta — neće se pojaviti nigdje",
  "settings.agentBehaviour.badge.hidden": "skriveno",
  "settings.agentBehaviour.badge.disabled": "onemogućeno",
  "settings.agentBehaviour.badge.deprecated": "Zastarjelo",
  "settings.agentBehaviour.discoveredSkills": "Otkrivene vještine",
  "settings.agentBehaviour.noSkillsFound":
    "Nisu pronađene vještine. Dodajte putanje mapa ili URL-ove ispod kako biste učinili vještine dostupnim.",
  "settings.agentBehaviour.noAgentsFound": "Nisu pronađeni agenti.",
  "settings.agentBehaviour.createMode": "Kreiraj novi mod",
  "settings.agentBehaviour.createMode.name": "Naziv",
  "settings.agentBehaviour.createMode.name.placeholder": "npr. reviewer",
  "settings.agentBehaviour.createMode.name.description":
    "Jedinstveni identifikator moda. Koristite samo mala slova, brojeve i crtice.",
  "settings.agentBehaviour.createMode.description": "Opis",
  "settings.agentBehaviour.createMode.description.placeholder": "npr. Pregleda kod za kvalitet i dobre prakse",
  "settings.agentBehaviour.createMode.description.help": "Kratak opis šta ovaj mod radi.",
  "settings.agentBehaviour.createMode.prompt": "Sistemski prompt",
  "settings.agentBehaviour.createMode.prompt.placeholder":
    "npr. Vi ste recenzent koda. Fokusirajte se na kvalitet, dobre prakse i potencijalne greške.",
  "settings.agentBehaviour.createMode.prompt.help": "Upute za AI agenta pri korištenju ovog moda.",
  "settings.agentBehaviour.createMode.button": "Kreiraj",
  "settings.agentBehaviour.createMode.cancel": "Otkaži",
  "settings.agentBehaviour.createMode.nameRequired": "Naziv je obavezan",
  "settings.agentBehaviour.createMode.nameInvalid": "Naziv smije sadržavati samo mala slova, brojeve i crtice",
  "settings.agentBehaviour.createMode.nameTaken": "Mod s ovim nazivom već postoji",
  "settings.agentBehaviour.importMode": "Uvezi",
  "settings.agentBehaviour.importMode.invalidName":
    "Nevažeći naziv moda u datoteci. Naziv mora počinjati malim slovom i sadržavati samo mala slova, brojeve i crtice.",
  "settings.agentBehaviour.importMode.nameTaken": "Mod s ovim nazivom već postoji.",
  "settings.agentBehaviour.importMode.invalidJson":
    "Nevažeća JSON datoteka. Molimo odaberite važeću datoteku definicije agenta.",
  "settings.agentBehaviour.importMode.tooLarge": "Datoteka je prevelika. Definicije agenta moraju biti manje od 1 MB.",
  "settings.agentBehaviour.exportMode": "Izvezi definiciju agenta",
  "settings.agentBehaviour.editMode": "Uredi mod",
  "settings.agentBehaviour.editMode.description": "Opis",
  "settings.agentBehaviour.editMode.prompt": "Sistemski prompt",
  "settings.agentBehaviour.editMode.save": "Gotovo",
  "settings.agentBehaviour.editMode.back": "Nazad na listu",
  "settings.agentBehaviour.editMode.native":
    "Ovo je ugrađeni način rada. Njegova osnovna definicija ne može se mijenjati, ali ispod možete konfigurirati nadjačavanja.",
  "settings.agentBehaviour.editMode.promptOverride": "Prilagođeno nadjačavanje prompta za ovaj ugrađeni mod",
  "settings.agentBehaviour.badge.subagent": "podagent",
  "settings.agentBehaviour.permissions.title": "Izračunate dozvole",
  "settings.agentBehaviour.permissions.count": "{{count}} pravila",
  "settings.agentBehaviour.permissions.effective": "Efektivno (wildcard):",
  "settings.agentBehaviour.permissions.col.tool": "Alat",
  "settings.agentBehaviour.permissions.col.pattern": "Uzorak",
  "settings.agentBehaviour.permissions.col.action": "Akcija",
  "settings.agentBehaviour.permissions.copy": "Kopiraj dozvole kao JSON",
  "settings.agentBehaviour.permissions.hint":
    "Pravila se evaluiraju po redoslijedu — zadnje pravilo koje se podudara pobjeđuje. Ovo je riješeni skup pravila iz CLI backenda.",
  "settings.agentBehaviour.removeAgent.title": "Ukloni agenta",
  "settings.agentBehaviour.removeAgent.confirm":
    'Ukloniti agenta "{{name}}"? Ovo će ga onemogućiti ažuriranjem konfiguracije.',
  "settings.agentBehaviour.removeAgent.button": "Ukloni",
  "settings.agentBehaviour.removeMcp.title": "Ukloni MCP server",
  "settings.agentBehaviour.removeMcp.confirm":
    'Ukloniti MCP server "{{name}}"? Ovo će ga ukloniti iz vaše konfiguracije.',
  "settings.agentBehaviour.removeMcp.button": "Ukloni",
  "settings.agentBehaviour.editMcp": "Uredi MCP Server",
  "settings.agentBehaviour.editMcp.transportLocal": "Lokalni server (stdio transport)",
  "settings.agentBehaviour.editMcp.transportRemote": "Udaljeni server (SSE/HTTP transport)",
  "settings.agentBehaviour.editMcp.env": "Varijable okruženja",
  "settings.agentBehaviour.editMcp.env.help": "Varijable proslijeđene procesu MCP servera.",
  "settings.agentBehaviour.addMcp.command": "Naredba",
  "settings.agentBehaviour.addMcp.command.placeholder": "e.g. npx",
  "settings.agentBehaviour.addMcp.args": "Argumenti",
  "settings.agentBehaviour.addMcp.args.help": "Jedan argument po liniji. Putanje s razmacima se čuvaju kakve jesu.",
  "settings.agentBehaviour.addMcp.args.placeholder": "e.g.\n-y\n@modelcontextprotocol/server-filesystem\n/tmp",
  "settings.agentBehaviour.addMcp.url": "URL servera",
  "settings.agentBehaviour.addMcp.url.placeholder": "e.g. http://localhost:3000/sse",
  "settings.agentBehaviour.skillPaths": "Putanje mapa vještina",
  "settings.agentBehaviour.skillUrls": "URL-ovi vještina",
  "settings.agentBehaviour.removeSkill.title": "Ukloni vještinu",
  "settings.agentBehaviour.removeSkill.confirm":
    'Ukloniti vještinu "{{name}}"? Ovo će obrisati datoteke vještine sa diska.',
  "settings.agentBehaviour.removeSkill.button": "Ukloni",
  "settings.agentBehaviour.rules.description":
    "Pravila su datoteke uputa koje usmjeravaju ponašanje agenta. Uključena su u sistemski prompt za svaki razgovor. Dodajte putanje datoteka ispod kako biste uključili dodatna pravila.",
  "settings.agentBehaviour.instructionFiles": "Dodatne datoteke uputa",
  "settings.agentBehaviour.instructionFiles.description": "Putanje do dodatnih datoteka uputa u sistemskom promptu",
  "settings.agentBehaviour.pushFixes.title": "Pošalji ispravke pull requesta",
  "settings.agentBehaviour.pushFixes.description":
    "Kada agentu pošalješ CI greške ili komentare pregleda iz pull requesta, ili ažuriraš radno stablo iz osnovne grane, zatraži da napravi commit i push kako bi se pull request ažurirao. Upiti za dozvole i dalje važe. Isključi da bi commite radio ručno.",
  "settings.agentBehaviour.claudeCompat.heading": "Claude Code kompatibilnost",
  "settings.agentBehaviour.claudeCompat.title": "Učitaj Claude Code datoteke",
  "settings.agentBehaviour.claudeCompat.description":
    "Učitajte CLAUDE.md instrukcije i vještine iz vašeg Claude Code konfiguracijskog direktorija u sesije. Omogućite ovo ako želite da aks_copilot koristi vaše Claude Code instrukcije i vještine. Zahtijeva ponovno pokretanje.",
  "settings.agentBehaviour.mcpDetail.command": "Naredba",
  "settings.agentBehaviour.mcpDetail.args": "Argumenti",
  "settings.agentBehaviour.mcpDetail.env": "Okruženje",
  "settings.agentBehaviour.mcpBrowseMarketplace": "Pregledaj Marketplace",
  "settings.agentBehaviour.mcpEmpty":
    "Nema konfiguriranih MCP servera. Dodajte MCP servere u kilo.jsonc ili zamolite agenta da ih doda.",
  "settings.agentBehaviour.workflows.description":
    "Tokovi rada su prilagođene slash komande definirane u vašoj konfiguraciji. Upišite /command-name u chat da ih pokrenete. Komande se konfiguriraju u opencode.json pod sekcijom 'command'.",
  "settings.agentBehaviour.workflows.empty":
    "Nema konfiguriranih prilagođenih komandi. Dodajte komande u opencode.json da ih vidite ovdje.",
  "settings.agentBehaviour.workflows.detail.description": "Opis",
  "settings.agentBehaviour.workflows.detail.template": "Predložak",
  "settings.agentBehaviour.workflows.model": "model",
  "settings.agentBehaviour.workflows.variant": "varijanta",
  "settings.agentBehaviour.workflows.modelDescription": "Globalno premošćivanje modela",
  "settings.experimental.codeMode.title": "Programski pozivi alata",
  "settings.experimental.codeMode.description":
    "Usmjerava pozive MCP alata kroz izolirano JavaScript okruženje s otkrivanjem alata na zahtjev umjesto izravnog izlaganja svakog MCP alata. Štedi kontekst kada je povezano mnogo MCP alata.",
  "settings.sandboxing.enabled.title": "Sandbox",
  "settings.sandboxing.enabled.description":
    "Pokrenite shell komande agenta unutar sandboxa na nivou operativnog sistema koji ograničava pisanje na direktorije stanja projekta i aks_copilot",
  "settings.autoApprove.description":
    "Definišite kako je dozvoljeno pokretanje alata. Većina alata je podrazumijevano na Dozvoli. doom_loop i external_directory su podrazumijevano na Pitaj.",
  "settings.autoApprove.maxCost.title": "Upozorenje o trošku sesije",
  "settings.autoApprove.maxCost.description":
    "Upozori prije nastavka sesije nakon što potrošnja premaši ovaj iznos u USD. Koristite cijele dolare; ostavite prazno za isključivanje.",
  "settings.autoApprove.level.allow": "Dozvoli",
  "settings.autoApprove.level.ask": "Pitaj",
  "settings.autoApprove.level.deny": "Odbij",
  "settings.autoApprove.wildcardLabel.commands": "Sve komande (*)",
  "settings.autoApprove.wildcardLabel.paths": "Sve putanje (*)",
  "settings.autoApprove.exceptions": "Izuzeci",
  "settings.autoApprove.addCommand": "Dodaj komandu",
  "settings.autoApprove.addPath": "Dodaj putanju",
  "settings.autoApprove.placeholder.command": "npr. git *",
  "settings.autoApprove.placeholder.path": "npr. *.env",
  "settings.autoApprove.tool.read":
    "Čitanje datoteka. Omogućava agentu da čita datoteke koje odgovaraju navedenoj putanji.",
  "settings.autoApprove.tool.edit":
    "Izmjena datoteka. Omogućava agentu da kreira ili uređuje datoteke, uključujući zakrpe i ažuriranja više datoteka.",
  "settings.autoApprove.tool.glob":
    "Podudaranje datoteka po uzorku. Omogućava podudaranje datoteka koristeći glob uzorke (npr. src/**/*.ts).",
  "settings.autoApprove.tool.grep":
    "Pretraživanje sadržaja datoteka. Omogućava pretraživanje zasnovano na regex-u unutar datoteka.",
  "settings.autoApprove.tool.list":
    "Prikaz sadržaja direktorija. Omogućava pregled datoteka i fascikli unutar direktorija.",
  "settings.autoApprove.tool.bash":
    "Pokretanje terminalskih komandi. Omogućava izvršavanje shell komandi (npr. git status).",
}
