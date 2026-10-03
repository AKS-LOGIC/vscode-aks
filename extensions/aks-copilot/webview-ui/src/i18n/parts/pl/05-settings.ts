// aks-copilot i18n chunk for pl (6).

export const part05 = {
  "settings.agentBehaviour.workflows.description":
    "Przepływy pracy to niestandardowe komendy slash zdefiniowane w konfiguracji. Wpisz /command-name na czacie, aby je uruchomić. Komendy konfiguruje się w opencode.json w sekcji 'command'.",
  "settings.agentBehaviour.workflows.empty":
    "Brak skonfigurowanych niestandardowych komend. Dodaj komendy do opencode.json, aby je tu zobaczyć.",
  "settings.agentBehaviour.workflows.detail.description": "Opis",
  "settings.agentBehaviour.workflows.detail.template": "Szablon",
  "settings.agentBehaviour.workflows.model": "model",
  "settings.agentBehaviour.workflows.variant": "wariant",
  "settings.agentBehaviour.workflows.modelDescription": "Globalne nadpisanie modelu",
  "settings.experimental.codeMode.title": "Programmatyczne wywołania narzędzi",
  "settings.experimental.codeMode.description":
    "Kieruje wywołania narzędzi MCP przez odizolowane środowisko uruchomieniowe JavaScript z wykrywaniem narzędzi na żądanie, zamiast udostępniać każde narzędzie MCP bezpośrednio. Oszczędza kontekst, gdy podłączonych jest wiele narzędzi MCP.",
  "settings.sandboxing.enabled.title": "Sandbox",
  "settings.sandboxing.enabled.description":
    "Uruchamiaj polecenia shell agenta w sandboxie na poziomie systemu operacyjnego, który ogranicza zapisy do katalogów stanu projektu i aks_copilot",
  "settings.autoApprove.description":
    "Zdefiniuj, jak narzędzia mogą być uruchamiane. Większość narzędzi domyślnie ma ustawienie Zezwalaj. doom_loop i external_directory domyślnie mają ustawienie Pytaj.",
  "settings.autoApprove.maxCost.title": "Alert kosztu sesji",
  "settings.autoApprove.maxCost.description":
    "Ostrzegaj przed kontynuowaniem sesji, gdy jej koszt przekroczy tę kwotę w USD. Używaj pełnych dolarów; pozostaw puste, aby wyłączyć.",
  "settings.autoApprove.level.allow": "Zezwól",
  "settings.autoApprove.level.ask": "Pytaj",
  "settings.autoApprove.level.deny": "Odmów",
  "settings.autoApprove.wildcardLabel.commands": "Wszystkie polecenia (*)",
  "settings.autoApprove.wildcardLabel.paths": "Wszystkie ścieżki (*)",
  "settings.autoApprove.exceptions": "Wyjątki",
  "settings.autoApprove.addCommand": "Dodaj polecenie",
  "settings.autoApprove.addPath": "Dodaj ścieżkę",
  "settings.autoApprove.placeholder.command": "np. git *",
  "settings.autoApprove.placeholder.path": "np. *.env",
  "settings.autoApprove.tool.read":
    "Odczytywanie plików. Pozwala agentowi na odczytywanie plików pasujących do określonej ścieżki.",
  "settings.autoApprove.tool.edit":
    "Modyfikowanie plików. Pozwala agentowi na tworzenie lub edytowanie plików, w tym wprowadzanie poprawek i aktualizację wielu plików.",
  "settings.autoApprove.tool.glob":
    "Dopasowywanie plików do wzorca. Pozwala na dopasowywanie plików za pomocą wzorców glob (np. src/**/*.ts).",
  "settings.autoApprove.tool.grep":
    "Przeszukiwanie zawartości plików. Pozwala na wyszukiwanie oparte na wyrażeniach regularnych wewnątrz plików.",
  "settings.autoApprove.tool.list":
    "Wyświetlanie zawartości katalogu. Pozwala na przeglądanie plików i folderów w katalogu.",
  "settings.autoApprove.tool.bash":
    "Uruchamianie poleceń terminala. Pozwala na wykonanie poleceń powłoki (np. git status).",
  "settings.autoApprove.tool.task":
    "Uruchamianie podagentów. Pozwala na uruchamianie wyspecjalizowanych podagentów do określonych zadań.",
  "settings.autoApprove.tool.skill":
    "Ładowanie umiejętności. Pozwala na ładowanie predefiniowanych umiejętności po nazwie.",
  "settings.autoApprove.tool.lsp":
    "Zapytania do serwera języka. Pozwala na uruchamianie zapytań do serwera języka w celu analizy kodu.",
  "settings.autoApprove.tool.todoreadwrite":
    "Zarządzaj listą zadań. Pozwala na odczytywanie i aktualizowanie wewnętrznej listy zadań.",
  "settings.autoApprove.tool.webfetch": "Pobieranie URL. Pozwala na pobieranie zawartości z określonego adresu URL.",
  "settings.autoApprove.tool.websearch": "Search the web through your browser. Allows performing browser-backed web searches.",
  "settings.autoApprove.tool.external_directory":
    "Dostęp do plików poza obszarem roboczym. Uruchamiane przy dostępie do plików poza bieżącym katalogiem projektu.",
  "settings.autoApprove.tool.doom_loop":
    "Zapobieganie powtarzaniu tych samych akcji. Uruchamiane, gdy to samo wywołanie narzędzia powtarza się z identycznymi danymi wejściowymi.",
  "settings.checkpoints.enable.title": "Włącz migawki",
  "settings.checkpoints.enable.description": "Twórz punkty kontrolne przed edycją plików",
  "settings.autoCleanup.enable.title": "Włącz automatyczne czyszczenie sesji",
  "settings.autoCleanup.enable.description":
    "Automatycznie usuwa starą historię sesji po określonej liczbie dni, we wszystkich projektach i we wszystkich klientach aks_copilot na tym komputerze, nie tylko w tym oknie. Uruchomione sesje i sesje z niedawnym forkiem nigdy nie są usuwane. Usunięcie jest trwałe.",
  "settings.autoCleanup.defaultRetention.title": "Przechowuj sesje (dni)",
  "settings.autoCleanup.defaultRetention.description":
    "Jak długo przechowywana jest historia sesji, zanim automatyczne czyszczenie ją usunie.",
  "settings.autoCleanup.lastRun.title": "Ostatnie czyszczenie",
  "settings.autoCleanup.lastRun.never": "Nigdy nie uruchomiono",
  "settings.autoCleanup.result":
    "{{date}}: usunięto {{deleted}} z {{scanned}} sesji ({{active}} aktywnych pominięto, {{failed}} nie powiodło się) w {{seconds}}s",
  "settings.autoCleanup.starting": "Uruchamianie czyszczenia sesji...",
  "settings.autoCleanup.error.status": "Stan czyszczenia sesji jest chwilowo niedostępny. Ponawianie próby...",
  "settings.autoCleanup.error.timeout":
    "Oczekiwanie na stan czyszczenia. Backend potrzebuje więcej czasu niż oczekiwano.",
  "settings.autoCleanup.error.run":
    "Nie udało się potwierdzić zakończenia czyszczenia sesji. Sprawdź wynik ostatniego czyszczenia przed ponowną próbą.",
  "settings.autoCleanup.progress.scanning": "Skanowanie sesji: przetworzono {{processed}}/{{total}}",
  "settings.autoCleanup.progress.deleting":
    "Usuwanie sesji: przetworzono {{processed}}/{{total}} (usunięto {{deleted}}, nie powiodło się {{failed}})",
  "settings.autoCleanup.runNow": "Uruchom czyszczenie teraz",
  "settings.autoCleanup.runNow.confirm":
    "Trwale usunąć wygasłe sesje we wszystkich projektach i we wszystkich klientach aks_copilot na tym komputerze?",
  "settings.context.autoCompaction.title": "Automatyczna kompakcja",
  "settings.context.autoCompaction.description": "Automatycznie kompaktuj kontekst, zanim osiągnie limit",
  "settings.context.compaction.title": "Kompaktowanie",
  "settings.context.compactionModel.title": "Model kompakcji",
  "settings.context.compactionModel.description":
    "Model używany do automatycznej i ręcznej kompakcji. Pozostaw puste, aby używać modelu czatu. Koszt, szybkość i jakość podsumowania zależą od modelu.",
  "settings.context.compactionModel.useChatModel": "Użyj modelu czatu",
  "settings.context.compactionModel.hint": "Aby wybrać model używany do kompakcji, zobacz Ustawienia modeli.",
  "settings.context.compactionLimit.title": "Limit automatycznego kompaktowania",
  "settings.context.compactionLimit.description":
    "Kompaktuj, gdy kontekst osiągnie ten procent okna modelu. Pozostaw puste, aby używać tylko bufora bezpieczeństwa.",
  "settings.context.prune.title": "Przytnij stare wyjścia",
  "settings.context.prune.description": "Usuń stare wyjścia narzędzi podczas kompakcji",
  "settings.context.watcherPatterns": "Wzorce ignorowania obserwatora plików",
  "settings.context.watcherPatterns.description": "Wzorce glob dla plików do ignorowania",
  "settings.context.memory.title": "Pamięć",
  "settings.context.memory.project.title": "Pamięć projektu",
  "settings.context.memory.autoSave.title": "Automatycznie zapisuj pamięć projektu",
  "settings.context.memory.autoSave.description":
    "Automatycznie zapisuje trwałe fakty projektu z zakończonych tur, gdy pamięć jest włączona.",
  "settings.context.memory.storage.title": "Storage",
  "settings.context.memory.status.notLoaded": "Nie wczytano",
  "settings.context.memory.status.disabled": "Wyłączona",
  "settings.context.memory.status.enabledTokens": "Enabled - ~{{tokens}} stored tokens",
  "settings.context.memory.storage.path": "{{path}}",
  "settings.context.memory.storage.enable": "Enable memory to create project memory files.",
  "settings.context.memory.inspect": "Sprawdź",
  "chat.memory.project.disabled": "Pamięć projektu wyłączona",
  "chat.memory.project.empty": "This project doesn't have any memory yet. It will start showing after you use aks_copilot.",
  "chat.memory.command.failed": "Polecenie pamięci nie powiodło się",
  "chat.memory.updated": "Memory updated",
  "chat.memory.rebuild": "Memory index rebuilt",
  "settings.commitMessage.title": "Commit Message",
  "settings.commitMessage.override.title": "Użyj niestandardowego prompt",
  "settings.commitMessage.override.description":
    "Zastąp domyślny prompt dla commit message. Po włączeniu, Twój niestandardowy prompt całkowicie zastępuje wbudowany prompt dla conventional commits.",
  "settings.commitMessage.prompt.title": "Niestandardowy prompt",
  "settings.commitMessage.prompt.description":
    "Systemowy prompt wysyłany do AI podczas generowania commit messages. Zastępuje to całkowicie domyślny prompt.",
  "settings.commitMessage.prompt.placeholder":
    "np. Generuj commit messages w języku hiszpańskim zgodnie z formatem conventional commits. Zwróć TYLKO commit message.",
  "settings.commitMessage.language.sync": "Synchronizacja z językiem UI",
  "settings.commitMessage.language.description":
    "Wybierz, jaki język używać do wiadomości generowanych przez sztuczną inteligencję:",
  "settings.display.preview.title": "Podgląd",
  "settings.display.presets.title": "Presety wyświetlania",
  "settings.display.presets.description":
    "Zmienia poniższe opcje wyświetlania, a nie uprawnienia. Zapisz, aby zastosować.",
  "settings.display.preview.model": "Model przykładowy",
  "settings.display.preview.prompt": "Usuń nadmiarowe spacje z powitania i sprawdź testy.",
  "settings.display.preview.reasoning":
    "**Sprawdź powitanie.** Funkcja powinna zwracać to samo powitanie dla zwykłej nazwy i nazwy z nadmiarowymi spacjami na obu końcach. Zachowam istniejącą sygnaturę funkcji i format powitania, a zmienię tylko sposób, w jaki nazwa trafia do zwracanego ciągu.\n\nW przypadku danych wejściowych takich jak `  Ada  ` niechciane spacje należą do danych wejściowych, a nie do szablonu powitania. Przycięcie gotowego powitania pozostawiłoby spacje obok nazwy. Operacja przycinania musi więc nastąpić przed wstawieniem nazwy.\n\nSprawdzę dokumentację ciągów, aby potwierdzić, że `trim()` usuwa białe znaki z obu końców i zwraca nowy ciąg. Powinna pozostawić oryginalne dane wejściowe bez zmian. Do tej zmiany nie jest potrzebne wyrażenie regularne, dodatkowa zależność ani osobna funkcja pomocnicza.\n\nSpacje wewnątrz nazwy muszą pozostać nienaruszone. Nazwa taka jak `Ada Lovelace` nie powinna stać się `AdaLovelace`, a wielkość liter nie powinna się zmieniać. Puste dane wejściowe lub dane zawierające tylko spacje nie wymagają nowego powitania zastępczego w ramach tej ukierunkowanej poprawki.\n\nZmiana może pozostać w wyrażeniu zwracającym dzięki użyciu `name.trim()` tam, gdzie szablon obecnie używa `name`. Zachowam otaczającą interpunkcję i celową spację po powitaniu. Dzięki temu diff pozostaje mały, a zachowanie łatwe do sprawdzenia.\n\nNa koniec uruchomię `bun test greeting.test.ts` i sprawdzę oba wyniki. Przypadek z uzupełnioną nazwą powinien potwierdzić, że nadmiarowe spacje są usuwane, a przypadek ze zwykłą nazwą chroni istniejące dane wyjściowe. Zmianę i wyniki testów zgłoszę dopiero po zakończeniu polecenia.",
  "settings.display.preview.shell": "Sprawdź test powitania",
  "settings.display.preview.shellOutput":
    "bun test greeting.test.ts\n\n[pass] usuwa nadmiarowe spacje\n[pass] zachowuje zwykłą nazwę\n\n2 testy zaliczone",
  "settings.display.preview.query": "Przycinanie ciągów",
  "settings.display.preview.result": "trim() usuwa spacje z obu końców ciągu.",
  "settings.display.preview.answer": "Zaktualizowano powitanie, aby usuwało nadmiarowe spacje. Oba testy przechodzą.",
  "settings.display.username.title": "Nazwa użytkownika",
  "settings.display.username.description": "Niestandardowa nazwa użytkownika w rozmowach",
  "settings.display.fontSize.title": "Rozmiar czcionki",
  "settings.display.fontSize.description": "Dostosuj rozmiar czcionki webview UI aks_copilot niezależnie od VS Code.",
  "settings.display.reasoningDisplay.title": "Bloki rozumowania",
  "settings.display.reasoningDisplay.description":
    "Wybierz, jak zaczynają się bloki rozumowania. Rozwinięte pokazuje pełny tekst, Podgląd ogranicza go do krótkiego przewijanego podglądu, a Nagłówek pokazuje tylko tytuł i wskaźnik strumieniowania, dopóki go nie otworzysz.",
  "settings.display.reasoningDisplay.expanded": "Rozwinięte",
  "settings.display.reasoningDisplay.preview": "Podgląd",
  "settings.display.reasoningDisplay.headline": "Nagłówek",
  "settings.display.shiftTabCycle.title": "Przełączaj wysiłek rozumowania za pomocą Shift+Tab",
  "settings.display.shiftTabCycle.description":
    "Naciśnij Shift+Tab w polu wprowadzania promptu, aby przełączyć się na następny poziom wysiłku rozumowania. Wyłącz tę opcję, aby zachować Shift+Tab do nawigacji fokusem za pomocą klawiatury.",
  "settings.display.terminalCommand.title": "Bloki poleceń terminala",
  "settings.display.terminalCommand.description":
    "Wybierz, czy bloki poleceń terminala mają być początkowo rozwinięte czy zwinięte.",
  "settings.display.terminalCommand.expanded": "Rozwinięte",
  "settings.display.terminalCommand.collapsed": "Zwinięte",
  "settings.display.codeEdit.title": "Bloki edycji kodu",
  "settings.display.codeEdit.description":
    "Wybierz, czy bloki edycji kodu i podglądy różnic mają być początkowo rozwinięte czy zwinięte.",
  "settings.display.codeEdit.expanded": "Rozwinięte",
  "settings.display.codeEdit.collapsed": "Zwinięte",
  "settings.display.mcpTool.title": "Bloki narzędzi MCP i ogólnych",
  "settings.display.mcpTool.description":
    "Wybierz, czy bloki narzędzi MCP i ogólnych mają być początkowo rozwinięte czy zwinięte.",
  "settings.display.mcpTool.expanded": "Rozwinięte",
  "settings.display.mcpTool.collapsed": "Zwinięte",
  "settings.display.tokenThroughput.title": "Pokaż przepustowość tokenów",
  "settings.display.tokenThroughput.description":
    "Wyświetlaj szybkość generowania tekstu (tokens/sec) w najnowszej wiadomości asystenta i nagłówku zadania. Domyślnie jest wyświetlana; wyłącz to ustawienie, aby w razie potrzeby ją ukryć.",
  "settings.display.autoApprovalReason.title": "Pokaż powód automatycznego zatwierdzenia",
  "settings.display.autoApprovalReason.description":
    "Pokazuje, dlaczego wywołanie narzędzia zostało automatycznie zatwierdzone, na przykład pasująca reguła uprawnień lub wartość domyślna agenta.",
  "chat.throughput.tooltip":
    "Average {{speed}} tokens/s for this turn. Includes output and reasoning tokens; excludes tool execution and waiting time.",
  "chat.throughput.tooltip.missing": "Throughput metrics unavailable for this turn.",
  "settings.providers.defaultModel.title": "Domyślny model",
  "settings.providers.defaultModel.description": "Główny model do rozmów",
  "settings.providers.smallModel.title": "Mały model",
  "settings.providers.smallModel.description":
    "Lekki model do generowania tytułów, wiadomości commitów, ulepszania zapytań i innych szybkich zadań",
  "settings.providers.disabled": "Wyłączeni dostawcy",
  "settings.providers.disabled.description": "Dostawcy do ukrycia z listy",
  "settings.providers.disabled.enable": "Włącz",
  "settings.providers.notSet": "Nie ustawiono (użyj domyślnego serwera)",
  "dialog.model.notSet": "Nie ustawiono",
  "profile.personalAccount": "Konto osobiste",
  "profile.switchingAccount": "Przełączanie konta…",
  // Agent Manager strings live in webview-ui/agent-manager/i18n/pl.ts

  "question.summary": "{{n}} z {{total}} pytań",
  "common.review": "Przejrzyj",
  "settings.aboutaks-copilot.rooImport.description": "Importuj historię rozmów z instalacji Roo Code.",
  "settings.aboutaks-copilot.rooImport.button": "Importuj sesje z Roo Code",
  "migration.roo.button": "Importuj sesje",
  "migration.roo.empty": "Nie znaleziono sesji Roo Code.",
  "migration.migrate.selectLabel": "Wybierz, co zmigrować",
  "migration.migrate.chatHistory": "Sesje czatu i historia",
  // Migrate — completion
  "migration.complete.summary": "Pomyślnie zmigrowano {{success}} z {{total}} elementów.",
  "migration.complete.done": "Gotowe",
  "migration.migrate.sessionsDetected": "Wykryto {{count}} sesji",
  "migration.error.continue": "Kontynuuj",
  "migration.sessionSummary.title": "Podsumowanie:",
  "migration.sessionSummary.copy": "Kopiuj raport",
  "migration.sessionSummary.toast.copied": "Skopiowano raport",
  "migration.sessionSummary.successful": "Udane",
  "migration.sessionSummary.skipped": "Pominięte",
  "migration.sessionSummary.alreadyMigrated": "Już zmigrowane",
  "migration.sessionSummary.errored": "Z błędem",
  "migration.sessionSummary.none": "Brak",
  "migration.forceReimport.title": "Wymuś ponowny import",
  "migration.forceReimport.description":
    "Ponowny import {{target}} spowoduje ich nadpisanie i usunięcie wszystkich nowych wiadomości już utworzonych w tych sesjach.",
  "migration.forceReimport.target.one": "tej sesji",
  "migration.forceReimport.target.many": "tych {{count}} sesji",
  "migration.forceReimport.button": "Wymuś ponowny import",
  "migration.forceReimport.all": "Zaimportuj ponownie wszystko",
  "migration.forceReimport.proceed": "Kontynuuj",
  "migration.forceReimport.toast.started": "Rozpoczęto wymuszony ponowny import",
  "migration.running.title": "Migracja w toku",
  "migration.running.description.line1": "Zaraz zakończysz, podczas gdy część sesji wciąż się migruje.",
  "migration.running.description.line2": "Jeśli wyjdziesz teraz, niektóre sesje mogą pozostać niekompletne.",
  "migration.running.stay": "Zostań",
  "migration.running.proceed": "Kontynuuj",
  "migration.sessionProgress.preparing": "Przygotowywanie sesji",
  "migration.sessionProgress.storing": "Zapisywanie sesji",
  "migration.sessionProgress.skipped": "Sesja pominięta",
  "migration.sessionProgress.header": "Migracja {{current}} z {{total}}",
  "migration.sessionFormat.unknownDate": "Nieznana data",
  "migration.sessionFormat.unknown": "Nieznane",
  "migration.sessionFormat.unknownError": "Nieznany błąd",
  "error.details.show": "Szczegóły",
  "task.todos.progress": "{{done}}/{{total}} zadań ukończono",
  "task.todos.allDone": "{{count}} zadań ukończono",
  "task.backgroundAgents.running.one": "1 agent w tle",
  "task.backgroundAgents.running.many": "{{count}} agentów w tle",
  "task.backgroundAgents.more": "+{{count}} więcej",
  "task.backgroundAgents.open": "Otwórz agenta w tle",
  "task.backgroundAgents.openAll": "Otwórz wszystkich agentów w tle",
  "task.backgroundAgents.cancel": "Zatrzymaj",
  "task.backgroundAgents.continueInBackground": "Kontynuuj w tle",
  "task.backgroundAgents.waiting": "Agent w tle potrzebuje danych wejściowych",
  "task.backgroundAgents.needsInput": "Wymagane dane wejściowe",
  "task.backgroundAgents.dismiss": "Odrzuć",
  "task.backgroundAgents.clearFinished": "Wyczyść ukończone",
  "task.backgroundAgents.summary": "{{running}} z {{total}} agentów w tle działa",
  "task.backgroundAgents.status.running": "Działa",
  "task.backgroundAgents.status.completed": "Ukończono",
  "task.backgroundAgents.status.cancelled": "Anulowano",
  "task.backgroundAgents.status.error": "Błąd",
  "task.backgroundAgents.untitled": "Agent w tle",
  "task.backgroundAgents.stopAll": "Zatrzymaj wszystkich ({{count}})",
}
