import { cloudProviderDict } from "./cloud-provider"

import { part00 } from "./parts/br/00-session"
import { part01 } from "./parts/br/01-task"
import { part02 } from "./parts/br/02-session"
import { part03 } from "./parts/br/03-workstyle"
import { part04 } from "./parts/br/04-settings"
import { part05 } from "./parts/br/05-settings"
import { part06 } from "./parts/br/06-settings"
import { part07 } from "./parts/br/07-diffviewer"

export const anacondaDesktopDict = {
  "provider.anaconda.title.connect": "Conectar Anaconda Desktop",
  "provider.anaconda.title.manage": "Gerenciar Anaconda Desktop",
  "provider.anaconda.status.checking": "Verificando Anaconda Desktop...",
  "provider.anaconda.status.opening": "Abrindo Anaconda Desktop...",
  "provider.anaconda.status.syncing": "Atualizando modelos do provedor...",
  "provider.anaconda.status.ready": "Pronto para conectar",
  "provider.anaconda.status.waiting": "Aguardando o Desktop",
  "provider.anaconda.status.attention": "Precisa de atenção",
  "provider.anaconda.status.unavailable": "Indisponível",
  "provider.anaconda.state.unsupported": "O Anaconda Desktop não é compatível com {{platform}}.",
  "provider.anaconda.state.notInstalled":
    "Instale o Anaconda Desktop nesta máquina e depois volte aqui. O aks_copilot não executa o instalador para você.",
  "provider.anaconda.state.notRunning":
    "Abra o Anaconda Desktop, conclua a configuração e faça login, depois escolha Verificar novamente.",
  "provider.anaconda.state.invalidConfig":
    "A configuração do Anaconda Desktop está incompleta. Abra o Desktop, conclua a configuração e reinicie-o se necessário.",
  "provider.anaconda.state.signedOut": "Abra o Anaconda Desktop e faça login antes de conectar o aks_copilot.",
  "provider.anaconda.state.unauthorized":
    "O aks_copilot não conseguiu acessar o Anaconda Desktop. Abra o Desktop, faça login novamente e reinicie-o se necessário.",
  "provider.anaconda.state.unavailable":
    "O Anaconda Desktop ainda não está respondendo. Abra-o e aguarde o aplicativo terminar de iniciar.",
  "provider.anaconda.state.noModel":
    "No Anaconda Desktop, baixe um modelo de geração de texto. Escolha um com chamadas de ferramentas quando possível, depois inicie o servidor dele.",
  "provider.anaconda.state.noServer_one":
    "Há 1 modelo de geração de texto baixado disponível. No Anaconda Desktop, inicie um servidor de modelo. Modelos com suporte a chamadas de ferramentas são altamente recomendados.",
  "provider.anaconda.state.noServer_other":
    "Há {{count}} modelos de geração de texto baixados disponíveis. No Anaconda Desktop, inicie um servidor de modelo. Modelos com suporte a chamadas de ferramentas são altamente recomendados.",
  "provider.anaconda.state.unhealthy":
    "O servidor de inferência ativo ainda não está saudável. Verifique-o no Anaconda Desktop e reinicie o servidor se necessário.",
  "provider.anaconda.state.ready":
    "O aks_copilot encontrou um servidor local saudável de geração de texto e pode importar suas configurações de conexão atuais.",
  "provider.anaconda.server": "Servidor de inferência ativo",
  "provider.anaconda.context": "Janela de contexto",
  "provider.anaconda.contextValue": "{{count}} tokens",
  "provider.anaconda.tools": "Chamadas de ferramentas",
  "provider.anaconda.tools.supported": "Compatível",
  "provider.anaconda.tools.unsupported": "Não habilitado",
  "provider.anaconda.tools.unknown": "Desconhecido",
  "provider.anaconda.warning.title": "O suporte a ferramentas é limitado",
  "provider.anaconda.warning.description":
    "Este servidor não confirma chamadas de ferramentas. Ações do agente de código podem falhar ou ficar indisponíveis. Continue apenas se você aceitar essas limitações.",
  "provider.anaconda.action.download": "Baixar Anaconda Desktop",
  "provider.anaconda.action.open": "Abrir Anaconda Desktop",
  "provider.anaconda.action.checkAgain": "Verificar novamente",
  "provider.anaconda.action.continue": "Continuar mesmo assim",
  "provider.anaconda.action.manage": "Gerenciar / Atualizar",
  "provider.anaconda.toast.refreshed.title": "Anaconda Desktop atualizado",
  "provider.anaconda.toast.refreshed.description": "O servidor local ativo e os modelos estão atualizados no aks_copilot.",
  "settings.providers.note.anacondaDesktop": "Execute um modelo servido localmente pelo Anaconda Desktop.",
  "settings.providers.tag.local": "Local",
} as const

export const dict = {
  ...part00,
  ...anacondaDesktopDict,
  ...cloudProviderDict,
  ...part01,
  ...part02,
  ...part03,
  ...part04,
  ...part05,
  ...part06,
  ...part07,
}
