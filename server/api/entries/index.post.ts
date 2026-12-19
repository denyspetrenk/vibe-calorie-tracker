import { MEALS } from '~~/shared/types'
import type { MealKey, UnitKey } from '~~/shared/types'
import { isFutureISO, isValidISO } from '~~/shared/dates'
import { normalizeNutrients } from '~~/shared/nutrients'
import { gramsPerUnit, toGrams } from '~~/shared/units'

function nextSort(userId: number, date: string, meal: MealKey): number {
  const row = useDb().prepare(
    'SELECT COALESCE(MAX(sort), 0) AS m FROM entries WHERE user_id = ? AND date = ? AND meal = ?',
  ).get(userId, date, meal) as { m: number }
  return Number(row?.m || 0) + 1
}

export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const body = (await readBody(event)) || {}
  const db = useDb()

  const date = body.date
  const meal = body.meal as MealKey
  if (!isValidISO(date)) throw createError({ statusCode: 400, statusMessage: 'Invalid date' })
  if (isFutureISO(date)) throw createError({ statusCode: 400, statusMessage: 'Future dates are not allowed' })
  if (!MEALS.includes(meal)) throw createError({ statusCode: 400, statusMessage: 'Invalid meal' })

  let name = String(body.name || '').trim()
  let amountG = Number(body.amountG)
  let quantity = Number(body.quantity)
  let unit = (body.unit || 'g') as UnitKey
  let per100: Record<string, number> = {}
  let foodId: number | null = null
  let source = 'food'

  if (body.quick) {
    const q = body.quick || {}
    name = String(q.name || '').trim() || 'Quick add'
    const totalsForMeal: Record<string, number> = {}
    for (const key of ['calories', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'sodium']) {
      const v = Number(q[key])
      if (Number.isFinite(v) && v > 0) totalsForMeal[key] = v
    }
    const quickAmount = Number(q.amountG)
    if (Number.isFinite(quickAmount) && quickAmount > 0) {
      if (quickAmount > 20000) throw createError({ statusCode: 400, statusMessage: 'Invalid amount' })
      amountG = quickAmount
      quantity = quickAmount
      unit = 'g'
      const factorTo100 = 100 / amountG
      per100 = {}
      for (const [key, value] of Object.entries(totalsForMeal)) {
        per100[key] = Math.round(value * factorTo100 * 1000) / 1000
      }
    } else {
      per100 = totalsForMeal
      amountG = 100
      quantity = 100
      unit = 'g'
    }
    source = 'quick'
  } else {
    if (!body.foodId) throw createError({ statusCode: 400, statusMessage: 'Food is required' })
    const foodRow = getFoodRow(Number(body.foodId), user.id)
    if (!foodRow) throw createError({ statusCode: 404, statusMessage: 'Food not found' })
    foodId = Number(foodRow.id)
    if (!name) name = String(foodRow.name)
    per100 = normalizeNutrients(JSON.parse(foodRow.per100))
    const units = JSON.parse(foodRow.units || '{}') || {}
    const foodForUnits = { servingG: Number(foodRow.serving_g) || 100, units }
    if (Number.isFinite(amountG) && amountG > 0) {
      if (!Number.isFinite(quantity) || quantity <= 0) {
        quantity = amountG / gramsPerUnit(foodForUnits, unit)
      }
    } else {
      if (!Number.isFinite(quantity) || quantity <= 0) quantity = 100
      amountG = toGrams(foodForUnits, quantity, unit)
    }
  }

  if (!Number.isFinite(amountG) || amountG <= 0 || amountG > 20000) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid amount' })
  }
  if (!Number.isFinite(quantity) || quantity < 0) quantity = amountG

  const sort = nextSort(user.id, date, meal)
  const res = db.prepare(
    `INSERT INTO entries (user_id, date, meal, food_id, name, amount_g, quantity, unit, per100, source, sort, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(user.id, date, meal, foodId, name, amountG, quantity, unit, JSON.stringify(per100), source, sort, new Date().toISOString())

  const row = db.prepare('SELECT * FROM entries WHERE id = ?').get(Number(res.lastInsertRowid)) as Record<string, any>
  return { entry: mapEntryRow(row) }
})
