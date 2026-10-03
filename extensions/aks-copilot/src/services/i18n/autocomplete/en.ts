// English runtime translations for autocomplete (aks-copilot:autocomplete.* namespace)
// Source: src/i18n/locales/en/aks-copilot.json → "autocomplete" section

export const dict = {
  "aks-copilot:autocomplete.statusBar.enabled": "$(aks-logo) Autocomplete",
  "aks-copilot:autocomplete.statusBar.snoozed": "snoozed",
  "aks-copilot:autocomplete.statusBar.warning": "$(warning) Autocomplete",
  "aks-copilot:autocomplete.statusBar.tooltip.basic": "aks-copilot Autocomplete",
  "aks-copilot:autocomplete.statusBar.tooltip.noUsableProvider":
    "**No autocomplete model configured**\n\nTo enable autocomplete, add a profile with one of these supported providers: {{providers}}.\n\n[Open Settings]({{command}})",
  "aks-copilot:autocomplete.statusBar.tooltip.completionSummary":
    "Performed {{count}} completions between {{startTime}} and {{endTime}}, for a total cost of {{cost}}.",
  "aks-copilot:autocomplete.statusBar.tooltip.providerInfo": "Autocompletions provided by {{model}} via {{provider}}.",
  "aks-copilot:autocomplete.statusBar.cost.zero": "$0.00",
  "aks-copilot:autocomplete.statusBar.cost.lessThanCent": "<$0.01",
  "aks-copilot:autocomplete.codeAction.title": "aks-copilot: Suggested Edits",
  "aks-copilot:autocomplete.incompatibilityExtensionPopup.message":
    "The aks-copilot Autocomplete is being blocked by a conflict with GitHub Copilot. To fix this, you must disable Copilot's inline suggestions.",
  "aks-copilot:autocomplete.incompatibilityExtensionPopup.disableCopilot": "Disable Copilot",
  "aks-copilot:autocomplete.incompatibilityExtensionPopup.disableInlineAssist": "Disable Autocomplete",
  "aks-copilot:autocomplete.creditsExhausted.message":
    "aks-copilot Autocomplete has been paused. Possible causes: your aks_copilot account has no remaining credits, or your configured API key (BYOK) has reached its quota limit. Add aks_copilot credits or check your API key configuration to resume autocomplete.",
  "aks-copilot:autocomplete.creditsExhausted.addCredits": "Add Credits",
  "aks-copilot:autocomplete.authError.message":
    "aks-copilot Autocomplete has been paused due to an authentication issue. Possible causes: you are not signed in to aks_copilot, or your API key (BYOK) is invalid or missing. Please sign in again or check your provider API key settings.",
}
