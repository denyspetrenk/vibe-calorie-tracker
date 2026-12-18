export default defineEventHandler((event) => {
  const user = requireUser(event)
  const id = parseId(getRouterParam(event, 'id'))
  const res = useDb().prepare('DELETE FROM exercises WHERE id = ? AND user_id = ?').run(id, user.id)
  if (!res.changes) throw createError({ statusCode: 404, statusMessage: 'Exercise not found' })
  return { ok: true }
})
