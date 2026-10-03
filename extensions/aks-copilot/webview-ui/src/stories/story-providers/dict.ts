/** @jsxImportSource solid-js */
import { pluralCategory, pluralKey } from "@aks-copilot/ui/context"
import type { UiI18nPluralKey } from "@aks-copilot/ui/context"
import { dict as uiEn } from "@aks-copilot/ui/i18n/en"
import { dict as appEn } from "../../i18n/en"
import { dict as amEn } from "../../../agent-manager/i18n/en"
import { dict as kiloEn } from "@aks-copilot/i18n/en"
import { resolveTemplate } from "../../context/language-utils"

const dict: Record<string, string> = { ...appEn, ...amEn, ...uiEn, ...kiloEn }

/** Story-local translator. Usable outside the provider tree, unlike useLanguage. */
export function t(key: string, params?: Record<string, string | number | boolean | undefined>) {
  return resolveTemplate(dict[key] ?? key, params)
}

export const plural = (key: UiI18nPluralKey, count: number, params?: Record<string, string | number | boolean>) =>
  t(pluralKey(key, pluralCategory("en", count)), { ...params, count })
