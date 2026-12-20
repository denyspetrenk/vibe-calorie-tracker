import type { H3Event } from 'h3'
import { DEFAULT_TIMEZONE, getTodayKey, isValidISO } from '~~/shared/dates'

/** Configured calendar timezone (APP_TIMEZONE, defaults to Europe/Kyiv). */
export function appTimezone(event?: H3Event): string {
  const envTz = String(process.env.APP_TIMEZONE || '').trim()
  if (envTz) return envTz
  try {
    const config = event ? useRuntimeConfig(event) : useRuntimeConfig()
    const tz = String((config as { appTimezone?: string }).appTimezone || '').trim()
    return tz || DEFAULT_TIMEZONE
  } catch {
    return DEFAULT_TIMEZONE
  }
}

/** Current calendar day (YYYY-MM-DD) in the app timezone. */
export function appTodayKey(event?: H3Event): string {
  const tz = appTimezone(event)
  try {
    return getTodayKey(tz)
  } catch {
    return getTodayKey(DEFAULT_TIMEZONE)
  }
}

/** Future-date guard evaluated against the app timezone, not the host TZ. */
export function isFutureDate(iso: string, event?: H3Event): boolean {
  return isValidISO(iso) && iso > appTodayKey(event)
}
