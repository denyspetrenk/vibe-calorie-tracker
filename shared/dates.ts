export function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`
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

export function todayISO(now: Date = new Date()): string {
  return toISO(now)
}

export function isFutureISO(iso: string, now: Date = new Date()): boolean {
  return isValidISO(iso) && iso > todayISO(now)
}

export function clampDateToToday(iso: string): string {
  return isValidISO(iso) && !isFutureISO(iso) ? iso : todayISO()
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
