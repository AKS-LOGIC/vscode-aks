import { cloudProviderDict } from "./cloud-provider"

import { part00 } from "./parts/es/00-session"
import { part01 } from "./parts/es/01-task"
import { part02 } from "./parts/es/02-session"
import { part03 } from "./parts/es/03-settings"
import { part04 } from "./parts/es/04-settings"
import { part05 } from "./parts/es/05-settings"
import { part06 } from "./parts/es/06-settings"
import { part07 } from "./parts/es/07-diffviewer"

export const anacondaDesktopDict = {
  "provider.anaconda.title.connect": "Conectar Anaconda Desktop",
  "provider.anaconda.title.manage": "Administrar Anaconda Desktop",
  "provider.anaconda.status.checking": "Comprobando Anaconda Desktop...",
  "provider.anaconda.status.opening": "Abriendo Anaconda Desktop...",
  "provider.anaconda.status.syncing": "Actualizando modelos del proveedor...",
  "provider.anaconda.status.ready": "Listo para conectar",
  "provider.anaconda.status.waiting": "Esperando a Desktop",
  "provider.anaconda.status.attention": "Requiere atención",
  "provider.anaconda.status.unavailable": "No disponible",
  "provider.anaconda.state.unsupported": "Anaconda Desktop no es compatible con {{platform}}.",
  "provider.anaconda.state.notInstalled":
    "Instala Anaconda Desktop en este equipo y luego vuelve aquí. aks_copilot no ejecuta el instalador por ti.",
  "provider.anaconda.state.notRunning":
    "Abre Anaconda Desktop, completa la configuración e inicia sesión, luego elige Comprobar de nuevo.",
  "provider.anaconda.state.invalidConfig":
    "La configuración de Anaconda Desktop está incompleta. Abre Desktop, completa la configuración y reinícialo si es necesario.",
  "provider.anaconda.state.signedOut": "Abre Anaconda Desktop e inicia sesión antes de conectar aks_copilot.",
  "provider.anaconda.state.unauthorized":
    "aks_copilot no pudo acceder a Anaconda Desktop. Abre Desktop, inicia sesión de nuevo y reinícialo si es necesario.",
  "provider.anaconda.state.unavailable":
    "Anaconda Desktop aún no responde. Ábrelo y espera a que la aplicación termine de iniciarse.",
  "provider.anaconda.state.noModel":
    "En Anaconda Desktop, descarga un modelo de generación de texto. Elige uno con llamadas a herramientas cuando sea posible y luego inicia su servidor.",
  "provider.anaconda.state.noServer_one":
    "Hay 1 modelo de generación de texto descargado disponible. En Anaconda Desktop, inicia un servidor de modelos. Se recomienda encarecidamente usar modelos compatibles con llamadas a herramientas.",
  "provider.anaconda.state.noServer_other":
    "Hay {{count}} modelos de generación de texto descargados disponibles. En Anaconda Desktop, inicia un servidor de modelos. Se recomienda encarecidamente usar modelos compatibles con llamadas a herramientas.",
  "provider.anaconda.state.unhealthy":
    "El servidor de inferencia activo aún no está en buen estado. Compruébalo en Anaconda Desktop y reinicia el servidor si es necesario.",
  "provider.anaconda.state.ready":
    "aks_copilot encontró un servidor local de generación de texto en buen estado y puede importar su configuración de conexión actual.",
  "provider.anaconda.server": "Servidor de inferencia activo",
  "provider.anaconda.context": "Ventana de contexto",
  "provider.anaconda.contextValue": "{{count}} tokens",
  "provider.anaconda.tools": "Llamadas a herramientas",
  "provider.anaconda.tools.supported": "Compatible",
  "provider.anaconda.tools.unsupported": "No habilitado",
  "provider.anaconda.tools.unknown": "Desconocido",
  "provider.anaconda.warning.title": "La compatibilidad con herramientas es limitada",
  "provider.anaconda.warning.description":
    "Este servidor no confirma las llamadas a herramientas. Las acciones del agente de programación pueden fallar o no estar disponibles. Continúa solo si aceptas estas limitaciones.",
  "provider.anaconda.action.download": "Descargar Anaconda Desktop",
  "provider.anaconda.action.open": "Abrir Anaconda Desktop",
  "provider.anaconda.action.checkAgain": "Comprobar de nuevo",
  "provider.anaconda.action.continue": "Continuar de todos modos",
  "provider.anaconda.action.manage": "Administrar / Actualizar",
  "provider.anaconda.toast.refreshed.title": "Anaconda Desktop actualizado",
  "provider.anaconda.toast.refreshed.description": "El servidor local activo y los modelos están actualizados en aks_copilot.",
  "settings.providers.note.anacondaDesktop": "Ejecuta un modelo servido localmente por Anaconda Desktop.",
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
