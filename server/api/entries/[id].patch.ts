import { MEALS } from '~~/shared/types'
import type { MealKey, UnitKey } from '~~/shared/types'
import { isFutureISO, isValidISO } from '~~/shared/dates'
import { gramsPerUnit, toGrams } from '~~/shared/units'

export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const id = parseId(getRouterParam(event, 'id'))
  const body = (await readBody(event)) || {}
  const db = useDb()

  const row = db.prepare('SELECT * FROM entries WHERE id = ? AND user_id = ?').get(id, user.id) as Record<string, any> | undefined
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Entry not found' })

  let date = row.date as string
  let meal = row.meal as MealKey
  let name = row.name as string
  let amountG = Number(row.amount_g)
  let quantity = Number(row.quantity)
  let unit = row.unit as UnitKey

  if ('date' in body) {
    if (!isValidISO(body.date)) throw createError({ statusCode: 400, statusMessage: 'Invalid date' })
    date = body.date
  }
  if (isFutureISO(date)) throw createError({ statusCode: 400, statusMessage: 'Future dates are not allowed' })
  if ('meal' in body) {
    if (!MEALS.includes(body.meal)) throw createError({ statusCode: 400, statusMessage: 'Invalid meal' })
    meal = body.meal
  }
  if ('name' in body) {
    const n = String(body.name || '').trim()
    if (n) name = n.slice(0, 200)
  }
  if ('unit' in body) unit = body.unit as UnitKey
  if ('quantity' in body) quantity = Number(body.quantity)
  if ('amountG' in body) amountG = Number(body.amountG)

  // If the client changed quantity/unit without sending grams, convert it here.
  if ('amountG' in body && Number.isFinite(amountG) && amountG > 0) {
    if (!('quantity' in body) || !Number.isFinite(quantity) || quantity <= 0) {
      const perUnit = quantity > 0 ? Number(row.amount_g) / Number(row.quantity) : amountG
      quantity = amountG / (perUnit || 1)
    }
  } else if ('quantity' in body || 'unit' in body) {
    const foodRow = row.food_id ? getFoodRow(Number(row.food_id), user.id) : null
    const units = foodRow ? (JSON.parse(foodRow.units || '{}') || {}) : {}
    const servingG = foodRow ? Number(foodRow.serving_g) || 100 : 100
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw createError({ statusCode: 400, statusMessage: 'Invalid quantity' })
    }
    amountG = toGrams({ servingG, units }, quantity, unit)
  } else if (!Number.isFinite(amountG)) {
    amountG = Number(row.amount_g)
  }

  if (!Number.isFinite(amountG) || amountG <= 0 || amountG > 20000) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid amount' })
  }
  if (!Number.isFinite(quantity) || quantity < 0) quantity = amountG

  db.prepare(
    'UPDATE entries SET date = ?, meal = ?, name = ?, amount_g = ?, quantity = ?, unit = ? WHERE id = ? AND user_id = ?',
  ).run(date, meal, name, amountG, quantity, unit, id, user.id)

  const updated = db.prepare('SELECT * FROM entries WHERE id = ?').get(id) as Record<string, any>
  return { entry: mapEntryRow(updated) }
})
