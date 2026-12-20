import { DEFAULT_TIMEZONE, getTodayKey } from '~~/shared/dates'

/** Timezone used for calendar-day keys and daily quota resets. */
export function useAppTimezone(): string {
  const config = useRuntimeConfig()
  return String(config.public.appTimezone || DEFAULT_TIMEZONE)
}

/**
 * Shared reactive "today" key. A client plugin refreshes it on
 * visibilitychange/pageshow so a PWA resumed after midnight switches day.
 */
export function useTodayKey() {
  const tz = useAppTimezone()
  return useState<string>('today-key', () => getTodayKey(tz))
}
