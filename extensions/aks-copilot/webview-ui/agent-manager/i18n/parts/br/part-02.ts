// aks-copilot i18n chunk for br (3/3)
export const part02 = {
  "agentManager.worktree.health.unavailableNote":
    "O Git ou o GitHub CLI não respondeu em tempo. A consulta deste worktree está pausada e será repetida.",
  "agentManager.worktree.restore": "Restaurar worktree",
  "agentManager.worktree.removeKeepSessions": "Remover e manter sessões",
  "agentManager.orphans.resolve": "Resolver…",
  "agentManager.orphans.summaryCount": "{{count}} pasta(s) de worktree remanescente(s)",
  "agentManager.orphans.summarySize": "{{count}} pasta(s) de worktree remanescente(s) · {{size}}",
  "agentManager.orphans.calculating": "calculando o tamanho…",
  "agentManager.orphans.sizeUnknown": "desconhecido",
  "agentManager.orphans.dialogTitle": "Pastas de worktree remanescentes",
  "agentManager.orphans.helpIntro":
    "O aks_copilot mantém cada worktree que cria dentro da pasta .kilo/worktrees deste repositório. As pastas abaixo estão nessa pasta, mas o git não lista nenhuma delas como worktree, portanto nada mais as usa.",
  "agentManager.orphans.helpCheckout":
    "Uma pasta sinalizada como contendo um checkout do git ainda tem uma entrada .git dentro dela e pode guardar trabalho sem commit. Essas pastas ficam desmarcadas, então abra uma e verifique-a antes de excluí-la.",
  "agentManager.orphans.helpCauses":
    "As pastas remanescentes geralmente vêm de uma exclusão interrompida, de um worktree removido fora do aks_copilot ou de uma ferramenta que gravou na pasta depois que ela foi removida. Exclusões que ainda estão em andamento não aparecem aqui.",
  "agentManager.orphans.helpDelete":
    "A exclusão remove as pastas selecionadas do disco definitivamente, sem passar pela Lixeira. Nenhuma branch e nenhum worktree ativo é afetado. Os tamanhos são o espaço que cada pasta ocupa no disco neste momento.",
  "agentManager.orphans.helpMore": "Mostrar mais",
  "agentManager.orphans.helpLess": "Mostrar menos",
  "agentManager.orphans.columnPath": "Caminho",
  "agentManager.orphans.columnSize": "Tamanho",
  "agentManager.orphans.columnContents": "Conteúdo",
  "agentManager.orphans.checkoutWarning": "contém um checkout do git",
  "agentManager.orphans.footerSelected": "{{count}} selecionada(s) · {{size}}",
  "agentManager.orphans.footerCheckouts": "{{count}} ainda contêm um checkout do git",
  "agentManager.orphans.reveal": "Mostrar no sistema",
  "agentManager.orphans.revealMac": "Mostrar no Finder",
  "agentManager.orphans.revealWindows": "Mostrar no Explorador",
  "agentManager.orphans.revealLinux": "Mostrar nos Arquivos",
  "agentManager.orphans.deleteButton": "Excluir {{count}} pastas ({{size}})",
  "agentManager.orphans.cancel": "Cancelar",
  "agentManager.error.title": "Erro do Agent Manager",
}
