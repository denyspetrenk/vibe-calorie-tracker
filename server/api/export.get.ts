import { zipSync, strToU8 } from 'fflate'
import { NUTRIENTS, scaleNutrients } from '~~/shared/nutrients'
import { MEALS } from '~~/shared/types'
import type { MealKey } from '~~/shared/types'
import { toCsv } from '../utils/csv'

function round(v: number, digits = 2): number {
  const p = Math.pow(10, digits)
  return Math.round(v * p) / p
}

export default defineEventHandler((event) => {
  const user = requireUser(event)
  const db = useDb()

  const entries = db.prepare('SELECT * FROM entries WHERE user_id = ? ORDER BY date ASC, sort ASC, id ASC')
    .all(user.id) as Record<string, any>[]
  const exercises = db.prepare('SELECT * FROM exercises WHERE user_id = ? ORDER BY date ASC, id ASC')
    .all(user.id) as Record<string, any>[]
  const weights = db.prepare('SELECT * FROM weights WHERE user_id = ? ORDER BY date ASC')
    .all(user.id) as Record<string, any>[]
  const importedDaily = db.prepare('SELECT * FROM imported_daily WHERE user_id = ? ORDER BY date ASC')
    .all(user.id) as Record<string, any>[]
  const foods = db.prepare(
    'SELECT * FROM foods WHERE user_id IS NULL OR user_id = ? ORDER BY (user_id IS NULL), name COLLATE NOCASE ASC',
  ).all(user.id) as Record<string, any>[]

  const unitHeaders = NUTRIENTS.map((n) => (n.key === 'calories' ? 'Calories' : `${n.labelEn} (${n.unit})`))
  const nutrientRow = (values: Record<string, number>) =>
    NUTRIENTS.map((n) => {
      const v = values[n.key] || 0
      return n.key === 'calories' ? Math.round(v) : round(v, 2)
    })

  // servings.csv
  const mealOrder: Record<string, number> = {}
  MEALS.forEach((m, i) => { mealOrder[m] = i })
  const servingRows: unknown[][] = [['Day', 'Meal', 'Food Name', 'Amount', 'Unit', ...unitHeaders]]
  const dailyTotals = new Map<string, Record<string, number>>()
  const dailyHasEntries = new Set<string>()

  for (const e of entries.sort((a, b) => (a.date === b.date ? ((mealOrder[a.meal] ?? 0) - (mealOrder[b.meal] ?? 0)) || a.sort - b.sort : a.date < b.date ? -1 : 1))) {
    let per100: Record<string, number> = {}
    try { per100 = JSON.parse(e.per100) } catch {}
    const totals = scaleNutrients(per100, Number(e.amount_g))
    servingRows.push([
      e.date,
      String(e.meal).charAt(0).toUpperCase() + String(e.meal).slice(1),
      e.name,
      Number(e.quantity),
      e.unit,
      ...nutrientRow(totals),
    ])
    dailyHasEntries.add(e.date)
    const d = dailyTotals.get(e.date) || {}
    for (const n of NUTRIENTS) d[n.key] = (d[n.key] || 0) + (totals[n.key] || 0)
    dailyTotals.set(e.date, d)
  }

  const exerciseRows: unknown[][] = [['Day', 'Activity', 'Minutes', 'Calories Burned']]
  for (const e of exercises) {
    exerciseRows.push([e.date, e.name, Number(e.minutes), Number(e.calories)])
  }

  const weightRows: unknown[][] = [['Day', 'Weight (kg)', 'Weight (lb)']]
  for (const w of weights) {
    weightRows.push([w.date, Number(w.weight_kg), round(Number(w.weight_kg) * 2.2046226218, 2)])
  }

  const importedMap = new Map<string, Record<string, any>>()
  for (const r of importedDaily) importedMap.set(r.date, r)

  const allDays = new Set<string>([...dailyTotals.keys(), ...importedMap.keys()])
  const dailyRows: unknown[][] = [['Date', 'Calories', 'Protein (g)', 'Fat (g)', 'Carbs (g)', 'Fiber (g)']]
  for (const day of Array.from(allDays).sort()) {
    if (dailyHasEntries.has(day)) {
      const d = dailyTotals.get(day)!
      dailyRows.push([day, Math.round(d.calories || 0), round(d.protein || 0, 2), round(d.fat || 0, 2), round(d.carbs || 0, 2), round(d.fiber || 0, 2)])
    } else {
      const r = importedMap.get(day)!
      dailyRows.push([day, Math.round(Number(r.calories)), round(Number(r.protein), 2), round(Number(r.fat), 2), round(Number(r.carbs), 2), round(Number(r.fiber), 2)])
    }
  }

  const foodRows: unknown[][] = [['Name', 'Brand', 'Source', 'Serving (g)', ...unitHeaders]]
  for (const f of foods) {
    let per100: Record<string, number> = {}
    try { per100 = JSON.parse(f.per100) } catch {}
    foodRows.push([f.name, f.brand || '', f.source, Number(f.serving_g), ...nutrientRow(per100)])
  }

  const readme = [
    'CaloriBOO export',
    `Account: ${user.username}`,
    `Exported: ${new Date().toISOString()}`,
    '',
    'Files:',
    '- servings.csv     — every diary entry with its nutrients (Cronometer-compatible column names)',
    '- exercises.csv    — logged exercise',
    '- biometrics.csv   — weight log',
    '- dailysummary.csv — daily totals (entries, or imported history where no entries exist)',
    '- foods.csv        — foods visible to this account, per 100 g',
    '',
    'The CSV files use UTF-8 with BOM so they open cleanly in Excel and Google Sheets.',
  ].join('\r\n')

  const zip = zipSync({
    'servings.csv': strToU8(toCsv(servingRows)),
    'exercises.csv': strToU8(toCsv(exerciseRows)),
    'biometrics.csv': strToU8(toCsv(weightRows)),
    'dailysummary.csv': strToU8(toCsv(dailyRows)),
    'foods.csv': strToU8(toCsv(foodRows)),
    'README.txt': strToU8(readme),
  }, { level: 6 })

  const today = new Date()
  const stamp = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, '0')}${String(today.getDate()).padStart(2, '0')}`
  setResponseHeader(event, 'Content-Type', 'application/zip')
  setResponseHeader(event, 'Content-Disposition', `attachment; filename="caloriboo-export-${stamp}.zip"`)
  setResponseHeader(event, 'Content-Length', zip.length)
  return Buffer.from(zip)
})
