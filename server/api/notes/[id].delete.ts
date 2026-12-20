export default defineEventHandler((event) => {
  const user = requireUser(event)
  const id = parseId(getRouterParam(event, 'id'))
  const deleted = deleteDayNote(user.id, id)
  if (!deleted) {
    const locale = getSettings(user.id).locale === 'uk' ? 'uk' : 'en'
    throw createError({
      statusCode: 404,
      statusMessage: 'Note not found',
      message: locale === 'uk' ? 'Нотатку не знайдено.' : 'Note not found.',
    })
  }
  return { ok: true }
})
