import type { CoachMeal, DayNote, DayNoteKind } from '~~/shared/types'
import {
  defaultNoteTitle,
  isCoachMealValue,
  isDayNoteKind,
  normalizeNoteContent,
  normalizeNoteTitle,
  parseNoteDate,
} from '~~/server/utils/notes'

export default defineEventHandler(async (event): Promise<{ note: DayNote }> => {
  const user = requireUser(event)
  const settings = getSettings(user.id)
  const locale = settings.locale === 'uk' ? 'uk' : 'en'
  let body: any = null
  try {
    body = await readBody(event)
  } catch {
    body = null
  }
  body = body && typeof body === 'object' ? body : {}

  const date = parseNoteDate(body.date, event, locale)
  const kind = body.kind
  if (!isDayNoteKind(kind)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Invalid note kind',
      message: locale === 'uk' ? 'Некоректний тип нотатки.' : 'Invalid note type.',
    })
  }

  let meal: CoachMeal | null = null
  const rawMeal = body.meal
  if (rawMeal !== undefined && rawMeal !== null && rawMeal !== '') {
    if (!isCoachMealValue(rawMeal)) {
      throw createError({
        statusCode: 400,
        statusMessage: 'Invalid meal',
        message: locale === 'uk' ? 'Некоректний прийом їжі.' : 'Invalid meal.',
      })
    }
    if (kind === 'meal_suggestion') meal = rawMeal
  }

  const title = normalizeNoteTitle(body.title, defaultNoteTitle(kind, meal, locale), locale)
  const content = normalizeNoteContent(body.content, locale)

  const note = createDayNote(user.id, { date, kind: kind as DayNoteKind, meal, title, content })
  return { note }
})
