import { isFutureISO, isValidISO, todayISO } from '~~/shared/dates'
import { computeTargets } from '~~/shared/units'

export default defineEventHandler((event) => {
  const user = requireUser(event)
  const query = getQuery(event)
  const date = isValidISO(query.date) ? query.date : todayISO()
  if (isFutureISO(date)) throw createError({ statusCode: 400, statusMessage: 'Future dates are not allowed' })
  const db = useDb()

  const entries = (db.prepare(
    `SELECT e.*, f.serving_g AS food_serving_g, f.units AS food_units
     FROM entries e LEFT JOIN foods f ON f.id = e.food_id
     WHERE e.user_id = ? AND e.date = ? ORDER BY e.sort ASC, e.id ASC`,
  ).all(user.id, date) as Record<string, any>[]).map(mapEntryRow)

  const exercises = (db.prepare(
    'SELECT * FROM exercises WHERE user_id = ? AND date = ? ORDER BY id ASC',
  ).all(user.id, date) as Record<string, any>[]).map(mapExerciseRow)

  const weightRow = db.prepare(
    'SELECT * FROM weights WHERE user_id = ? AND date = ?',
  ).get(user.id, date) as Record<string, any> | undefined

  const latestWeightRow = db.prepare(
    'SELECT * FROM weights WHERE user_id = ? AND date <= ? ORDER BY date DESC LIMIT 1',
  ).get(user.id, date) as Record<string, any> | undefined

  const importedDaily = db.prepare(
    'SELECT * FROM imported_daily WHERE user_id = ? AND date = ?',
  ).get(user.id, date) as Record<string, any> | undefined

  const settings = getSettings(user.id)

  return {
    date,
    entries,
    exercises,
    weight: weightRow ? mapWeightRow(weightRow) : null,
    latestWeight: latestWeightRow ? mapWeightRow(latestWeightRow) : null,
    importedDaily: importedDaily
      ? {
          calories: Number(importedDaily.calories),
          protein: Number(importedDaily.protein),
          carbs: Number(importedDaily.carbs),
          fat: Number(importedDaily.fat),
          fiber: Number(importedDaily.fiber),
        }
      : null,
    settings,
    targets: computeTargets(settings),
  }
})
