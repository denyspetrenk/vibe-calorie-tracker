import type { H3Event } from 'h3'
import type { CoachMeal, DayNoteKind } from '~~/shared/types'
import { COACH_MEALS } from '~~/shared/types'
import { isValidISO } from '~~/shared/dates'

export const NOTE_TITLE_MAX = 160
export const NOTE_CONTENT_MAX = 8000

const NOTE_KINDS: DayNoteKind[] = ['meal_suggestion', 'day_summary', 'custom']

const MEAL_TITLES: Record<CoachMeal, { en: string; uk: string }> = {
  breakfast: { en: 'Breakfast idea', uk: 'Ідея сніданку' },
  lunch: { en: 'Lunch idea', uk: 'Ідея обіду' },
  dinner: { en: 'Dinner idea', uk: 'Ідея вечері' },
  snacks: { en: 'Snack idea', uk: 'Ідея перекусу' },
}

export function isDayNoteKind(value: unknown): value is DayNoteKind {
  return NOTE_KINDS.includes(value as DayNoteKind)
}

export function isCoachMealValue(value: unknown): value is CoachMeal {
  return typeof value === 'string' && (COACH_MEALS as readonly string[]).includes(value)
}

export function parseNoteDate(raw: unknown, event: H3Event, locale: 'en' | 'uk'): string {
  if (!isValidISO(raw)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Invalid date',
      message: locale === 'uk' ? 'Некоректна дата.' : 'Invalid date.',
    })
  }
  if (isFutureDate(raw, event)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Future dates are not allowed',
      message: locale === 'uk'
        ? 'Майбутні дати недоступні. Виберіть сьогодні або ранішу дату.'
        : 'Future dates are not allowed. Choose today or an earlier date.',
    })
  }
  return raw
}

export function defaultNoteTitle(kind: DayNoteKind, meal: CoachMeal | null, locale: 'en' | 'uk'): string {
  if (kind === 'meal_suggestion' && meal) return MEAL_TITLES[meal][locale]
  if (kind === 'day_summary') return locale === 'uk' ? 'Підсумок дня' : 'Day summary'
  return locale === 'uk' ? 'Нотатка' : 'Note'
}

export function normalizeNoteTitle(raw: unknown, fallback: string, locale: 'en' | 'uk'): string {
  const title = String(raw ?? '').trim()
  if (!title) return fallback
  if (title.length > NOTE_TITLE_MAX) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Title is too long',
      message: locale === 'uk'
        ? `Заголовок задовгий (максимум ${NOTE_TITLE_MAX} символів).`
        : `Title is too long (maximum ${NOTE_TITLE_MAX} characters).`,
    })
  }
  return title
}

export function normalizeNoteContent(raw: unknown, locale: 'en' | 'uk'): string {
  const content = String(raw ?? '').trim()
  if (!content) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Note content is required',
      message: locale === 'uk' ? 'Текст нотатки не може бути порожнім.' : 'Note text cannot be empty.',
    })
  }
  if (content.length > NOTE_CONTENT_MAX) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Note content is too long',
      message: locale === 'uk'
        ? `Текст нотатки задовгий (максимум ${NOTE_CONTENT_MAX} символів).`
        : `Note text is too long (maximum ${NOTE_CONTENT_MAX} characters).`,
    })
  }
  return content
}
