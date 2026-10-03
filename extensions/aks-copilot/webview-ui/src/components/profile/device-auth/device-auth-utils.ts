export const ERROR_LIMIT = 180

export const formatTime = (seconds: number): string => {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${s.toString().padStart(2, "0")}`
}

export function compactError(error: string | undefined, fallback: string) {
  if (!error) return fallback

  const text = error.replace(/\s+/g, " ").trim()
  const html = text.search(/<!doctype html|<html|<head|<body/i)
  const head =
    html >= 0
      ? text
          .slice(0, html)
          .trim()
          .replace(/[\s:,-]+$/, "")
      : text

  if (head.length > 0) {
    if (head.length <= ERROR_LIMIT) return head
    return `${head.slice(0, ERROR_LIMIT).trimEnd()}...`
  }

  const status = text.match(/\b([45]\d{2})\b/)?.[1]
  if (status) return `${fallback} (${status})`
  return fallback
}
