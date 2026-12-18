import { isFutureISO, isValidISO } from '~~/shared/dates'

export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const body = (await readBody(event)) || {}
  const db = useDb()
  const date = body.date
  if (!isValidISO(date)) throw createError({ statusCode: 400, statusMessage: 'Invalid date' })
  if (isFutureISO(date)) throw createError({ statusCode: 400, statusMessage: 'Future dates are not allowed' })
  const name = String(body.name || '').trim().slice(0, 100)
  if (!name) throw createError({ statusCode: 400, statusMessage: 'Name is required' })
  const minutes = Math.max(0, Math.min(1440, Number(body.minutes) || 0))
  const calories = Math.max(0, Math.min(20000, Number(body.calories) || 0))

  const res = db.prepare(
    'INSERT INTO exercises (user_id, date, name, minutes, calories, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(user.id, date, name, minutes, calories, new Date().toISOString())
  const row = db.prepare('SELECT * FROM exercises WHERE id = ?').get(Number(res.lastInsertRowid)) as Record<string, any>
  return { exercise: mapExerciseRow(row) }
})
