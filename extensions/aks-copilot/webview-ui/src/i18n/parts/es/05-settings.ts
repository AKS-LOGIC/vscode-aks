// aks-copilot i18n chunk for es (6).

export const part05 = {
  "settings.autocomplete.autoTrigger.title": "Habilitar completado en línea automático",
  "settings.autocomplete.autoTrigger.description": "Mostrar automáticamente sugerencias de completado al escribir",
  "settings.autocomplete.smartKeybinding.title": "Habilitar atajo inteligente de tarea en línea",
  "settings.autocomplete.smartKeybinding.description": "Usar un atajo inteligente para activar tareas en línea",
  "settings.autocomplete.chatAutocomplete.title": "Habilitar autocompletado del chat",
  "settings.autocomplete.chatAutocomplete.description": "Mostrar sugerencias de autocompletado en el chat",
  "settings.autocomplete.modelsHint":
    "Para elegir qué modelo se usa para el autocompletado, consulta la configuración de Modelos.",
  "settings.notifications.sounds": "Sonidos",
  "settings.notifications.enable.title": "Activar las notificaciones sonoras",
  "settings.notifications.enable.description":
    "Reproducir sonidos cuando las sesiones finalicen, se produzca un error o se requiera tu intervención",
  "settings.notifications.workbench.title": "Activar las notificaciones de VS Code",
  "settings.notifications.workbench.description":
    "Mostrar notificaciones de VS Code cuando aks_copilot complete una tarea o requiera tu intervención",
  "settings.notifications.os.title": "Activar las notificaciones del sistema operativo",
  "settings.notifications.os.description":
    "Mostrar alertas de notificación nativas del sistema operativo cuando aks_copilot complete una tarea o requiera tu intervención mientras VS Code no está activo.",
  "settings.notifications.testSound": "Probar",
  "settings.notifications.testOS": "Probar",
  "settings.notifications.testOS.testing": "Enviando notificación de prueba…",
  "settings.notifications.testOS.success": "Notificación de prueba enviada.",
  "settings.notifications.testOS.error": "Error al enviar la notificación de prueba",
  "settings.notifications.sound.default": "Predeterminado",
  "settings.notifications.sound.system": "Sistema",
  "settings.notifications.sound.description":
    "La opción predeterminada utiliza sonidos diferentes para la finalización, la intervención y los errores. Las demás opciones utilizan un solo sonido para todos los eventos.",
  "settings.experimental.share.title": "Modo de compartir",
  "settings.experimental.share.description": "Comportamiento de compartir sesión",
  "settings.experimental.share.manual": "Manual",
  "settings.experimental.share.auto": "Automático",
  "settings.experimental.share.disabled": "Deshabilitado",
  "settings.experimental.formatter.title": "Formateador",
  "settings.experimental.formatter.description": "Habilitar el formateador automático de código",
  "settings.experimental.lsp.title": "LSP",
  "settings.experimental.lsp.description": "Habilitar integración del protocolo de servidor de lenguaje",
  "settings.experimental.batch.title": "Herramienta por lotes",
  "settings.experimental.batch.description": "Habilitar procesamiento por lotes de llamadas a herramientas",
  "settings.experimental.imageGeneration.title": "Generación de imágenes",
  "settings.experimental.imageGeneration.description": "Habilitar generación de imágenes con IA",
  "settings.agentBehaviour.sharedAgentBoard.title": "aks_copilot Swarm",
  "settings.agentBehaviour.sharedAgentBoard.description":
    "Comparte un tablero entre una sesión principal y sus subagentes de tareas, incluidos los subagentes anidados. Úsalo para intentos de solución en paralelo o trabajos complementarios, no para todas las tareas.",
  "settings.experimental.imageGenerationModel.title": "Modelo de imagen",
  "settings.experimental.imageGenerationModel.description": "Modelo de generación de imágenes",
  "settings.experimental.imageGenerationModel.placeholder": "Predeterminado (Auto Router)",
  "settings.models.speechToTextModel.customDescription":
    "ID del modelo que se envía a tu endpoint de transcripción propio, por ejemplo whisper-1.",
  "settings.models.speechToTextModel.customPlaceholder": "whisper-1",
  "settings.models.speechToTextBaseUrl.title": "URL base de voz a texto",
  "settings.models.speechToTextBaseUrl.description":
    "Usa una API de transcripción compatible con OpenAI en lugar de aks_copilot Gateway. Los modelos se leen de /models y el audio se envía a /audio/transcriptions. Déjalo vacío para usar aks_copilot Gateway.",
  "settings.models.speechToTextBaseUrl.placeholder": "https://api.openai.com/v1",
  "settings.models.speechToTextApiKey.title": "Clave de API de voz a texto",
  "settings.models.speechToTextApiKey.description":
    "Token de portador que se envía a la URL base de transcripción propia. Se guarda en tu archivo de configuración de aks_copilot.",
  "settings.models.speechToTextApiKey.placeholder": "sk-...",
  "settings.models.speechToText.disabledDescription":
    "Habilita e inicia sesión en el proveedor aks_copilot para usar Speech to Text, o define abajo una URL base de transcripción propia.",
  "settings.models.speechToText.remoteDescription":
    "La entrada de voz no está disponible en ventanas remotas. Abre aks_copilot en una ventana local para usar el micrófono.",
  "settings.models.speechToTextModel.title": "Modelo de voz a texto",
  "settings.models.speechToTextModel.description":
    "Elige el modelo de transcripción de aks_copilot Gateway para la entrada de voz.",
  "settings.experimental.nativeNotebookTools.title": "Herramientas nativas de notebook",
  "settings.experimental.nativeNotebookTools.description":
    "Habilitar herramientas experimentales para leer, editar y ejecutar notebooks de VS Code",
  "settings.experimental.continueOnDeny.title": "Continuar al denegar",
  "settings.experimental.continueOnDeny.description": "Continuar el bucle del agente cuando se deniega un permiso",
  "settings.sandboxing.title": "Sandbox",
  "settings.sandboxing.network.title": "Restringir el acceso a la red",
  "settings.sandboxing.network.description":
    "Bloquea el acceso saliente directo de los comandos originados por el modelo y las herramientas HTTP. Las herramientas MCP locales y remotas no están disponibles mientras se aplica la restricción. El tráfico del proveedor y los hooks de plugins de confianza permanecen fuera de esta restricción.",
  "settings.sandboxing.allowedHosts.title": "Destinos de red permitidos",
  "settings.sandboxing.allowedHosts.description":
    "Destinos de host y puerto DNS para el tráfico de proxy HTTP y HTTPS en zona de pruebas. GitHub CLI y HTTPS Git suelen necesitar github.com:443 y api.github.com:443.",
  "settings.sandboxing.writablePaths.title": "Rutas de escritura adicionales",
  "settings.sandboxing.writablePaths.description":
    "Rutas del sistema de archivos adicionales donde el sandbox permite escritura (por ej., /tmp, /var/log). Se combinan con las rutas de escritura predeterminadas cuando el sandbox está activo.",
  "settings.experimental.multiProject.title": "Agent Manager Multi-Proyecto",
  "settings.experimental.claudeMigration.title": "Migración de Claude Code",
  "settings.experimental.claudeMigration.description":
    "Importar una vez las instrucciones globales CLAUDE.md compatibles, habilidades simples y definiciones MCP desactivadas. Los archivos originales de Claude no se modifican; reinicia el backend después de activar.",
  "settings.experimental.multiProject.description":
    "Habilitar la gestión de sesiones y worktrees en múltiples repositorios en Agent Manager. El repositorio del workspace actual es siempre el proyecto predeterminado.",
  "settings.experimental.mcpTimeout.title": "Tiempo de espera MCP (ms)",
  "settings.experimental.mcpTimeout.description": "Tiempo de espera para solicitudes del servidor MCP en milisegundos",
  "settings.experimental.remote.title": "Control Remote",
  "settings.experimental.remote.description":
    "Habilite el control Remote de las sesiones a través de aks_copilot Cloud. Esto también afectará a las CLI de este equipo.",
  "settings.experimental.remote.current": "Estado actual:",
  "settings.experimental.remote.startup": "Activar automáticamente al inicio:",
  "settings.experimental.remote.active": "Activo",
  "settings.experimental.remote.inactive": "Inactivo",
  "settings.experimental.remote.hint": "Usa /remote en el chat para alternar",
  "settings.experimental.toolToggles": "Interruptores de herramientas",
  "settings.agentBehaviour.defaultAgent.title": "Agente predeterminado",
  "settings.agentBehaviour.defaultAgent.description": "Agente a usar cuando no se especifica ninguno",
  "settings.agentBehaviour.availableAgents": "Agentes disponibles",
  "settings.agentBehaviour.modelOverride.title": "Anulación de modelo",
  "settings.agentBehaviour.modelOverride.description": "Anular el modelo predeterminado para este agente",
  "settings.agentBehaviour.variantOverride.title": "Anulación de variante",
  "settings.agentBehaviour.variantOverride.description": "Anular la variante del modelo para este agente",
  "settings.agentBehaviour.temperature.title": "Temperatura",
  "settings.agentBehaviour.temperature.description":
    "Controla el grado de aleatoriedad de las respuestas de la IA (0–2). Los valores más bajos (p. ej., 0.2) producen resultados centrados y coherentes. Los valores más altos (p. ej., 1.0) producen respuestas más variadas y creativas. Déjalo vacío para usar el valor predeterminado del modelo.",
  "settings.agentBehaviour.topP.title": "Top P",
  "settings.agentBehaviour.topP.description":
    "Umbral de muestreo nucleus (0–1). Limita las opciones de tokens al conjunto más pequeño cuya probabilidad acumulada alcanza P. Los valores más bajos hacen que el resultado sea más centrado; los más altos permiten mayor diversidad. Déjalo vacío para usar el valor predeterminado del modelo.",
  "settings.agentBehaviour.maxSteps.title": "Pasos máximos",
  "settings.agentBehaviour.maxSteps.description":
    "Número máximo de pasos del agente. Al alcanzar el límite, se indica al agente que deje de usar herramientas y proporcione una respuesta final. Auméntalo para tareas complejas de varios pasos; redúcelo para mantener las respuestas más cortas y predecibles.",
  "settings.agentBehaviour.hidden.title": "Oculto",
  "settings.agentBehaviour.hidden.description": "Ocultar este agente del selector de modos en la entrada del chat",
  "settings.agentBehaviour.disable.title": "Desactivado",
  "settings.agentBehaviour.disable.description": "Desactivar completamente este agente — no aparecerá en ningún lugar",
  "settings.agentBehaviour.badge.hidden": "oculto",
  "settings.agentBehaviour.badge.disabled": "desactivado",
  "settings.agentBehaviour.badge.deprecated": "Obsoleto",
  "settings.agentBehaviour.discoveredSkills": "Habilidades descubiertas",
  "settings.agentBehaviour.noSkillsFound":
    "No se encontraron habilidades. Agregue rutas de carpetas o URLs abajo para hacer disponibles las habilidades.",
  "settings.agentBehaviour.noAgentsFound": "No se encontraron agentes.",
  "settings.agentBehaviour.createMode": "Crear nuevo modo",
  "settings.agentBehaviour.createMode.name": "Nombre",
  "settings.agentBehaviour.createMode.name.placeholder": "ej. reviewer",
  "settings.agentBehaviour.createMode.name.description":
    "Identificador único del modo. Use solo letras minúsculas, números y guiones.",
  "settings.agentBehaviour.createMode.description": "Descripción",
  "settings.agentBehaviour.createMode.description.placeholder": "ej. Revisa código para calidad y mejores prácticas",
  "settings.agentBehaviour.createMode.description.help": "Breve descripción de lo que hace este modo.",
  "settings.agentBehaviour.createMode.prompt": "Prompt del sistema",
  "settings.agentBehaviour.createMode.prompt.placeholder":
    "ej. Eres un revisor de código. Enfócate en calidad, mejores prácticas y errores potenciales.",
  "settings.agentBehaviour.createMode.prompt.help": "Instrucciones para el agente de IA al usar este modo.",
  "settings.agentBehaviour.createMode.button": "Crear",
  "settings.agentBehaviour.createMode.cancel": "Cancelar",
  "settings.agentBehaviour.createMode.nameRequired": "El nombre es obligatorio",
  "settings.agentBehaviour.createMode.nameInvalid":
    "El nombre solo puede contener letras minúsculas, números y guiones",
  "settings.agentBehaviour.createMode.nameTaken": "Ya existe un modo con este nombre",
  "settings.agentBehaviour.importMode": "Importar",
  "settings.agentBehaviour.importMode.invalidName":
    "Nombre de modo no válido en el archivo. El nombre debe comenzar con una letra minúscula y contener solo letras minúsculas, números y guiones.",
  "settings.agentBehaviour.importMode.nameTaken": "Ya existe un modo con este nombre.",
  "settings.agentBehaviour.importMode.invalidJson":
    "Archivo JSON no válido. Por favor, seleccione un archivo de definición de agente válido.",
  "settings.agentBehaviour.importMode.tooLarge":
    "El archivo es demasiado grande. Las definiciones de agente deben ser menores de 1 MB.",
  "settings.agentBehaviour.exportMode": "Exportar definición del agente",
  "settings.agentBehaviour.editMode": "Editar modo",
  "settings.agentBehaviour.editMode.description": "Descripción",
  "settings.agentBehaviour.editMode.prompt": "Prompt del sistema",
  "settings.agentBehaviour.editMode.save": "Listo",
  "settings.agentBehaviour.editMode.back": "Volver a la lista",
  "settings.agentBehaviour.editMode.native":
    "Este es un modo integrado. Su definición base no se puede cambiar, pero puedes configurar sobreescrituras a continuación.",
  "settings.agentBehaviour.editMode.promptOverride": "Anulación de prompt personalizado para este modo integrado",
  "settings.agentBehaviour.badge.subagent": "subagente",
  "settings.agentBehaviour.permissions.title": "Permisos calculados",
  "settings.agentBehaviour.permissions.count": "{{count}} reglas",
  "settings.agentBehaviour.permissions.effective": "Efectivo (comodín):",
  "settings.agentBehaviour.permissions.col.tool": "Herramienta",
  "settings.agentBehaviour.permissions.col.pattern": "Patrón",
  "settings.agentBehaviour.permissions.col.action": "Acción",
  "settings.agentBehaviour.permissions.copy": "Copiar permisos como JSON",
  "settings.agentBehaviour.permissions.hint":
    "Las reglas se evalúan en orden — gana la última regla coincidente. Este es el conjunto de reglas resuelto desde el backend de la CLI.",
  "settings.agentBehaviour.removeAgent.title": "Eliminar agente",
  "settings.agentBehaviour.removeAgent.confirm":
    '¿Eliminar agente "{{name}}"? Esto lo desactivará actualizando tu configuración.',
  "settings.agentBehaviour.removeAgent.button": "Eliminar",
  "settings.agentBehaviour.removeMcp.title": "Eliminar servidor MCP",
  "settings.agentBehaviour.removeMcp.confirm":
    '¿Eliminar el servidor MCP "{{name}}"? Esto lo eliminará de su configuración.',
  "settings.agentBehaviour.removeMcp.button": "Eliminar",
  "settings.agentBehaviour.editMcp": "Editar servidor MCP",
  "settings.agentBehaviour.editMcp.transportLocal": "Servidor local (transporte stdio)",
  "settings.agentBehaviour.editMcp.transportRemote": "Servidor remoto (transporte SSE/HTTP)",
  "settings.agentBehaviour.editMcp.env": "Variables de entorno",
  "settings.agentBehaviour.editMcp.env.help": "Variables pasadas al proceso del servidor MCP.",
  "settings.agentBehaviour.addMcp.command": "Comando",
  "settings.agentBehaviour.addMcp.command.placeholder": "e.g. npx",
  "settings.agentBehaviour.addMcp.args": "Argumentos",
  "settings.agentBehaviour.addMcp.args.help": "Un argumento por línea. Las rutas con espacios se conservan tal cual.",
  "settings.agentBehaviour.addMcp.args.placeholder": "e.g.\n-y\n@modelcontextprotocol/server-filesystem\n/tmp",
  "settings.agentBehaviour.addMcp.url": "URL del servidor",
  "settings.agentBehaviour.addMcp.url.placeholder": "e.g. http://localhost:3000/sse",
  "settings.agentBehaviour.skillPaths": "Rutas de carpetas de habilidades",
  "settings.agentBehaviour.skillUrls": "URLs de habilidades",
  "settings.agentBehaviour.removeSkill.title": "Eliminar habilidad",
  "settings.agentBehaviour.removeSkill.confirm":
    '¿Eliminar la habilidad "{{name}}"? Esto borrará los archivos de la habilidad del disco.',
  "settings.agentBehaviour.removeSkill.button": "Eliminar",
  "settings.agentBehaviour.rules.description":
    "Las reglas son archivos de instrucciones que guían el comportamiento del agente. Se incluyen en el prompt del sistema para cada conversación. Añada rutas de archivos a continuación para incluir reglas adicionales.",
  "settings.agentBehaviour.instructionFiles": "Archivos de instrucciones adicionales",
  "settings.agentBehaviour.instructionFiles.description":
    "Rutas a archivos de instrucciones adicionales incluidos en el prompt del sistema",
  "settings.agentBehaviour.pushFixes.title": "Enviar correcciones del pull request",
  "settings.agentBehaviour.pushFixes.description":
    "Al enviar al agente fallos de CI o comentarios de revisión de un pull request, o al actualizar un worktree desde su base, pedirle que haga commit y push para que el pull request se actualice. Las solicitudes de permiso siguen aplicándose. Desactívalo para hacer los commits manualmente.",
  "settings.agentBehaviour.claudeCompat.heading": "Compatibilidad con Claude Code",
  "settings.agentBehaviour.claudeCompat.title": "Cargar archivos de Claude Code",
  "settings.agentBehaviour.claudeCompat.description":
    "Carga las instrucciones y habilidades de CLAUDE.md desde tu directorio de configuración de Claude Code en las sesiones. Activa esta opción si quieres que aks_copilot utilice tus instrucciones y habilidades de Claude Code. Requiere reiniciar.",
  "settings.agentBehaviour.mcpDetail.command": "Comando",
  "settings.agentBehaviour.mcpDetail.args": "Argumentos",
  "settings.agentBehaviour.mcpDetail.env": "Entorno",
  "settings.agentBehaviour.mcpBrowseMarketplace": "Explorar Marketplace",
  "settings.agentBehaviour.mcpEmpty":
    "No hay servidores MCP configurados. Añada servidores MCP en kilo.jsonc o pida al agente que los añada.",
  "settings.agentBehaviour.workflows.description":
    "Los flujos de trabajo son comandos de barra personalizados definidos en su configuración. Escriba /command-name en el chat para invocarlos. Los comandos se configuran en opencode.json en la sección 'command'.",
  "settings.agentBehaviour.workflows.empty":
    "No hay comandos personalizados configurados. Añada comandos a opencode.json para verlos aquí.",
  "settings.agentBehaviour.workflows.detail.description": "Descripción",
  "settings.agentBehaviour.workflows.detail.template": "Plantilla",
  "settings.agentBehaviour.workflows.model": "modelo",
  "settings.agentBehaviour.workflows.variant": "variante",
  "settings.agentBehaviour.workflows.modelDescription": "Anulación global del modelo",
  "settings.experimental.codeMode.title": "Llamadas a herramientas programáticas",
  "settings.experimental.codeMode.description":
    "Enruta las llamadas a herramientas MCP a través de un entorno de ejecución JavaScript confinado con descubrimiento de herramientas bajo demanda, en lugar de exponer cada herramienta MCP directamente. Ahorra contexto cuando hay muchas herramientas MCP conectadas.",
  "settings.sandboxing.enabled.title": "Sandbox",
  "settings.sandboxing.enabled.description":
    "Ejecutar los comandos de shell del agente dentro de un sandbox a nivel de sistema operativo que restringe las escrituras a los directorios de estado del proyecto y de aks_copilot",
  "settings.autoApprove.description":
    "Defina cómo se permite la ejecución de las herramientas. La mayoría de las herramientas tienen como valor predeterminado Permitir. doom_loop y external_directory tienen como valor predeterminado Preguntar.",
  "settings.autoApprove.maxCost.title": "Alerta de coste de sesión",
  "settings.autoApprove.maxCost.description":
    "Avisa antes de continuar una sesión cuando su gasto supere este importe en USD. Usa dólares enteros; déjalo vacío para desactivarlo.",
  "settings.autoApprove.level.allow": "Permitir",
  "settings.autoApprove.level.ask": "Preguntar",
  "settings.autoApprove.level.deny": "Denegar",
  "settings.autoApprove.wildcardLabel.commands": "Todos los comandos (*)",
  "settings.autoApprove.wildcardLabel.paths": "Todas las rutas (*)",
  "settings.autoApprove.exceptions": "Excepciones",
  "settings.autoApprove.addCommand": "Agregar comando",
  "settings.autoApprove.addPath": "Agregar ruta",
  "settings.autoApprove.placeholder.command": "ej. git *",
  "settings.autoApprove.placeholder.path": "ej. *.env",
  "settings.autoApprove.tool.read":
    "Leer archivos. Permite que el agente lea archivos que coincidan con la ruta especificada.",
  "settings.autoApprove.tool.edit":
    "Modificar archivos. Permite que el agente cree o edite archivos, incluyendo parches y actualizaciones de múltiples archivos.",
  "settings.autoApprove.tool.glob":
    "Buscar archivos por patrón. Permite la búsqueda de archivos mediante patrones glob (ej. src/**/*.ts).",
  "settings.autoApprove.tool.grep":
    "Buscar en el contenido de archivos. Permite la búsqueda basada en expresiones regulares dentro de los archivos.",
}
