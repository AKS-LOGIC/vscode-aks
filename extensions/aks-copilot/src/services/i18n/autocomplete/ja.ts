export const dict = {
  "aks-copilot:autocomplete.statusBar.enabled": "$(aks-logo) オートコンプリート",
  "aks-copilot:autocomplete.statusBar.snoozed": "一時停止中",
  "aks-copilot:autocomplete.statusBar.warning": "$(warning) オートコンプリート",
  "aks-copilot:autocomplete.statusBar.tooltip.basic": "aks-copilot オートコンプリート",
  "aks-copilot:autocomplete.statusBar.tooltip.noUsableProvider":
    "**オートコンプリートモデルが設定されていません**\n\nオートコンプリートを有効にするには、次の対応プロバイダーのいずれかを含むプロファイルを追加してください: {{providers}}。\n\n[設定を開く]({{command}})",
  "aks-copilot:autocomplete.statusBar.tooltip.completionSummary":
    "{{startTime}} から {{endTime}} までに {{count}} 件の補完を実行し、合計コストは {{cost}} でした。",
  "aks-copilot:autocomplete.statusBar.tooltip.providerInfo":
    "オートコンプリートは {{provider}} 経由の {{model}} によって提供されています。",
  "aks-copilot:autocomplete.statusBar.cost.zero": "$0.00",
  "aks-copilot:autocomplete.statusBar.cost.lessThanCent": "<$0.01",
  "aks-copilot:autocomplete.codeAction.title": "aks-copilot: 提案された編集",
  "aks-copilot:autocomplete.incompatibilityExtensionPopup.message":
    "aks-copilot オートコンプリートは GitHub Copilot との競合によりブロックされています。修正するには、Copilot のインライン提案を無効にする必要があります。",
  "aks-copilot:autocomplete.incompatibilityExtensionPopup.disableCopilot": "Copilot を無効化",
  "aks-copilot:autocomplete.incompatibilityExtensionPopup.disableInlineAssist": "オートコンプリートを無効化",
  "aks-copilot:autocomplete.creditsExhausted.message":
    "aks-copilot オートコンプリートは一時停止されました。考えられる原因: aks_copilot アカウントに残りクレジットがない、または設定済みの API キー (BYOK) がクォータ上限に達しています。オートコンプリートを再開するには、aks_copilot クレジットを追加するか API キー設定を確認してください。",
  "aks-copilot:autocomplete.creditsExhausted.addCredits": "クレジットを追加",
  "aks-copilot:autocomplete.authError.message":
    "aks-copilot オートコンプリートは認証の問題により一時停止されました。考えられる原因: aks_copilot にサインインしていない、または API キー (BYOK) が無効または不足しています。再度サインインするか、プロバイダーの API キー設定を確認してください。",
}
