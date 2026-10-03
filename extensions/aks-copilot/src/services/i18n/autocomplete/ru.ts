export const dict = {
  "aks-copilot:autocomplete.statusBar.enabled": "$(aks-logo) Автодополнение",
  "aks-copilot:autocomplete.statusBar.snoozed": "отложено",
  "aks-copilot:autocomplete.statusBar.warning": "$(warning) Автодополнение",
  "aks-copilot:autocomplete.statusBar.tooltip.basic": "Автодополнение aks-copilot",
  "aks-copilot:autocomplete.statusBar.tooltip.noUsableProvider":
    "**Модель автодополнения не настроена**\n\nЧтобы включить автодополнение, добавьте профиль с одним из этих поддерживаемых провайдеров: {{providers}}.\n\n[Открыть настройки]({{command}})",
  "aks-copilot:autocomplete.statusBar.tooltip.completionSummary":
    "Выполнено {{count}} дополнений с {{startTime}} до {{endTime}}, общая стоимость {{cost}}.",
  "aks-copilot:autocomplete.statusBar.tooltip.providerInfo":
    "Автодополнения предоставляются {{model}} через {{provider}}.",
  "aks-copilot:autocomplete.statusBar.cost.zero": "$0.00",
  "aks-copilot:autocomplete.statusBar.cost.lessThanCent": "<$0.01",
  "aks-copilot:autocomplete.codeAction.title": "aks-copilot: Предлагаемые правки",
  "aks-copilot:autocomplete.incompatibilityExtensionPopup.message":
    "Автодополнение aks-copilot блокируется из-за конфликта с GitHub Copilot. Чтобы исправить это, необходимо отключить встроенные предложения Copilot.",
  "aks-copilot:autocomplete.incompatibilityExtensionPopup.disableCopilot": "Отключить Copilot",
  "aks-copilot:autocomplete.incompatibilityExtensionPopup.disableInlineAssist": "Отключить автодополнение",
  "aks-copilot:autocomplete.creditsExhausted.message":
    "Автодополнение aks-copilot приостановлено. Возможные причины: на вашем аккаунте aks_copilot не осталось кредитов или настроенный API-ключ (BYOK) достиг лимита квоты. Добавьте кредиты aks_copilot или проверьте конфигурацию API-ключа, чтобы возобновить автодополнение.",
  "aks-copilot:autocomplete.creditsExhausted.addCredits": "Добавить кредиты",
  "aks-copilot:autocomplete.authError.message":
    "Автодополнение aks-copilot приостановлено из-за проблемы с аутентификацией. Возможные причины: вы не вошли в aks_copilot или ваш API-ключ (BYOK) недействителен либо отсутствует. Войдите снова или проверьте настройки API-ключа провайдера.",
}
