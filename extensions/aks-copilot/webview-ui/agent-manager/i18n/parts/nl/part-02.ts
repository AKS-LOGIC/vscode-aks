// aks-copilot i18n chunk for nl (3/3)
export const part02 = {
  "agentManager.worktree.health.unavailableNote":
    "Git of GitHub CLI antwoordde niet op tijd. Het pollen van deze worktree is gepauzeerd en wordt opnieuw geprobeerd.",
  "agentManager.worktree.restore": "Worktree herstellen",
  "agentManager.worktree.removeKeepSessions": "Verwijderen, sessies behouden",
  "agentManager.orphans.resolve": "Oplossen…",
  "agentManager.orphans.summaryCount": "{{count}} achtergebleven worktree-map(pen)",
  "agentManager.orphans.summarySize": "{{count}} achtergebleven worktree-map(pen) · {{size}}",
  "agentManager.orphans.calculating": "grootte berekenen…",
  "agentManager.orphans.sizeUnknown": "onbekend",
  "agentManager.orphans.dialogTitle": "Achtergebleven worktree-mappen",
  "agentManager.orphans.helpIntro":
    "aks_copilot bewaart elke worktree die het aanmaakt in de map .kilo/worktrees van deze repository. De mappen hieronder staan in die map, maar git vermeldt er geen enkele als worktree, dus niets gebruikt ze nog.",
  "agentManager.orphans.helpCheckout":
    "Een map die is gemarkeerd als map met een git-checkout heeft nog een .git-item erin en kan werk bevatten dat niet is gecommit. Die mappen blijven niet geselecteerd, dus open er een en controleer die voordat je hem verwijdert.",
  "agentManager.orphans.helpCauses":
    "Restanten komen meestal van een verwijdering die is afgebroken, een worktree die buiten aks_copilot is verwijderd of een tool die na het verwijderen nog in de map heeft geschreven. Verwijderingen die nog bezig zijn, staan hier niet.",
  "agentManager.orphans.helpDelete":
    "Verwijderen haalt de geselecteerde mappen definitief van de schijf, zonder via de Prullenbak te gaan. Er wordt geen branch en geen actieve worktree aangeraakt. De groottes zijn de ruimte die elke map op dit moment op de schijf inneemt.",
  "agentManager.orphans.helpMore": "Meer weergeven",
  "agentManager.orphans.helpLess": "Minder weergeven",
  "agentManager.orphans.columnPath": "Pad",
  "agentManager.orphans.columnSize": "Grootte",
  "agentManager.orphans.columnContents": "Inhoud",
  "agentManager.orphans.checkoutWarning": "bevat een git-checkout",
  "agentManager.orphans.footerSelected": "{{count}} geselecteerd · {{size}}",
  "agentManager.orphans.footerCheckouts": "{{count}} bevatten nog een git-checkout",
  "agentManager.orphans.reveal": "Weergeven in besturingssysteem",
  "agentManager.orphans.revealMac": "Weergeven in Finder",
  "agentManager.orphans.revealWindows": "Weergeven in Verkenner",
  "agentManager.orphans.revealLinux": "Weergeven in Bestanden",
  "agentManager.orphans.deleteButton": "{{count}} mappen verwijderen ({{size}})",
  "agentManager.orphans.cancel": "Annuleren",
  "agentManager.error.title": "Agent Manager-fout",
}
