// aks-copilot i18n chunk for ru (3/3)
export const part02 = {
  "agentManager.worktree.removeKeepSessions": "Удалить, сохранив сессии",
  "agentManager.orphans.resolve": "Решить…",
  "agentManager.orphans.summaryCount": "{{count}} оставшихся папок worktree",
  "agentManager.orphans.summarySize": "{{count}} оставшихся папок worktree · {{size}}",
  "agentManager.orphans.calculating": "вычисление размера…",
  "agentManager.orphans.sizeUnknown": "неизвестно",
  "agentManager.orphans.dialogTitle": "Оставшиеся папки worktree",
  "agentManager.orphans.helpIntro":
    "aks_copilot хранит все создаваемые worktree в папке .kilo/worktrees этого репозитория. Папки ниже находятся в этой папке, но git не считает ни одну из них worktree, поэтому они больше не используются.",
  "agentManager.orphans.helpCheckout":
    "Папка, помеченная как содержащая рабочую копию git, всё ещё содержит запись .git и может хранить незакоммиченную работу. Такие папки остаются невыбранными, поэтому откройте одну из них и проверьте её перед удалением.",
  "agentManager.orphans.helpCauses":
    "Остатки обычно появляются из-за прерванного удаления, worktree, удалённого вне aks_copilot, или инструмента, который записал данные в папку после её удаления. Удаления, которые ещё выполняются, здесь не показываются.",
  "agentManager.orphans.helpDelete":
    "Удаление безвозвратно убирает выбранные папки с диска, минуя Корзину. Ни одна ветка и ни один активный worktree не затрагиваются. Размеры показывают, сколько места каждая папка занимает на диске сейчас.",
  "agentManager.orphans.helpMore": "Показать ещё",
  "agentManager.orphans.helpLess": "Показать меньше",
  "agentManager.orphans.columnPath": "Путь",
  "agentManager.orphans.columnSize": "Размер",
  "agentManager.orphans.columnContents": "Содержимое",
  "agentManager.orphans.checkoutWarning": "содержит рабочую копию git",
  "agentManager.orphans.footerSelected": "{{count}} выбрано · {{size}}",
  "agentManager.orphans.footerCheckouts": "{{count}} всё ещё содержат рабочую копию git",
  "agentManager.orphans.reveal": "Показать в ОС",
  "agentManager.orphans.revealMac": "Показать в Finder",
  "agentManager.orphans.revealWindows": "Показать в проводнике",
  "agentManager.orphans.revealLinux": "Показать в файловом менеджере",
  "agentManager.orphans.deleteButton": "Удалить {{count}} папок ({{size}})",
  "agentManager.orphans.cancel": "Отмена",
  "agentManager.error.title": "Ошибка Agent Manager",
}
