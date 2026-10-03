// aks-copilot i18n chunk for br (6).

export const part05 = {
  "settings.autocomplete.autoTrigger.title": "Ativar completamento automático inline",
  "settings.autocomplete.autoTrigger.description":
    "Mostrar automaticamente sugestões de completamento inline ao digitar",
  "settings.autocomplete.smartKeybinding.title": "Ativar atalho inteligente de tarefa inline",
  "settings.autocomplete.smartKeybinding.description": "Usar um atalho inteligente para acionar tarefas inline",
  "settings.autocomplete.chatAutocomplete.title": "Ativar autocompletar do chat",
  "settings.autocomplete.chatAutocomplete.description": "Mostrar sugestões de autocompletar no campo de chat",
  "settings.autocomplete.modelsHint":
    "Para escolher qual modelo é usado para autocompletar, veja as configurações de Modelos.",
  "settings.notifications.sounds": "Sons",
  "settings.notifications.enable.title": "Ativar notificações sonoras",
  "settings.notifications.enable.description":
    "Reproduzir sons quando as sessões forem concluídas, ocorrer um erro ou sua interação for necessária",
  "settings.notifications.workbench.title": "Ativar notificações do VS Code",
  "settings.notifications.workbench.description":
    "Mostrar notificações do VS Code quando o aks_copilot concluir uma tarefa ou precisar da sua interação",
  "settings.notifications.os.title": "Ativar notificações do sistema operacional",
  "settings.notifications.os.description":
    "Mostrar alertas nativos de notificação do sistema operacional quando o aks_copilot concluir uma tarefa ou precisar da sua interação enquanto o VS Code não estiver ativo.",
  "settings.notifications.testSound": "Testar",
  "settings.notifications.testOS": "Testar",
  "settings.notifications.testOS.testing": "Enviando notificação de teste…",
  "settings.notifications.testOS.success": "Notificação de teste enviada.",
  "settings.notifications.testOS.error": "Falha ao enviar a notificação de teste",
  "settings.notifications.sound.default": "Padrão",
  "settings.notifications.sound.system": "Sistema",
  "settings.notifications.sound.description":
    "A opção padrão usa sons diferentes para conclusão, interação e erros. As outras opções usam um único som para todos os eventos.",
  "settings.experimental.share.title": "Modo de compartilhamento",
  "settings.experimental.share.description": "Comportamento do compartilhamento de sessão",
  "settings.experimental.share.manual": "Manual",
  "settings.experimental.share.auto": "Automático",
  "settings.experimental.share.disabled": "Desativado",
  "settings.experimental.formatter.title": "Formatador",
  "settings.experimental.formatter.description": "Ativar formatador automático de código",
  "settings.experimental.lsp.title": "LSP",
  "settings.experimental.lsp.description": "Ativar integração do protocolo de servidor de linguagem",
  "settings.experimental.batch.title": "Ferramenta em lote",
  "settings.experimental.batch.description": "Ativar processamento em lote de chamadas de ferramentas",
  "settings.experimental.imageGeneration.title": "Geração de imagens",
  "settings.experimental.imageGeneration.description": "Ativar geração de imagens por IA",
  "settings.agentBehaviour.sharedAgentBoard.title": "aks_copilot Swarm",
  "settings.agentBehaviour.sharedAgentBoard.description":
    "Compartilhe um quadro entre uma sessão principal e seus subagentes de tarefas, incluindo subagentes aninhados. Use-o para tentativas de solução em paralelo ou trabalhos complementares, não para todas as tarefas.",
  "settings.experimental.imageGenerationModel.title": "Modelo de imagem",
  "settings.experimental.imageGenerationModel.description": "Modelo de geração de imagens",
  "settings.experimental.imageGenerationModel.placeholder": "Padrão (Auto Router)",
  "settings.models.speechToTextModel.customDescription":
    "ID do modelo enviado ao seu endpoint de transcrição próprio, por exemplo whisper-1.",
  "settings.models.speechToTextModel.customPlaceholder": "whisper-1",
  "settings.models.speechToTextBaseUrl.title": "URL base de fala para texto",
  "settings.models.speechToTextBaseUrl.description":
    "Use uma API de transcrição compatível com OpenAI em vez do aks_copilot Gateway. Os modelos são lidos de /models e o áudio é enviado para /audio/transcriptions. Deixe vazio para usar o aks_copilot Gateway.",
  "settings.models.speechToTextBaseUrl.placeholder": "https://api.openai.com/v1",
  "settings.models.speechToTextApiKey.title": "Chave de API de fala para texto",
  "settings.models.speechToTextApiKey.description":
    "Token bearer enviado para a URL base de transcrição própria. Armazenado no seu arquivo de configuração do aks_copilot.",
  "settings.models.speechToTextApiKey.placeholder": "sk-...",
  "settings.models.speechToText.disabledDescription":
    "Ative e faça login no provedor aks_copilot para usar o Speech to Text, ou defina abaixo uma URL base de transcrição própria.",
  "settings.models.speechToText.remoteDescription":
    "A entrada de voz não está disponível em janelas remotas. Abra o aks_copilot em uma janela local para usar o microfone.",
  "settings.models.speechToTextModel.title": "Modelo de fala para texto",
  "settings.models.speechToTextModel.description":
    "Escolha o modelo de transcrição do aks_copilot Gateway para entrada de voz.",
  "settings.experimental.nativeNotebookTools.title": "Ferramentas nativas de notebook",
  "settings.experimental.nativeNotebookTools.description":
    "Ativar ferramentas experimentais para ler, editar e executar notebooks do VS Code",
  "settings.experimental.continueOnDeny.title": "Continuar ao negar",
  "settings.experimental.continueOnDeny.description": "Continuar o loop do agente quando uma permissão é negada",
  "settings.sandboxing.title": "Isolamento em sandbox",
  "settings.sandboxing.network.title": "Restringir acesso à rede",
  "settings.sandboxing.network.description":
    "Bloqueia o acesso direto de saída de comandos originados pelo modelo e ferramentas HTTP. As ferramentas MCP locais e remotas ficam indisponíveis enquanto a restrição estiver ativa. O tráfego do provedor e os hooks de plugins confiáveis permanecem fora desta restrição.",
  "settings.sandboxing.allowedHosts.title": "Destinos de rede permitidos",
  "settings.sandboxing.allowedHosts.description":
    "Destinos de host e porta DNS para o tráfego de proxy HTTP e HTTPS em sandbox. GitHub CLI e HTTPS Git geralmente precisam de github.com:443 e api.github.com:443.",
  "settings.sandboxing.writablePaths.title": "Caminhos graváveis adicionais",
  "settings.sandboxing.writablePaths.description":
    "Caminhos adicionais do sistema de arquivos onde o sandbox permite gravação (por exemplo, /tmp, /var/log). Eles são mesclados com os caminhos graváveis padrão quando o sandbox está ativo.",
  "settings.experimental.multiProject.title": "Agent Manager Multi-Projeto",
  "settings.experimental.claudeMigration.title": "Migração do Claude Code",
  "settings.experimental.claudeMigration.description":
    "Importe uma vez instruções globais CLAUDE.md compatíveis, habilidades simples e definições MCP desativadas. Os arquivos originais do Claude permanecem inalterados; reinicie o backend após ativar.",
  "settings.experimental.multiProject.description":
    "Ativar gerenciamento de sessões e worktrees em múltiplos repositórios no Agent Manager. O repositório do workspace atual é sempre o projeto padrão.",
  "settings.experimental.mcpTimeout.title": "Tempo limite MCP (ms)",
  "settings.experimental.mcpTimeout.description": "Tempo limite para solicitações do servidor MCP em milissegundos",
  "settings.experimental.remote.title": "Controle Remote",
  "settings.experimental.remote.description":
    "Habilite o controle Remote de sessões via aks_copilot Cloud. Isso também afetará as CLIs nesta máquina.",
  "settings.experimental.remote.current": "Estado atual:",
  "settings.experimental.remote.startup": "Ativar automaticamente na inicialização:",
  "settings.experimental.remote.active": "Ativo",
  "settings.experimental.remote.inactive": "Inativo",
  "settings.experimental.remote.hint": "Use /remote no chat para alternar",
  "settings.experimental.toolToggles": "Alternadores de ferramentas",
  "settings.agentBehaviour.defaultAgent.title": "Agente padrão",
  "settings.agentBehaviour.defaultAgent.description": "Agente a usar quando nenhum é especificado",
  "settings.agentBehaviour.availableAgents": "Agentes Disponíveis",
  "settings.agentBehaviour.modelOverride.title": "Substituição de modelo",
  "settings.agentBehaviour.modelOverride.description": "Substituir o modelo padrão para este agente",
  "settings.agentBehaviour.variantOverride.title": "Substituição de variante",
  "settings.agentBehaviour.variantOverride.description": "Substituir a variante do modelo para este agente",
  "settings.agentBehaviour.temperature.title": "Temperatura",
  "settings.agentBehaviour.temperature.description":
    "Controla o grau de aleatoriedade das respostas da IA (0–2). Valores mais baixos (por exemplo, 0.2) produzem resultados focados e consistentes. Valores mais altos (por exemplo, 1.0) produzem respostas mais variadas e criativas. Deixe em branco para usar o padrão do modelo.",
  "settings.agentBehaviour.topP.title": "Top P",
  "settings.agentBehaviour.topP.description":
    "Limite da amostragem nucleus (0–1). Restringe as opções de tokens ao menor conjunto cuja probabilidade acumulada atinge P. Valores mais baixos tornam o resultado mais focado; valores mais altos permitem maior diversidade. Deixe em branco para usar o padrão do modelo.",
  "settings.agentBehaviour.maxSteps.title": "Passos máximos",
  "settings.agentBehaviour.maxSteps.description":
    "Número máximo de etapas do agente. Ao atingir o limite, o agente é instruído a parar de usar ferramentas e fornecer uma resposta final. Aumente para tarefas complexas com várias etapas; reduza para manter as respostas mais curtas e previsíveis.",
  "settings.agentBehaviour.hidden.title": "Oculto",
  "settings.agentBehaviour.hidden.description": "Ocultar este agente do seletor de modos na entrada do chat",
  "settings.agentBehaviour.disable.title": "Desativado",
  "settings.agentBehaviour.disable.description":
    "Desativar completamente este agente — ele não aparecerá em nenhum lugar",
  "settings.agentBehaviour.badge.hidden": "oculto",
  "settings.agentBehaviour.badge.disabled": "desativado",
  "settings.agentBehaviour.badge.deprecated": "Descontinuado",
  "settings.agentBehaviour.discoveredSkills": "Habilidades descobertas",
  "settings.agentBehaviour.noSkillsFound":
    "Nenhuma habilidade encontrada. Adicione caminhos de pastas ou URLs abaixo para disponibilizar habilidades.",
  "settings.agentBehaviour.noAgentsFound": "Nenhum agente encontrado.",
  "settings.agentBehaviour.createMode": "Criar Novo Modo",
  "settings.agentBehaviour.createMode.name": "Nome",
  "settings.agentBehaviour.createMode.name.placeholder": "ex: reviewer",
  "settings.agentBehaviour.createMode.name.description":
    "Identificador único do modo. Use apenas letras minúsculas, números e hífens.",
  "settings.agentBehaviour.createMode.description": "Descrição",
  "settings.agentBehaviour.createMode.description.placeholder": "ex: Revisa código para qualidade e boas práticas",
  "settings.agentBehaviour.createMode.description.help": "Breve descrição do que este modo faz.",
  "settings.agentBehaviour.createMode.prompt": "Prompt do Sistema",
  "settings.agentBehaviour.createMode.prompt.placeholder":
    "ex: Você é um revisor de código. Foque em qualidade, boas práticas e bugs potenciais.",
  "settings.agentBehaviour.createMode.prompt.help": "Instruções para o agente de IA ao usar este modo.",
  "settings.agentBehaviour.createMode.button": "Criar",
  "settings.agentBehaviour.createMode.cancel": "Cancelar",
  "settings.agentBehaviour.createMode.nameRequired": "Nome é obrigatório",
  "settings.agentBehaviour.createMode.nameInvalid": "O nome deve conter apenas letras minúsculas, números e hífens",
  "settings.agentBehaviour.createMode.nameTaken": "Já existe um modo com este nome",
  "settings.agentBehaviour.importMode": "Importar",
  "settings.agentBehaviour.importMode.invalidName":
    "Nome de modo inválido no arquivo. O nome deve começar com uma letra minúscula e conter apenas letras minúsculas, números e hífens.",
  "settings.agentBehaviour.importMode.nameTaken": "Já existe um modo com este nome.",
  "settings.agentBehaviour.importMode.invalidJson":
    "Arquivo JSON inválido. Por favor, selecione um arquivo de definição de agente válido.",
  "settings.agentBehaviour.importMode.tooLarge": "Arquivo muito grande. Definições de agente devem ter menos de 1 MB.",
  "settings.agentBehaviour.exportMode": "Exportar definição do agente",
  "settings.agentBehaviour.editMode": "Editar Modo",
  "settings.agentBehaviour.editMode.description": "Descrição",
  "settings.agentBehaviour.editMode.prompt": "Prompt do Sistema",
  "settings.agentBehaviour.editMode.save": "Concluído",
  "settings.agentBehaviour.editMode.back": "Voltar à lista",
  "settings.agentBehaviour.editMode.native":
    "Este é um modo embutido. Sua definição base não pode ser alterada, mas você pode configurar as sobrescritas abaixo.",
  "settings.agentBehaviour.editMode.promptOverride": "Substituição de prompt personalizado para este modo integrado",
  "settings.agentBehaviour.badge.subagent": "subagente",
  "settings.agentBehaviour.permissions.title": "Permissões Calculadas",
  "settings.agentBehaviour.permissions.count": "{{count}} regras",
  "settings.agentBehaviour.permissions.effective": "Efetiva (curinga):",
  "settings.agentBehaviour.permissions.col.tool": "Ferramenta",
  "settings.agentBehaviour.permissions.col.pattern": "Padrão",
  "settings.agentBehaviour.permissions.col.action": "Ação",
  "settings.agentBehaviour.permissions.copy": "Copiar permissões como JSON",
  "settings.agentBehaviour.permissions.hint":
    "As regras são avaliadas em ordem — a última regra correspondente vence. Este é o conjunto de regras resolvido do backend da CLI.",
  "settings.agentBehaviour.removeAgent.title": "Remover agente",
  "settings.agentBehaviour.removeAgent.confirm":
    'Remover agente "{{name}}"? Isso irá desativá-lo atualizando sua configuração.',
  "settings.agentBehaviour.removeAgent.button": "Remover",
  "settings.agentBehaviour.removeMcp.title": "Remover servidor MCP",
  "settings.agentBehaviour.removeMcp.confirm":
    'Remover o servidor MCP "{{name}}"? Isso o removerá da sua configuração.',
  "settings.agentBehaviour.removeMcp.button": "Remover",
  "settings.agentBehaviour.editMcp": "Editar Servidor MCP",
  "settings.agentBehaviour.editMcp.transportLocal": "Servidor local (transporte stdio)",
  "settings.agentBehaviour.editMcp.transportRemote": "Servidor remoto (transporte SSE/HTTP)",
  "settings.agentBehaviour.editMcp.env": "Variáveis de Ambiente",
  "settings.agentBehaviour.editMcp.env.help": "Variáveis passadas para o processo do servidor MCP.",
  "settings.agentBehaviour.addMcp.command": "Comando",
  "settings.agentBehaviour.addMcp.command.placeholder": "e.g. npx",
  "settings.agentBehaviour.addMcp.args": "Argumentos",
  "settings.agentBehaviour.addMcp.args.help":
    "Um argumento por linha. Caminhos com espaços são preservados como estão.",
  "settings.agentBehaviour.addMcp.args.placeholder": "e.g.\n-y\n@modelcontextprotocol/server-filesystem\n/tmp",
  "settings.agentBehaviour.addMcp.url": "URL do Servidor",
  "settings.agentBehaviour.addMcp.url.placeholder": "e.g. http://localhost:3000/sse",
  "settings.agentBehaviour.skillPaths": "Caminhos de pastas de habilidades",
  "settings.agentBehaviour.skillUrls": "URLs de habilidades",
  "settings.agentBehaviour.removeSkill.title": "Remover habilidade",
  "settings.agentBehaviour.removeSkill.confirm":
    'Remover a habilidade "{{name}}"? Isso excluirá os arquivos da habilidade do disco.',
  "settings.agentBehaviour.removeSkill.button": "Remover",
  "settings.agentBehaviour.rules.description":
    "Regras são arquivos de instrução que orientam o comportamento do agente. Elas são incluídas no prompt do sistema para cada conversa. Adicione caminhos de arquivos abaixo para incluir regras adicionais.",
  "settings.agentBehaviour.instructionFiles": "Arquivos de instruções adicionais",
  "settings.agentBehaviour.instructionFiles.description":
    "Caminhos para arquivos de instruções adicionais no prompt do sistema",
  "settings.agentBehaviour.pushFixes.title": "Enviar correções do pull request",
  "settings.agentBehaviour.pushFixes.description":
    "Ao enviar falhas de CI ou comentários de revisão de um pull request para o agente, ou ao atualizar uma worktree a partir da base, pedir que ele faça commit e push para que o pull request seja atualizado. As solicitações de permissão continuam valendo. Desative para manter os commits manuais.",
  "settings.agentBehaviour.claudeCompat.heading": "Compatibilidade com Claude Code",
  "settings.agentBehaviour.claudeCompat.title": "Carregar Arquivos do Claude Code",
  "settings.agentBehaviour.claudeCompat.description":
    "Carrega as instruções e skills do CLAUDE.md a partir do seu diretório de configuração do Claude Code para as sessões. Ative esta opção se deseja que o aks_copilot utilize suas instruções e skills do Claude Code. Requer reinicialização.",
  "settings.agentBehaviour.mcpDetail.command": "Comando",
  "settings.agentBehaviour.mcpDetail.args": "Argumentos",
  "settings.agentBehaviour.mcpDetail.env": "Ambiente",
  "settings.agentBehaviour.mcpBrowseMarketplace": "Explorar Marketplace",
  "settings.agentBehaviour.mcpEmpty":
    "Nenhum servidor MCP configurado. Adicione servidores MCP em kilo.jsonc ou peça ao agente para adicioná-los.",
  "settings.agentBehaviour.workflows.description":
    "Fluxos de trabalho são comandos de barra personalizados definidos na sua configuração. Digite /command-name no chat para invocá-los. Os comandos são configurados no opencode.json na seção 'command'.",
  "settings.agentBehaviour.workflows.empty":
    "Nenhum comando personalizado configurado. Adicione comandos ao opencode.json para vê-los aqui.",
  "settings.agentBehaviour.workflows.detail.description": "Descrição",
  "settings.agentBehaviour.workflows.detail.template": "Modelo",
  "settings.agentBehaviour.workflows.model": "modelo",
  "settings.agentBehaviour.workflows.variant": "variante",
  "settings.agentBehaviour.workflows.modelDescription": "Substituição global do modelo",
  "settings.experimental.codeMode.title": "Chamadas programáticas de ferramentas",
  "settings.experimental.codeMode.description":
    "Encaminha as chamadas de ferramentas MCP por um ambiente de execução JavaScript confinado com descoberta de ferramentas sob demanda, em vez de expor cada ferramenta MCP diretamente. Economiza contexto quando muitas ferramentas MCP estão conectadas.",
  "settings.sandboxing.enabled.title": "Sandbox",
  "settings.sandboxing.enabled.description":
    "Executar os comandos shell do agente dentro de um sandbox a nível de sistema operacional que restringe escritas aos diretórios de estado do projeto e do aks_copilot",
  "settings.autoApprove.description":
    "Defina como as ferramentas têm permissão para serem executadas. A maioria das ferramentas tem o padrão Permitir. doom_loop e external_directory têm o padrão Perguntar.",
  "settings.autoApprove.maxCost.title": "Alerta de custo da sessão",
  "settings.autoApprove.maxCost.description":
    "Alerte antes de continuar uma sessão depois que o gasto exceder este valor em USD. Use valores inteiros em dólares; deixe em branco para desativar.",
  "settings.autoApprove.level.allow": "Permitir",
  "settings.autoApprove.level.ask": "Perguntar",
  "settings.autoApprove.level.deny": "Negar",
  "settings.autoApprove.wildcardLabel.commands": "Todos os comandos (*)",
  "settings.autoApprove.wildcardLabel.paths": "Todos os caminhos (*)",
  "settings.autoApprove.exceptions": "Exceções",
  "settings.autoApprove.addCommand": "Adicionar comando",
  "settings.autoApprove.addPath": "Adicionar caminho",
  "settings.autoApprove.placeholder.command": "ex. git *",
  "settings.autoApprove.placeholder.path": "ex. *.env",
  "settings.autoApprove.tool.read":
    "Ler arquivos. Permite que o agente leia arquivos correspondentes ao caminho especificado.",
  "settings.autoApprove.tool.edit":
    "Modificar arquivos. Permite que o agente crie ou edite arquivos, incluindo patches e atualizações de múltiplos arquivos.",
  "settings.autoApprove.tool.glob":
    "Corresponder arquivos por padrão. Permite a correspondência de arquivos usando padrões glob (ex: src/**/*.ts).",
}
