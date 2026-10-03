import { cloudProviderDict } from "./cloud-provider"

import { part00 } from "./parts/fr/00-session"
import { part01 } from "./parts/fr/01-task"
import { part02 } from "./parts/fr/02-session"
import { part03 } from "./parts/fr/03-settings"
import { part04 } from "./parts/fr/04-settings"
import { part05 } from "./parts/fr/05-settings"
import { part06 } from "./parts/fr/06-settings"
import { part07 } from "./parts/fr/07-diffviewer"

export const anacondaDesktopDict = {
  "provider.anaconda.title.connect": "Connecter Anaconda Desktop",
  "provider.anaconda.title.manage": "Gérer Anaconda Desktop",
  "provider.anaconda.status.checking": "Vérification d’Anaconda Desktop...",
  "provider.anaconda.status.opening": "Ouverture d’Anaconda Desktop...",
  "provider.anaconda.status.syncing": "Actualisation des modèles du fournisseur...",
  "provider.anaconda.status.ready": "Prêt à se connecter",
  "provider.anaconda.status.waiting": "En attente de Desktop",
  "provider.anaconda.status.attention": "Nécessite une attention",
  "provider.anaconda.status.unavailable": "Indisponible",
  "provider.anaconda.state.unsupported": "Anaconda Desktop n’est pas pris en charge sur {{platform}}.",
  "provider.anaconda.state.notInstalled":
    "Installez Anaconda Desktop sur cette machine, puis revenez ici. aks_copilot n’exécute pas l’installateur à votre place.",
  "provider.anaconda.state.notRunning":
    "Ouvrez Anaconda Desktop, terminez la configuration et connectez-vous, puis choisissez Vérifier à nouveau.",
  "provider.anaconda.state.invalidConfig":
    "La configuration d’Anaconda Desktop est incomplète. Ouvrez Desktop, terminez la configuration et redémarrez-le si nécessaire.",
  "provider.anaconda.state.signedOut": "Ouvrez Anaconda Desktop et connectez-vous avant de connecter aks_copilot.",
  "provider.anaconda.state.unauthorized":
    "aks_copilot n’a pas pu accéder à Anaconda Desktop. Ouvrez Desktop, reconnectez-vous et redémarrez-le si nécessaire.",
  "provider.anaconda.state.unavailable":
    "Anaconda Desktop ne répond pas encore. Ouvrez-le et attendez que l’application finisse de démarrer.",
  "provider.anaconda.state.noModel":
    "Dans Anaconda Desktop, téléchargez un modèle de génération de texte. Choisissez-en un prenant en charge l’appel d’outils si possible, puis démarrez son serveur.",
  "provider.anaconda.state.noServer_one":
    "1 modèle de génération de texte téléchargé est disponible. Dans Anaconda Desktop, démarrez un serveur de modèle. Les modèles prenant en charge l’appel d’outils sont vivement recommandés.",
  "provider.anaconda.state.noServer_other":
    "{{count}} modèles de génération de texte téléchargés sont disponibles. Dans Anaconda Desktop, démarrez un serveur de modèle. Les modèles prenant en charge l’appel d’outils sont vivement recommandés.",
  "provider.anaconda.state.unhealthy":
    "Le serveur d’inférence actif n’est pas encore sain. Vérifiez-le dans Anaconda Desktop et redémarrez le serveur si nécessaire.",
  "provider.anaconda.state.ready":
    "aks_copilot a trouvé un serveur local sain de génération de texte et peut importer ses paramètres de connexion actuels.",
  "provider.anaconda.server": "Serveur d’inférence actif",
  "provider.anaconda.context": "Fenêtre de contexte",
  "provider.anaconda.contextValue": "{{count}} jetons",
  "provider.anaconda.tools": "Appel d’outils",
  "provider.anaconda.tools.supported": "Pris en charge",
  "provider.anaconda.tools.unsupported": "Non activé",
  "provider.anaconda.tools.unknown": "Inconnu",
  "provider.anaconda.warning.title": "La prise en charge des outils est limitée",
  "provider.anaconda.warning.description":
    "Ce serveur ne confirme pas l’appel d’outils. Les actions de l’agent de codage peuvent échouer ou être indisponibles. Ne continuez que si vous acceptez ces limitations.",
  "provider.anaconda.action.download": "Télécharger Anaconda Desktop",
  "provider.anaconda.action.open": "Ouvrir Anaconda Desktop",
  "provider.anaconda.action.checkAgain": "Vérifier à nouveau",
  "provider.anaconda.action.continue": "Continuer quand même",
  "provider.anaconda.action.manage": "Gérer / Actualiser",
  "provider.anaconda.toast.refreshed.title": "Anaconda Desktop actualisé",
  "provider.anaconda.toast.refreshed.description": "Le serveur local actif et les modèles sont à jour dans aks_copilot.",
  "settings.providers.note.anacondaDesktop": "Exécutez un modèle servi localement par Anaconda Desktop.",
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
