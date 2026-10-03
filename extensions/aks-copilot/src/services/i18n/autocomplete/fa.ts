// English runtime translations for autocomplete (aks-copilot:autocomplete.* namespace)
// Source: src/i18n/locales/en/aks-copilot.json → "autocomplete" section

export const dict = {
  "aks-copilot:autocomplete.statusBar.enabled": "$(aks-logo) تکمیل خودکار",
  "aks-copilot:autocomplete.statusBar.snoozed": "به تعویق افتاده",
  "aks-copilot:autocomplete.statusBar.warning": "$(warning) تکمیل خودکار",
  "aks-copilot:autocomplete.statusBar.tooltip.basic": "تکمیل خودکار aks-copilot",
  "aks-copilot:autocomplete.statusBar.tooltip.noUsableProvider":
    "**هیچ مدل تکمیل خودکاری پیکربندی نشده است**\n\nبرای فعال‌سازی تکمیل خودکار، یک پروفایل با یکی از ارائه‌دهندگان پشتیبانی‌شده زیر اضافه کنید: {{providers}}.\n\n[باز کردن تنظیمات]({{command}})",
  "aks-copilot:autocomplete.statusBar.tooltip.completionSummary":
    "{{count}} تکمیل بین {{startTime}} و {{endTime}} انجام شد، با هزینه کل {{cost}}.",
  "aks-copilot:autocomplete.statusBar.tooltip.providerInfo":
    "تکمیل خودکار توسط {{model}} از طریق {{provider}} ارائه می‌شود.",
  "aks-copilot:autocomplete.statusBar.cost.zero": "۰.۰۰$",
  "aks-copilot:autocomplete.statusBar.cost.lessThanCent": "<۰.۰۱$",
  "aks-copilot:autocomplete.codeAction.title": "aks-copilot: ویرایش‌های پیشنهادی",
  "aks-copilot:autocomplete.incompatibilityExtensionPopup.message":
    "تکمیل خودکار aks-copilot به دلیل تعارض با GitHub Copilot مسدود شده است. برای رفع این مشکل، باید پیشنهادات درون‌خطی Copilot را غیرفعال کنید.",
  "aks-copilot:autocomplete.incompatibilityExtensionPopup.disableCopilot": "غیرفعال کردن Copilot",
  "aks-copilot:autocomplete.incompatibilityExtensionPopup.disableInlineAssist": "غیرفعال کردن تکمیل خودکار",
  "aks-copilot:autocomplete.creditsExhausted.message":
    "تکمیل خودکار aks-copilot متوقف شده است. دلایل احتمالی: حساب aks_copilot شما اعتبار کافی ندارد، یا کلید API پیکربندی‌شده (BYOK) به سقف مجاز خود رسیده است. برای از سرگیری تکمیل خودکار، اعتبار aks_copilot اضافه کنید یا تنظیمات کلید API خود را بررسی کنید.",
  "aks-copilot:autocomplete.creditsExhausted.addCredits": "افزودن اعتبار",
  "aks-copilot:autocomplete.authError.message":
    "تکمیل خودکار aks-copilot به دلیل مشکل احراز هویت متوقف شده است. دلایل احتمالی: وارد aks_copilot نشده‌اید، یا کلید API (BYOK) شما نامعتبر یا وارد نشده است. لطفاً دوباره وارد شوید یا تنظیمات کلید API ارائه‌دهنده خود را بررسی کنید.",
}
