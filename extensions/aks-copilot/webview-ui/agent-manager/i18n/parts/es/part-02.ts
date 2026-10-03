// aks-copilot i18n chunk for es (3/3)
export const part02 = {
  "agentManager.worktree.health.unregistered": "No es un worktree de git",
  "agentManager.worktree.health.unregisteredNote":
    "La carpeta existe, pero git ya no la rastrea como worktree. No se puede leer su estado.",
  "agentManager.worktree.health.unavailable": "Estado no disponible",
  "agentManager.worktree.health.unavailableNote":
    "Git o GitHub CLI no respondió a tiempo. El sondeo de este worktree está en pausa y se reintentará.",
  "agentManager.worktree.restore": "Restaurar worktree",
  "agentManager.worktree.removeKeepSessions": "Eliminar y conservar sesiones",
  "agentManager.orphans.resolve": "Resolver…",
  "agentManager.orphans.summaryCount": "{{count}} carpeta(s) de worktree sobrante(s)",
  "agentManager.orphans.summarySize": "{{count}} carpeta(s) de worktree sobrante(s) · {{size}}",
  "agentManager.orphans.calculating": "calculando el tamaño…",
  "agentManager.orphans.sizeUnknown": "desconocido",
  "agentManager.orphans.dialogTitle": "Carpetas de worktree sobrantes",
  "agentManager.orphans.helpIntro":
    "aks_copilot guarda cada worktree que crea dentro de la carpeta .kilo/worktrees de este repositorio. Las carpetas siguientes están en esa carpeta, pero git no incluye ninguna de ellas como worktree, así que ya no se usan.",
  "agentManager.orphans.helpCheckout":
    "Una carpeta marcada como que contiene un checkout de git todavía tiene una entrada .git en su interior y puede guardar trabajo sin confirmar. Esas carpetas quedan sin seleccionar, así que abre una y revísala antes de eliminarla.",
  "agentManager.orphans.helpCauses":
    "Los restos suelen provenir de una eliminación que se interrumpió, de un worktree eliminado fuera de aks_copilot o de una herramienta que escribió en la carpeta después de que se eliminara. Las eliminaciones que aún están en curso no aparecen aquí.",
  "agentManager.orphans.helpDelete":
    "Al eliminar, las carpetas seleccionadas se borran del disco de forma definitiva, sin pasar por la Papelera. No se toca ninguna rama ni ningún worktree activo. Los tamaños son el espacio que cada carpeta ocupa en el disco ahora mismo.",
  "agentManager.orphans.helpMore": "Mostrar más",
  "agentManager.orphans.helpLess": "Mostrar menos",
  "agentManager.orphans.columnPath": "Ruta",
  "agentManager.orphans.columnSize": "Tamaño",
  "agentManager.orphans.columnContents": "Contenido",
  "agentManager.orphans.checkoutWarning": "contiene un checkout de git",
  "agentManager.orphans.footerSelected": "{{count}} seleccionada(s) · {{size}}",
  "agentManager.orphans.footerCheckouts": "{{count}} aún contienen un checkout de git",
  "agentManager.orphans.reveal": "Mostrar en el sistema",
  "agentManager.orphans.revealMac": "Mostrar en Finder",
  "agentManager.orphans.revealWindows": "Mostrar en el Explorador",
  "agentManager.orphans.revealLinux": "Mostrar en Archivos",
  "agentManager.orphans.deleteButton": "Eliminar {{count}} carpetas ({{size}})",
  "agentManager.orphans.cancel": "Cancelar",
  "agentManager.error.title": "Error de Agent Manager",
}
