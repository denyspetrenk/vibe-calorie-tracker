import { normalizeNutrients } from '~~/shared/nutrients'

export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const body = (await readBody(event)) || {}
  const db = useDb()

  const name = String(body.name || '').trim().slice(0, 120)
  if (!name) throw createError({ statusCode: 400, statusMessage: 'Name is required' })

  const per100 = normalizeNutrients(body.per100)
  const servingG = Number(body.servingG) > 0 ? Number(body.servingG) : 100
  const units: Record<string, number> = {}
  if (body.units && typeof body.units === 'object') {
    for (const key of ['piece', 'cup', 'tbsp', 'tsp']) {
      const v = Number(body.units[key])
      if (Number.isFinite(v) && v > 0 && v < 5000) units[key] = v
    }
  }
  const brand = body.brand ? String(body.brand).trim().slice(0, 80) : null
  const favorite = body.favorite ? 1 : 0

  const res = db.prepare(
    `INSERT INTO foods (user_id, name, name_uk, brand, source, per100, serving_g, units, favorite, created_at)
     VALUES (?, ?, ?, ?, 'custom', ?, ?, ?, 0, ?)`,
  ).run(user.id, name, null, brand, JSON.stringify(per100), servingG, JSON.stringify(units), new Date().toISOString())
  const id = Number(res.lastInsertRowid)
  if (favorite) {
    db.prepare('INSERT OR IGNORE INTO favorites (user_id, food_id) VALUES (?, ?)').run(user.id, id)
  }
  const row = db.prepare('SELECT *, ? AS favorite FROM foods WHERE id = ?').get(favorite, id) as Record<string, any>
  return { food: mapFoodRow(row) }
})
