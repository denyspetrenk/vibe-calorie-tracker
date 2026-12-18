import en from '~/i18n/en'
import uk from '~/i18n/uk'
import type { MessageKey } from '~/i18n/en'
import type { MealKey } from '~~/shared/types'

export type AppLocale = 'en' | 'uk'

export function useI18n() {
  const locale = useState<AppLocale>('locale', () => 'en')

  function t(key: MessageKey, params?: Record<string, string | number>): string {
    const dict = locale.value === 'uk' ? uk : en
    let s: string = dict[key] ?? en[key] ?? key
    if (params) {
      for (const k in params) s = s.replaceAll(`{${k}}`, String(params[k]))
    }
    return s
  }

  function setLocale(l: AppLocale) {
    locale.value = l
    if (import.meta.client) {
      document.documentElement.lang = l
      try { localStorage.setItem('caloriboo-locale', l) } catch {}
    }
  }

  function mealLabel(meal: MealKey): string {
    return t(meal)
  }

  function formatNumber(n: number, digits = 0): string {
    const v = Number.isFinite(n) ? n : 0
    return new Intl.NumberFormat(locale.value === 'uk' ? 'uk-UA' : 'en-US', { maximumFractionDigits: digits }).format(v)
  }

  function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }): string {
    const [y, m, d] = iso.split('-').map(Number)
    const date = new Date(y || 1970, (m || 1) - 1, d || 1)
    return new Intl.DateTimeFormat(locale.value === 'uk' ? 'uk-UA' : 'en-US', opts).format(date)
  }

  return { locale, t, setLocale, mealLabel, formatNumber, formatDate }
}
