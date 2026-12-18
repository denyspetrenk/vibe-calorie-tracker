import { normalizeNutrients } from '~~/shared/nutrients'

export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const id = parseId(getRouterParam(event, 'id'))
  const body = (await readBody(event)) || {}
  const db = useDb()

  const row = db.prepare('SELECT * FROM foods WHERE id = ? AND (user_id IS NULL OR user_id = ?)').get(id, user.id) as Record<string, any> | undefined
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Food not found' })

  if ('favorite' in body) {
    if (body.favorite) {
      db.prepare('INSERT OR IGNORE INTO favorites (user_id, food_id) VALUES (?, ?)').run(user.id, id)
    } else {
      db.prepare('DELETE FROM favorites WHERE user_id = ? AND food_id = ?').run(user.id, id)
    }
  }

  const owned = row.user_id !== null && Number(row.user_id) === user.id
  if (owned && ['name', 'brand', 'per100', 'servingG', 'units'].some((k) => k in body)) {
    const name = 'name' in body ? String(body.name || '').trim().slice(0, 120) : row.name
    if (!name) throw createError({ statusCode: 400, statusMessage: 'Name is required' })
    const brand = 'brand' in body ? (body.brand ? String(body.brand).trim().slice(0, 80) : null) : row.brand
    const per100 = 'per100' in body ? normalizeNutrients(body.per100) : JSON.parse(row.per100)
    const servingG = 'servingG' in body && Number(body.servingG) > 0 ? Number(body.servingG) : Number(row.serving_g)
    let units = JSON.parse(row.units || '{}') || {}
    if ('units' in body && body.units && typeof body.units === 'object') {
      units = {}
      for (const key of ['piece', 'cup', 'tbsp', 'tsp']) {
        const v = Number(body.units[key])
        if (Number.isFinite(v) && v > 0 && v < 5000) units[key] = v
      }
    }
    db.prepare('UPDATE foods SET name = ?, brand = ?, per100 = ?, serving_g = ?, units = ? WHERE id = ? AND user_id = ?')
      .run(name, brand, JSON.stringify(per100), servingG, JSON.stringify(units), id, user.id)
  }

  const updated = db.prepare(
    `SELECT f.*, CASE WHEN fav.food_id IS NULL THEN 0 ELSE 1 END AS favorite
     FROM foods f LEFT JOIN favorites fav ON fav.food_id = f.id AND fav.user_id = ?
     WHERE f.id = ?`,
  ).get(user.id, id) as Record<string, any>
  return { food: mapFoodRow(updated) }
})
