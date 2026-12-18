export default defineEventHandler((event) => {
  const user = requireUser(event)
  const id = parseId(getRouterParam(event, 'id'))
  const res = useDb().prepare('DELETE FROM entries WHERE id = ? AND user_id = ?').run(id, user.id)
  if (!res.changes) throw createError({ statusCode: 404, statusMessage: 'Entry not found' })
  return { ok: true }
})
