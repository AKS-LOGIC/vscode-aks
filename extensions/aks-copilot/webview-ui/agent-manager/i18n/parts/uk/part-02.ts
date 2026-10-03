// aks-copilot i18n chunk for uk (3/3)
export const part02 = {
  "agentManager.worktree.health.unavailableNote":
    "Git або GitHub CLI не відповів вчасно. Опитування цього worktree припинено й буде повторено.",
  "agentManager.worktree.restore": "Відновити worktree",
  "agentManager.worktree.removeKeepSessions": "Видалити, зберігши сеанси",
  "agentManager.orphans.resolve": "Вирішити…",
  "agentManager.orphans.summaryCount": "{{count}} залишених тек worktree",
  "agentManager.orphans.summarySize": "{{count}} залишених тек worktree · {{size}}",
  "agentManager.orphans.calculating": "обчислення розміру…",
  "agentManager.orphans.sizeUnknown": "невідомо",
  "agentManager.orphans.dialogTitle": "Залишені теки worktree",
  "agentManager.orphans.helpIntro":
    "aks_copilot зберігає всі створені worktree у теці .kilo/worktrees цього репозиторію. Теки нижче містяться в цій теці, але git не вважає жодну з них worktree, тому ними більше ніщо не користується.",
  "agentManager.orphans.helpCheckout":
    "Тека, позначена як така, що містить робочу копію git, усе ще має всередині запис .git і може зберігати незакомічену роботу. Такі теки лишаються невибраними, тому відкрийте одну з них і перевірте перед видаленням.",
  "agentManager.orphans.helpCauses":
    "Залишки зазвичай з'являються через перерване видалення, worktree, видалений поза aks_copilot, або інструмент, який записав дані до теки після її видалення. Видалення, які ще тривають, тут не показуються.",
  "agentManager.orphans.helpDelete":
    "Видалення остаточно вилучає вибрані теки з диска, не переміщуючи їх до Кошика. Жодна гілка й жоден активний worktree не змінюються. Розміри показують, скільки місця кожна тека займає на диску зараз.",
  "agentManager.orphans.helpMore": "Показати більше",
  "agentManager.orphans.helpLess": "Показати менше",
  "agentManager.orphans.columnPath": "Шлях",
  "agentManager.orphans.columnSize": "Розмір",
  "agentManager.orphans.columnContents": "Зміст",
  "agentManager.orphans.checkoutWarning": "містить робочу копію git",
  "agentManager.orphans.footerSelected": "{{count}} вибрано · {{size}}",
  "agentManager.orphans.footerCheckouts": "{{count}} досі містять робочу копію git",
  "agentManager.orphans.reveal": "Показати в ОС",
  "agentManager.orphans.revealMac": "Показати у Finder",
  "agentManager.orphans.revealWindows": "Показати в провіднику",
  "agentManager.orphans.revealLinux": "Показати у файловому менеджері",
  "agentManager.orphans.deleteButton": "Видалити {{count}} тек ({{size}})",
  "agentManager.orphans.cancel": "Скасувати",
  "agentManager.error.title": "Помилка Agent Manager",
}
