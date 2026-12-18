import { normalizeNutrients } from '~~/shared/nutrients'

function toFoods(rows: Record<string, any>[]) {
  return rows.map(mapFoodRow)
}

export default defineEventHandler((event) => {
  const user = requireUser(event)
  const query = getQuery(event)
  const db = useDb()
  const view = String(query.view || '')
  const q = String(query.q || '').trim().slice(0, 80)
  const limit = Math.min(Math.max(Number(query.limit) || 50, 1), 100)

  const favSelect = `SELECT f.*, CASE WHEN fav.food_id IS NULL THEN 0 ELSE 1 END AS favorite`
  const favJoin = `LEFT JOIN favorites fav ON fav.food_id = f.id AND fav.user_id = ?`

  if (view === 'recent') {
    const rows = db.prepare(
      `SELECT f.*, CASE WHEN fav.food_id IS NULL THEN 0 ELSE 1 END AS favorite, r.last
       FROM (
         SELECT food_id, MAX(created_at) AS last FROM entries
         WHERE user_id = ? AND food_id IS NOT NULL
         GROUP BY food_id ORDER BY last DESC LIMIT ?
       ) r
       JOIN foods f ON f.id = r.food_id
       LEFT JOIN favorites fav ON fav.food_id = f.id AND fav.user_id = ?
       WHERE f.user_id IS NULL OR f.user_id = ?
       ORDER BY r.last DESC`,
    ).all(user.id, limit, user.id, user.id) as Record<string, any>[]
    return { foods: toFoods(rows) }
  }

  if (view === 'favorites') {
    const rows = db.prepare(
      `SELECT f.*, 1 AS favorite FROM favorites fav
       JOIN foods f ON f.id = fav.food_id
       WHERE fav.user_id = ?
       ORDER BY f.name COLLATE NOCASE ASC LIMIT ?`,
    ).all(user.id, limit) as Record<string, any>[]
    return { foods: toFoods(rows) }
  }

  if (q) {
    const like = `%${q.replace(/[%_\\]/g, '')}%`
    const rows = db.prepare(
      `${favSelect}
       FROM foods f ${favJoin}
       WHERE (f.user_id IS NULL OR f.user_id = ?)
         AND (f.name LIKE ? COLLATE NOCASE OR IFNULL(f.name_uk, '') LIKE ? COLLATE NOCASE OR IFNULL(f.brand, '') LIKE ? COLLATE NOCASE)
       ORDER BY favorite DESC, (f.user_id IS NOT NULL) DESC, f.name COLLATE NOCASE ASC
       LIMIT ?`,
    ).all(user.id, user.id, like, like, like, limit) as Record<string, any>[]
    return { foods: toFoods(rows) }
  }

  const rows = db.prepare(
    `${favSelect}
     FROM foods f ${favJoin}
     WHERE f.user_id IS NULL OR f.user_id = ?
     ORDER BY favorite DESC, (f.user_id IS NOT NULL) DESC, f.name COLLATE NOCASE ASC
     LIMIT ?`,
  ).all(user.id, user.id, limit) as Record<string, any>[]
  return { foods: toFoods(rows) }
})
