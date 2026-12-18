import { MEALS } from '~~/shared/types'
import type { MealKey } from '~~/shared/types'
import { isFutureISO, isValidISO } from '~~/shared/dates'

export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const id = parseId(getRouterParam(event, 'id'))
  const body = (await readBody(event)) || {}
  const db = useDb()

  const row = db.prepare('SELECT * FROM entries WHERE id = ? AND user_id = ?').get(id, user.id) as Record<string, any> | undefined
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Entry not found' })

  const date = isValidISO(body.date) ? body.date : row.date
  if (isFutureISO(date)) throw createError({ statusCode: 400, statusMessage: 'Future dates are not allowed' })
  const meal = MEALS.includes(body.meal) ? (body.meal as MealKey) : row.meal
  const sortRow = db.prepare(
    'SELECT COALESCE(MAX(sort), 0) AS m FROM entries WHERE user_id = ? AND date = ? AND meal = ?',
  ).get(user.id, date, meal) as { m: number }

  const res = db.prepare(
    `INSERT INTO entries (user_id, date, meal, food_id, name, amount_g, quantity, unit, per100, source, sort, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    user.id, date, meal, row.food_id, row.name, row.amount_g, row.quantity, row.unit, row.per100, row.source,
    Number(sortRow?.m || 0) + 1, new Date().toISOString(),
  )
  const copy = db.prepare('SELECT * FROM entries WHERE id = ?').get(Number(res.lastInsertRowid)) as Record<string, any>
  return { entry: mapEntryRow(copy) }
})
