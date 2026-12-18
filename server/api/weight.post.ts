import { isFutureISO, isValidISO } from '~~/shared/dates'
import { computeTargets } from '~~/shared/units'

export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const body = (await readBody(event)) || {}
  const db = useDb()
  const date = body.date
  if (!isValidISO(date)) throw createError({ statusCode: 400, statusMessage: 'Invalid date' })
  if (isFutureISO(date)) throw createError({ statusCode: 400, statusMessage: 'Future dates are not allowed' })
  const weightKg = Number(body.weightKg)
  if (!Number.isFinite(weightKg) || weightKg < 20 || weightKg > 500) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid weight' })
  }
  const rounded = Math.round(weightKg * 100) / 100

  db.prepare(
    `INSERT INTO weights (user_id, date, weight_kg, created_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id, date) DO UPDATE SET weight_kg = excluded.weight_kg, created_at = excluded.created_at`,
  ).run(user.id, date, rounded, new Date().toISOString())

  const latest = db.prepare(
    'SELECT weight_kg FROM weights WHERE user_id = ? ORDER BY date DESC LIMIT 1',
  ).get(user.id) as { weight_kg: number } | undefined
  if (latest) {
    db.prepare('UPDATE settings SET weight_kg = ? WHERE user_id = ?').run(Number(latest.weight_kg), user.id)
  }

  const weight = mapWeightRow(db.prepare('SELECT * FROM weights WHERE user_id = ? AND date = ?').get(user.id, date) as Record<string, any>)
  const settings = getSettings(user.id)
  return { weight, settings, targets: computeTargets(settings) }
})
