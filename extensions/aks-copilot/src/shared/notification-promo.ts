/**
 * Decide which Cloud notifications the product may show.
 *
 * The notification payload has no category field (only id, title, message,
 * action, showIn, suggestModelId), and the feed is dominated by marketing
 * campaigns (team trials, aks_copilot Pass, credit upsells, cross-product promos).
 * The product shows no promotional banners, so the rule is an allowlist:
 * a notification is shown only when it is operational.
 *
 * Operational means one of:
 *   - it carries a model suggestion (functional),
 *   - its id is a local/system notice (`kilo.local.*`),
 *   - its text is about an error, outage, security, or migration.
 *
 * A marketing deny-list runs on top, so a campaign that sneaks past the
 * allowlist (for example by wording itself like an error) is still dropped.
 */

export interface NotificationLike {
  id?: string
  title: string
  message: string
  actionText?: string
  actionURL?: string
  suggestModelId?: string
}

const SYSTEM_ID = /^kilo\.local\./

const OPERATIONAL_PATTERNS: RegExp[] = [
  /\bdeprecated\b/i,
  /\bdeprecation\b/i,
  /\bno longer\b/i,
  /\bmigrat/i,
  /\bbreaking\b/i,
  /\bsecurity\b/i,
  /\bvulnerab/i,
  /\boutage\b/i,
  /\bincident\b/i,
  /\bmaintenance\b/i,
  /\bunavailable\b/i,
  /\bdegraded\b/i,
  /\bfailed\b/i,
  /\berror\b/i,
  /\baction required\b/i,
]

const PROMO_PATTERNS: RegExp[] = [
  /\bfree (for )?\d+\s*days?\b/i,
  /\b\d+\s*days? free\b/i,
  /\bfree trial\b/i,
  /\btrial\b/i,
  /\bupgrade\b/i,
  /\bget started\b/i,
  /\bsign ?up\b/i,
  /\busage analytics\b/i,
  /\bbilling\b/i,
  /\bpricing\b/i,
  /\bsubscribe\b/i,
  /\bdiscount\b/i,
  /\bcoupon\b/i,
  /%\s*off\b/i,
  /\bscale ai\b/i,
  /\bper (seat|month|user|year)\b/i,
  /\bteam plan\b/i,
  /\bpaid plan\b/i,
  /\bcredit(s)?\b/i,
  /\bbalance\b/i,
  /\btop ?up\b/i,
  /\badd (credits?|funds?)\b/i,
  /\bbuy\b/i,
]

const PROMO_URL = /\/(pricing|upgrade|subscribe|billing|checkout|credits?|teams?|organizations?)(\/|$|\?)/i

export function isOperationalNotification(item: NotificationLike): boolean {
  if (item.suggestModelId) return true
  if (item.id && SYSTEM_ID.test(item.id)) return true
  const text = `${item.title} ${item.message}`
  return OPERATIONAL_PATTERNS.some((pattern) => pattern.test(text))
}

export function isPromotionalNotification(item: NotificationLike): boolean {
  const url = item.actionURL ?? ""
  if (url && PROMO_URL.test(url)) return true
  const text = `${item.title} ${item.message} ${item.actionText ?? ""}`
  return PROMO_PATTERNS.some((pattern) => pattern.test(text))
}

/** A notification may reach the UI only when it is operational and not a promo. */
export function shouldShowNotification(item: NotificationLike): boolean {
  return isOperationalNotification(item) && !isPromotionalNotification(item)
}
