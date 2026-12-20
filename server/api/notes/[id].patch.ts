import type { DayNote } from '~~/shared/types'
import { normalizeNoteContent, normalizeNoteTitle } from '~~/server/utils/notes'

export default defineEventHandler(async (event): Promise<{ note: DayNote }> => {
  const user = requireUser(event)
  const settings = getSettings(user.id)
  const locale = settings.locale === 'uk' ? 'uk' : 'en'
  const id = parseId(getRouterParam(event, 'id'))

  const existing = getDayNote(user.id, id)
  if (!existing) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Note not found',
      message: locale === 'uk' ? 'Нотатку не знайдено.' : 'Note not found.',
    })
  }

  let body: any = null
  try {
    body = await readBody(event)
  } catch {
    body = null
  }
  body = body && typeof body === 'object' ? body : {}

  const hasTitle = Object.prototype.hasOwnProperty.call(body, 'title') && body.title !== undefined
  const hasContent = Object.prototype.hasOwnProperty.call(body, 'content') && body.content !== undefined

  const title = hasTitle ? normalizeNoteTitle(body.title, existing.title, locale) : existing.title
  const content = hasContent ? normalizeNoteContent(body.content, locale) : existing.content

  if (title === existing.title && content === existing.content) {
    return { note: existing }
  }

  const note = updateDayNote(user.id, id, { title, content })
  if (!note) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Note not found',
      message: locale === 'uk' ? 'Нотатку не знайдено.' : 'Note not found.',
    })
  }
  return { note }
})
