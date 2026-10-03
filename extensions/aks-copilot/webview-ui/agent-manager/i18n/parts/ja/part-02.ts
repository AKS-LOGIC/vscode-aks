// aks-copilot i18n chunk for ja (3/3)
export const part02 = {
  "agentManager.worktree.restore": "worktree を復元",
  "agentManager.worktree.removeKeepSessions": "削除してセッションを保持",
  "agentManager.orphans.resolve": "解決…",
  "agentManager.orphans.summaryCount": "{{count}} 件の残された worktree フォルダー",
  "agentManager.orphans.summarySize": "{{count}} 件の残された worktree フォルダー · {{size}}",
  "agentManager.orphans.calculating": "サイズを計算中…",
  "agentManager.orphans.sizeUnknown": "不明",
  "agentManager.orphans.dialogTitle": "残された worktree フォルダー",
  "agentManager.orphans.helpIntro":
    "aks_copilot は作成した worktree をすべて、このリポジトリの .kilo/worktrees フォルダー内に保存します。以下のフォルダーはそのフォルダー内にありますが、git はいずれも worktree として認識していないため、どこからも使用されていません。",
  "agentManager.orphans.helpCheckout":
    "git チェックアウトが残っていると表示されているフォルダーには、まだ .git エントリがあり、コミットされていない作業が含まれている可能性があります。これらは選択されていないため、削除する前に開いて内容を確認してください。",
  "agentManager.orphans.helpCauses":
    "残されたフォルダーは通常、中断された削除、aks_copilot の外で削除された worktree、または削除後にフォルダーへ書き込んだツールが原因で発生します。実行中の削除はここには表示されません。",
  "agentManager.orphans.helpDelete":
    "削除すると、選択したフォルダーはゴミ箱を経由せずにディスクから完全に削除されます。ブランチや使用中の worktree には影響しません。サイズは各フォルダーが現在ディスク上で占めている容量です。",
  "agentManager.orphans.helpMore": "さらに表示",
  "agentManager.orphans.helpLess": "表示を減らす",
  "agentManager.orphans.columnPath": "パス",
  "agentManager.orphans.columnSize": "サイズ",
  "agentManager.orphans.columnContents": "内容",
  "agentManager.orphans.checkoutWarning": "git チェックアウトが残っています",
  "agentManager.orphans.footerSelected": "{{count}} 件選択 · {{size}}",
  "agentManager.orphans.footerCheckouts": "{{count}} 件はまだ git チェックアウトを含んでいます",
  "agentManager.orphans.reveal": "OSで表示",
  "agentManager.orphans.revealMac": "Finderで表示",
  "agentManager.orphans.revealWindows": "エクスプローラーで表示",
  "agentManager.orphans.revealLinux": "ファイルで表示",
  "agentManager.orphans.deleteButton": "{{count}} 個のフォルダーを削除 ({{size}})",
  "agentManager.orphans.cancel": "キャンセル",
  "agentManager.error.title": "Agent Manager エラー",
}
