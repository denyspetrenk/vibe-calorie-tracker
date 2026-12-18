export default defineEventHandler((event) => {
  const user = requireUser(event)
  const id = parseId(getRouterParam(event, 'id'))
  const db = useDb()
  const row = db.prepare('SELECT id, user_id FROM foods WHERE id = ?').get(id) as { id: number; user_id: number | null } | undefined
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Food not found' })
  if (row.user_id === null) throw createError({ statusCode: 403, statusMessage: 'Built-in foods cannot be deleted' })
  if (Number(row.user_id) !== user.id) throw createError({ statusCode: 404, statusMessage: 'Food not found' })
  db.prepare('DELETE FROM foods WHERE id = ? AND user_id = ?').run(id, user.id)
  return { ok: true }
})
