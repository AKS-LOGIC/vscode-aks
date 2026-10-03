export const dict = {
  "aks-copilot:autocomplete.statusBar.enabled": "$(aks-logo) Autocompletado",
  "aks-copilot:autocomplete.statusBar.snoozed": "pospuesto",
  "aks-copilot:autocomplete.statusBar.warning": "$(warning) Autocompletado",
  "aks-copilot:autocomplete.statusBar.tooltip.basic": "Autocompletado de aks-copilot",
  "aks-copilot:autocomplete.statusBar.tooltip.noUsableProvider":
    "**No hay ningún modelo de autocompletado configurado**\n\nPara habilitar el autocompletado, añade un perfil con uno de estos proveedores compatibles: {{providers}}.\n\n[Abrir configuración]({{command}})",
  "aks-copilot:autocomplete.statusBar.tooltip.completionSummary":
    "Se realizaron {{count}} completados entre {{startTime}} y {{endTime}}, con un coste total de {{cost}}.",
  "aks-copilot:autocomplete.statusBar.tooltip.providerInfo":
    "Autocompletados proporcionados por {{model}} mediante {{provider}}.",
  "aks-copilot:autocomplete.statusBar.cost.zero": "$0.00",
  "aks-copilot:autocomplete.statusBar.cost.lessThanCent": "<$0.01",
  "aks-copilot:autocomplete.codeAction.title": "aks-copilot: Ediciones sugeridas",
  "aks-copilot:autocomplete.incompatibilityExtensionPopup.message":
    "El autocompletado de aks-copilot está bloqueado por un conflicto con GitHub Copilot. Para solucionarlo, debes deshabilitar las sugerencias en línea de Copilot.",
  "aks-copilot:autocomplete.incompatibilityExtensionPopup.disableCopilot": "Deshabilitar Copilot",
  "aks-copilot:autocomplete.incompatibilityExtensionPopup.disableInlineAssist": "Deshabilitar autocompletado",
  "aks-copilot:autocomplete.creditsExhausted.message":
    "El autocompletado de aks-copilot se ha pausado. Posibles causas: tu cuenta de aks_copilot no tiene créditos restantes, o tu clave de API configurada (BYOK) alcanzó su límite de cuota. Agrega créditos de aks_copilot o revisa la configuración de tu clave de API para reanudar el autocompletado.",
  "aks-copilot:autocomplete.creditsExhausted.addCredits": "Añadir créditos",
  "aks-copilot:autocomplete.authError.message":
    "El autocompletado de aks-copilot se ha pausado por un problema de autenticación. Posibles causas: no has iniciado sesión en aks_copilot, o tu clave de API (BYOK) no es válida o falta. Vuelve a iniciar sesión o revisa la configuración de la clave de API de tu proveedor.",
}
