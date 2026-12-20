import { getTodayKey } from '~~/shared/dates'

/**
 * Keeps the shared today key in sync when an installed PWA is resumed.
 * iOS may keep a standalone window alive for days, so visibilitychange and
 * pageshow are the reliable signals (no polling, no jitter).
 */
export default defineNuxtPlugin(() => {
  const tz = useAppTimezone()
  const today = useState<string>('today-key', () => getTodayKey(tz))

  const refresh = () => {
    const next = getTodayKey(tz)
    if (next !== today.value) today.value = next
  }

  const onVisibility = () => {
    if (document.visibilityState === 'visible') refresh()
  }

  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('pageshow', refresh)
  window.addEventListener('focus', refresh)

  // Catch the case where the app was loaded from bfcache after midnight.
  refresh()
})
