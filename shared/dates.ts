export const DEFAULT_TIMEZONE = 'Europe/Kyiv'

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`
}

/**
 * Calendar day key (YYYY-MM-DD) for a timezone. Defaults to Europe/Kyiv so
 * entries logged between 00:00 and 02:59 local time always land on the
 * current Kyiv day instead of the previous UTC day.
 */
export function getTodayKey(tz: string = DEFAULT_TIMEZONE, now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

/** Hour (0-23) in a timezone. Used for "meal for now" defaults. */
export function getCurrentHour(tz: string = DEFAULT_TIMEZONE, now: Date = new Date()): number {
  const hour = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    hour: '2-digit',
    hour12: false,
  }).format(now)
  return Number(hour) % 24
}

export function toISO(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export function parseISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y || 1970, (m || 1) - 1, d || 1)
}

export function isValidISO(iso: unknown): iso is string {
  return typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(iso) && !Number.isNaN(parseISO(iso).getTime())
}

export function todayISO(now: Date = new Date(), tz: string = DEFAULT_TIMEZONE): string {
  return getTodayKey(tz, now)
}

export function isFutureISO(iso: string, now: Date = new Date(), tz: string = DEFAULT_TIMEZONE): boolean {
  return isValidISO(iso) && iso > todayISO(now, tz)
}

export function clampDateToToday(iso: string, now: Date = new Date(), tz: string = DEFAULT_TIMEZONE): string {
  return isValidISO(iso) && !isFutureISO(iso, now, tz) ? iso : todayISO(now, tz)
}

export function nowISO(): string {
  return new Date().toISOString()
}

export function addDays(iso: string, days: number): string {
  const d = parseISO(iso)
  d.setDate(d.getDate() + days)
  return toISO(d)
}

export function diffDays(a: string, b: string): number {
  const ms = parseISO(a).getTime() - parseISO(b).getTime()
  return Math.round(ms / 86400000)
}

export function intlLocale(locale: string): string {
  return locale === 'uk' ? 'uk-UA' : 'en-US'
}

function capitalize(s: string): string {
  return s ? s.charAt(0).toLocaleUpperCase(intlLocale('uk')) + s.slice(1) : s
}

export function formatLongDate(iso: string, locale: string): string {
  const raw = new Intl.DateTimeFormat(intlLocale(locale), {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(parseISO(iso))
  return locale === 'uk' ? capitalize(raw) : raw
}

export function formatMonthYear(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { month: 'long', year: 'numeric' }).format(parseISO(iso))
}

export function formatShortDate(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { month: 'short', day: 'numeric' }).format(parseISO(iso))
}

export function formatWeekdayShort(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { weekday: 'short' }).format(parseISO(iso))
}

export function dayOfYear(iso: string): number {
  const d = parseISO(iso)
  const start = new Date(d.getFullYear(), 0, 0)
  return Math.floor((d.getTime() - start.getTime()) / 86400000)
}

export function weekdayMon0(iso: string): number {
  const day = parseISO(iso).getDay()
  return (day + 6) % 7
}
