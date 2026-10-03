// aks-copilot i18n chunk for pl (3/3)
export const part02 = {
  "agentManager.orphans.summaryCount": "{{count}} pozostały(ch) folder(ów) worktree",
  "agentManager.orphans.summarySize": "{{count}} pozostały(ch) folder(ów) worktree · {{size}}",
  "agentManager.orphans.calculating": "obliczanie rozmiaru…",
  "agentManager.orphans.sizeUnknown": "nieznany",
  "agentManager.orphans.dialogTitle": "Pozostałe foldery worktree",
  "agentManager.orphans.helpIntro":
    "aks_copilot przechowuje każdy tworzony worktree w folderze .kilo/worktrees tego repozytorium. Poniższe foldery znajdują się w tym folderze, ale git nie wymienia żadnego z nich jako worktree, więc nic już ich nie używa.",
  "agentManager.orphans.helpCheckout":
    "Folder oznaczony jako zawierający checkout git nadal ma w środku wpis .git i może zawierać zmiany bez commita. Takie foldery pozostają niezaznaczone, więc otwórz jeden z nich i sprawdź go, zanim go usuniesz.",
  "agentManager.orphans.helpCauses":
    "Pozostałości zwykle wynikają z przerwanego usuwania, worktree usuniętego poza aks_copilot albo narzędzia, które zapisało coś w folderze po jego usunięciu. Usuwanie, które nadal trwa, nie jest tu wymieniane.",
  "agentManager.orphans.helpDelete":
    "Usunięcie trwale usuwa wybrane foldery z dysku, bez przenoszenia ich do Kosza. Żadna gałąź ani żaden aktywny worktree nie zostaje zmieniony. Rozmiary pokazują, ile miejsca każdy folder zajmuje na dysku w tej chwili.",
  "agentManager.orphans.helpMore": "Pokaż więcej",
  "agentManager.orphans.helpLess": "Pokaż mniej",
  "agentManager.orphans.columnPath": "Ścieżka",
  "agentManager.orphans.columnSize": "Rozmiar",
  "agentManager.orphans.columnContents": "Zawartość",
  "agentManager.orphans.checkoutWarning": "zawiera checkout git",
  "agentManager.orphans.footerSelected": "wybrano {{count}} · {{size}}",
  "agentManager.orphans.footerCheckouts": "{{count}} wciąż zawiera checkout git",
  "agentManager.orphans.reveal": "Pokaż w systemie",
  "agentManager.orphans.revealMac": "Pokaż w Finderze",
  "agentManager.orphans.revealWindows": "Pokaż w Eksploratorze",
  "agentManager.orphans.revealLinux": "Pokaż w Menedżerze plików",
  "agentManager.orphans.deleteButton": "Usuń {{count}} folderów ({{size}})",
  "agentManager.orphans.cancel": "Anuluj",
  "agentManager.error.title": "Błąd Agent Managera",
}
