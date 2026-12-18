import { unlinkSync } from 'node:fs'
import { join } from 'node:path'

export default defineEventHandler((event) => {
  const user = requireUser(event)
  const id = parseId(getRouterParam(event, 'id'))
  const db = useDb()
  const row = db.prepare('SELECT * FROM videos WHERE id = ? AND user_id = ?').get(id, user.id) as Record<string, any> | undefined
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Video not found' })
  db.prepare('DELETE FROM videos WHERE id = ? AND user_id = ?').run(id, user.id)
  try { unlinkSync(join(dataDir(), 'videos', String(row.filename))) } catch {}
  return { ok: true }
})
