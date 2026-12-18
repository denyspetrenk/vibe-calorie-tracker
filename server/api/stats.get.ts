import { addDays, isFutureISO, isValidISO, todayISO } from '~~/shared/dates'
import { computeTargets } from '~~/shared/units'
import { scaleNutrients } from '~~/shared/nutrients'

interface DayTotals {
  date: string
  calories: number
  protein: number
  carbs: number
  fat: number
  fiber: number
  burned: number
  logged: boolean
  imported: boolean
}

export default defineEventHandler((event) => {
  const user = requireUser(event)
  const query = getQuery(event)
  const days = [7, 30, 90].includes(Number(query.days)) ? Number(query.days) : 7
  const end = isValidISO(query.end) && !isFutureISO(query.end) ? query.end : todayISO()
  const start = addDays(end, -(days - 1))
  const db = useDb()

  const byDate = new Map<string, DayTotals>()
  for (let i = 0; i < days; i++) {
    const date = addDays(start, i)
    byDate.set(date, { date, calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, burned: 0, logged: false, imported: false })
  }

  const entries = db.prepare(
    'SELECT date, amount_g, per100 FROM entries WHERE user_id = ? AND date >= ? AND date <= ?',
  ).all(user.id, start, end) as Array<{ date: string; amount_g: number; per100: string }>

  for (const e of entries) {
    const day = byDate.get(e.date)
    if (!day) continue
    let per100: Record<string, number> = {}
    try { per100 = JSON.parse(e.per100) } catch { continue }
    const n = scaleNutrients(per100, Number(e.amount_g))
    day.calories += n.calories || 0
    day.protein += n.protein || 0
    day.carbs += n.carbs || 0
    day.fat += n.fat || 0
    day.fiber += n.fiber || 0
    day.logged = true
  }

  const imported = db.prepare(
    'SELECT * FROM imported_daily WHERE user_id = ? AND date >= ? AND date <= ?',
  ).all(user.id, start, end) as Array<Record<string, any>>
  for (const r of imported) {
    const day = byDate.get(r.date)
    if (!day || day.logged) continue
    day.calories = Number(r.calories) || 0
    day.protein = Number(r.protein) || 0
    day.carbs = Number(r.carbs) || 0
    day.fat = Number(r.fat) || 0
    day.fiber = Number(r.fiber) || 0
    day.logged = day.calories > 0
    day.imported = true
  }

  const exercises = db.prepare(
    'SELECT date, SUM(calories) AS cal FROM exercises WHERE user_id = ? AND date >= ? AND date <= ? GROUP BY date',
  ).all(user.id, start, end) as Array<{ date: string; cal: number }>
  for (const e of exercises) {
    const day = byDate.get(e.date)
    if (day) day.burned = Number(e.cal) || 0
  }

  const weights = db.prepare(
    'SELECT date, weight_kg FROM weights WHERE user_id = ? AND date >= ? AND date <= ? ORDER BY date ASC',
  ).all(user.id, addDays(start, -31), end) as Array<{ date: string; weight_kg: number }>

  const series = Array.from(byDate.values()).map((d) => ({
    ...d,
    calories: Math.round(d.calories),
    protein: Math.round(d.protein),
    carbs: Math.round(d.carbs),
    fat: Math.round(d.fat),
    fiber: Math.round(d.fiber),
  }))

  const logged = series.filter((d) => d.logged || d.burned > 0)
  const avg = (key: 'calories' | 'protein' | 'carbs' | 'fat' | 'fiber' | 'burned') =>
    logged.length ? Math.round(logged.reduce((a, d) => a + d[key], 0) / logged.length) : 0

  const settings = getSettings(user.id)
  return {
    range: { start, end, days },
    series,
    weights: weights.map((w) => ({ date: w.date, weightKg: Number(w.weight_kg) })),
    averages: {
      calories: avg('calories'),
      protein: avg('protein'),
      carbs: avg('carbs'),
      fat: avg('fat'),
      fiber: avg('fiber'),
      burned: avg('burned'),
      daysLogged: logged.length,
    },
    targets: computeTargets(settings),
  }
})
