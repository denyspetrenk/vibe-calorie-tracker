import type { DayNote } from '~~/shared/types'
import { isValidISO } from '~~/shared/dates'

export default defineEventHandler((event): { notes: DayNote[] } => {
  const user = requireUser(event)
  const locale = getSettings(user.id).locale === 'uk' ? 'uk' : 'en'
  const query = getQuery(event)
  const rawDate = query.date

  let date: string
  if (rawDate === undefined || rawDate === '') {
    date = appTodayKey(event)
  } else {
    if (!isValidISO(rawDate)) {
      throw createError({
        statusCode: 400,
        statusMessage: 'Invalid date',
        message: locale === 'uk' ? 'Некоректна дата.' : 'Invalid date.',
      })
    }
    if (isFutureDate(rawDate, event)) {
      throw createError({
        statusCode: 400,
        statusMessage: 'Future dates are not allowed',
        message: locale === 'uk'
          ? 'Майбутні дати недоступні. Виберіть сьогодні або ранішу дату.'
          : 'Future dates are not allowed. Choose today or an earlier date.',
      })
    }
    date = rawDate
  }

  return { notes: listDayNotes(user.id, date) }
})
