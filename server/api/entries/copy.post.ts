import { MEALS } from '~~/shared/types'
import type { MealKey } from '~~/shared/types'
import { isValidISO } from '~~/shared/dates'

export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const body = (await readBody(event)) || {}
  const db = useDb()

  const fromDate = body.fromDate
  const toDate = body.toDate
  if (!isValidISO(fromDate) || !isValidISO(toDate)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid dates' })
  }
  if (isFutureDate(fromDate, event) || isFutureDate(toDate, event)) {
    throw createError({ statusCode: 400, statusMessage: 'Future dates are not allowed' })
  }
  const fromMeal = MEALS.includes(body.fromMeal) ? (body.fromMeal as MealKey) : null
  const toMeal = MEALS.includes(body.toMeal) ? (body.toMeal as MealKey) : null

  const rows = (fromMeal
    ? db.prepare('SELECT * FROM entries WHERE user_id = ? AND date = ? AND meal = ? ORDER BY sort ASC, id ASC').all(user.id, fromDate, fromMeal)
    : db.prepare('SELECT * FROM entries WHERE user_id = ? AND date = ? ORDER BY sort ASC, id ASC').all(user.id, fromDate)) as Record<string, any>[]

  if (!rows.length) return { copied: 0 }

  const maxRows = db.prepare(
    'SELECT meal, COALESCE(MAX(sort), 0) AS m FROM entries WHERE user_id = ? AND date = ? GROUP BY meal',
  ).all(user.id, toDate) as Array<{ meal: string; m: number }>
  const maxByMeal: Record<string, number> = {}
  for (const r of maxRows) maxByMeal[r.meal] = Number(r.m || 0)

  const insert = db.prepare(
    `INSERT INTO entries (user_id, date, meal, food_id, name, amount_g, quantity, unit, per100, source, sort, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  const now = new Date().toISOString()

  db.exec('BEGIN')
  try {
    for (const row of rows) {
      const meal = (toMeal || row.meal) as MealKey
      maxByMeal[meal] = (maxByMeal[meal] || 0) + 1
      insert.run(user.id, toDate, meal, row.food_id, row.name, row.amount_g, row.quantity, row.unit, row.per100, row.source, maxByMeal[meal], now)
    }
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
  return { copied: rows.length }
})
