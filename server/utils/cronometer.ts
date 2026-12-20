import { NUTRIENTS, normalizeNutrients } from '~~/shared/nutrients'
import { MEALS } from '~~/shared/types'
import type { MealKey, UnitKey } from '~~/shared/types'
import { DEFAULT_TIMEZONE, addDays, isFutureISO, isValidISO, pad2, toISO } from '~~/shared/dates'
import { normHeader, parseCsv, parseNumberCell } from './csv'

export type CronFileType = 'servings' | 'exercises' | 'biometrics' | 'dailysummary' | 'unknown'

interface ServingRecord {
  date: string
  meal: MealKey
  name: string
  amountG: number
  quantity: number
  unit: UnitKey
  per100: Record<string, number>
}
interface ExerciseRecord { date: string; name: string; minutes: number; calories: number }
interface WeightRecord { date: string; weightKg: number }
interface DailyRecord { date: string; calories: number; protein: number; carbs: number; fat: number; fiber: number }

export interface AnalyzedFile {
  name: string
  type: CronFileType
  rowCount: number
  skipped: number
  errors: string[]
  servings: ServingRecord[]
  exercises: ExerciseRecord[]
  weights: WeightRecord[]
  daily: DailyRecord[]
}

const HEADER_TO_NUTRIENT: Record<string, string> = {}
for (const n of NUTRIENTS) {
  for (const name of [n.labelEn, ...(n.aliases || [])]) {
    HEADER_TO_NUTRIENT[normHeader(name)] = n.key
  }
}
HEADER_TO_NUTRIENT['energy kcal'] = 'calories'
HEADER_TO_NUTRIENT['calories kcal'] = 'calories'

function findCol(norm: string[], candidates: string[]): number {
  for (const c of candidates) {
    const idx = norm.indexOf(c)
    if (idx >= 0) return idx
  }
  return -1
}

export function parseCronometerDate(raw: unknown): string | null {
  const t = String(raw ?? '').trim()
  if (!t) return null
  const iso = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(t)
  if (iso) {
    const y = Number(iso[1]), m = Number(iso[2]), d = Number(iso[3])
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) return `${y}-${pad2(m)}-${pad2(d)}`
  }
  const slash = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/.exec(t)
  if (slash) {
    let m = Number(slash[1]), d = Number(slash[2])
    const y = Number(slash[3])
    if (m > 12 && d <= 12) [m, d] = [d, m]
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) return `${y}-${pad2(m)}-${pad2(d)}`
  }
  const d = new Date(t)
  if (!Number.isNaN(d.getTime()) && d.getFullYear() > 1990 && d.getFullYear() < 2100) return toISO(d)
  return null
}

function mapMeal(raw: unknown): MealKey {
  const s = String(raw ?? '').toLowerCase()
  if (s.includes('breakfast')) return 'breakfast'
  if (s.includes('lunch')) return 'lunch'
  if (s.includes('dinner') || s.includes('supper')) return 'dinner'
  if (s.includes('supplement')) return 'supplements'
  return 'snacks'
}

function mapUnit(raw: unknown): { unit: UnitKey; factor: number } {
  const u = String(raw ?? '').toLowerCase().replace(/\./g, '').trim()
  if (!u || ['g', 'gram', 'grams', 'gm', 'gms'].includes(u)) return { unit: 'g', factor: 1 }
  if (['kg', 'kilogram', 'kilograms'].includes(u)) return { unit: 'g', factor: 1000 }
  if (['oz', 'ounce', 'ounces'].includes(u)) return { unit: 'oz', factor: 28.349523125 }
  if (['lb', 'lbs', 'pound', 'pounds'].includes(u)) return { unit: 'g', factor: 453.59237 }
  if (['ml', 'milliliter', 'milliliters', 'millilitre', 'millilitres', 'cc'].includes(u)) return { unit: 'ml', factor: 1 }
  if (['cup', 'cups'].includes(u)) return { unit: 'cup', factor: 240 }
  if (['tbsp', 'tablespoon', 'tablespoons', 'tbs'].includes(u)) return { unit: 'tbsp', factor: 15 }
  if (['tsp', 'teaspoon', 'teaspoons'].includes(u)) return { unit: 'tsp', factor: 5 }
  if (['piece', 'pieces', 'pc', 'pcs', 'ea', 'each', 'item', 'items', 'slice', 'slices', 'unit', 'units'].includes(u)) {
    return { unit: 'piece', factor: 100 }
  }
  if (['serving', 'servings', 'serv', 'portion', 'portions'].includes(u)) return { unit: 'serving', factor: 100 }
  if (['fl oz', 'fluid ounce', 'fluid ounces', 'floz'].includes(u)) return { unit: 'ml', factor: 29.5735 }
  return { unit: 'g', factor: 1 }
}

function classifyFile(fileName: string, headers: string[]): CronFileType {
  const norm = headers.map(normHeader)
  const has = (...names: string[]) => names.some((n) => norm.includes(n))
  const hasAny = (...parts: string[]) => norm.some((h) => parts.some((p) => h.includes(p)))

  if (has('food name', 'food', 'recipe')) return 'servings'
  if (has('activity', 'exercise', 'exercise name', 'activity name') || has('minutes', 'duration') || hasAny('exercise', 'activity')) return 'exercises'
  if (hasAny('weight') || (has('metric', 'measure') && has('value'))) return 'biometrics'
  if (has('calories', 'energy') && has('date', 'day')) return 'dailysummary'

  const lower = fileName.toLowerCase()
  if (lower.includes('serving')) return 'servings'
  if (lower.includes('exercise')) return 'exercises'
  if (lower.includes('biometric') || lower.includes('weight')) return 'biometrics'
  if (lower.includes('dailysummary') || lower.includes('daily')) return 'dailysummary'
  return 'unknown'
}

export function analyzeCronometerFile(fileName: string, text: string, timezone: string = DEFAULT_TIMEZONE): AnalyzedFile {
  const out: AnalyzedFile = {
    name: fileName, type: 'unknown', rowCount: 0, skipped: 0, errors: [],
    servings: [], exercises: [], weights: [], daily: [],
  }
  const rows = parseCsv(text)
  if (rows.length < 2) {
    out.errors.push('File has no data rows.')
    return out
  }
  const headers = rows[0]!
  const norm = headers.map(normHeader)
  const type = classifyFile(fileName, headers)
  out.type = type
  out.rowCount = rows.length - 1

  const dateCol = findCol(norm, ['date', 'day'])
  if (dateCol < 0) {
    out.errors.push('Could not find a Date column.')
    return out
  }

  const get = (row: string[], idx: number): string => (idx >= 0 ? (row[idx] ?? '') : '')

  if (type === 'servings') {
    const nameCol = findCol(norm, ['food name', 'food', 'name', 'item', 'description'])
    const mealCol = findCol(norm, ['meal', 'category', 'meal category', 'group'])
    const amountCol = findCol(norm, ['amount', 'quantity', 'qty', 'servings'])
    const unitCol = findCol(norm, ['unit', 'units', 'measure'])
    if (nameCol < 0) {
      out.errors.push('Could not find a Food Name column.')
      return out
    }
    const nutrientCols: Array<{ key: string; idx: number }> = []
    norm.forEach((h, idx) => {
      const key = HEADER_TO_NUTRIENT[h]
      if (key && !nutrientCols.some((n) => n.key === key)) nutrientCols.push({ key, idx })
    })
    if (!nutrientCols.some((n) => n.key === 'calories')) {
      out.errors.push('No Calories column found in this file.')
    }

    for (let r = 1; r < rows.length; r++) {
      const row = rows[r]!
      const date = parseCronometerDate(get(row, dateCol))
      const name = String(get(row, nameCol) || '').trim()
      if (!date || isFutureISO(date, new Date(), timezone) || !name) { out.skipped++; continue }
      const amountRaw = parseNumberCell(get(row, amountCol))
      const amount = amountRaw > 0 ? amountRaw : 100
      const { unit, factor } = mapUnit(get(row, unitCol))
      const amountG = Math.round(amount * factor * 100) / 100
      if (!(amountG > 0)) { out.skipped++; continue }

      const totals: Record<string, number> = {}
      let any = false
      for (const { key, idx } of nutrientCols) {
        const v = parseNumberCell(get(row, idx))
        if (Number.isFinite(v) && v !== 0) { totals[key] = v; any = true }
      }
      if (!any) { out.skipped++; continue }

      const per100: Record<string, number> = {}
      for (const [key, v] of Object.entries(totals)) {
        per100[key] = Math.round((v / amountG) * 100 * 10000) / 10000
      }
      out.servings.push({
        date,
        meal: mapMeal(get(row, mealCol)),
        name: name.slice(0, 200),
        amountG,
        quantity: Math.round(amount * 1000) / 1000,
        unit,
        per100,
      })
    }
    return out
  }

  if (type === 'exercises') {
    const nameCol = findCol(norm, ['activity', 'exercise', 'activity name', 'exercise name', 'name'])
    const minutesCol = findCol(norm, ['minutes', 'duration', 'duration minutes', 'duration min', 'time', 'mins'])
    const calCol = findCol(norm, ['calories burned', 'calories', 'energy', 'calories kcal', 'energy kcal', 'kcal'])
    for (let r = 1; r < rows.length; r++) {
      const row = rows[r]!
      const date = parseCronometerDate(get(row, dateCol))
      const name = String(get(row, nameCol) || get(row, findCol(norm, ['notes', 'description'])) || 'Exercise').trim()
      if (!date || isFutureISO(date, new Date(), timezone)) { out.skipped++; continue }
      const minutes = Math.max(0, parseNumberCell(get(row, minutesCol)))
      const calories = Math.max(0, parseNumberCell(get(row, calCol)))
      if (!name && !calories) { out.skipped++; continue }
      out.exercises.push({ date, name: name || 'Exercise', minutes: Math.round(minutes * 10) / 10, calories: Math.round(calories * 10) / 10 })
    }
    return out
  }

  if (type === 'biometrics') {
    const metricCol = findCol(norm, ['metric', 'measure', 'type', 'biometric'])
    const valueCol = findCol(norm, ['value', 'amount', 'reading'])
    const unitCol = findCol(norm, ['unit', 'units'])
    const weightCol = (() => {
      let idx = -1
      for (let i = 0; i < norm.length; i++) {
        if (norm[i]!.includes('weight') && !norm[i]!.includes('lean') && !norm[i]!.includes('goal')) { idx = i; break }
      }
      if (idx >= 0) return idx
      return norm.indexOf('weight')
    })()
    const headerIsLb = weightCol >= 0 && /\(lb|lbs|pound/i.test(headers[weightCol] || '')

    if (metricCol >= 0 && valueCol >= 0) {
      for (let r = 1; r < rows.length; r++) {
        const row = rows[r]!
        const date = parseCronometerDate(get(row, dateCol))
        const metric = String(get(row, metricCol) || '').toLowerCase()
        if (!date || !metric.includes('weight')) continue
        if (isFutureISO(date, new Date(), timezone)) { out.skipped++; continue }
        const value = parseNumberCell(get(row, valueCol))
        if (!(value > 0)) { out.skipped++; continue }
        const unit = String(get(row, unitCol) || '').toLowerCase()
        const lb = unit.includes('lb') || unit.includes('pound')
        const weightKg = lb ? value / 2.2046226218 : value
        if (weightKg < 20 || weightKg > 500) { out.skipped++; continue }
        out.weights.push({ date, weightKg: Math.round(weightKg * 100) / 100 })
      }
    } else if (weightCol >= 0) {
      for (let r = 1; r < rows.length; r++) {
        const row = rows[r]!
        const date = parseCronometerDate(get(row, dateCol))
        if (!date || isFutureISO(date, new Date(), timezone)) { out.skipped++; continue }
        const value = parseNumberCell(get(row, weightCol))
        if (!(value > 0)) { out.skipped++; continue }
        const lb = headerIsLb || value > 300
        const weightKg = lb ? value / 2.2046226218 : value
        if (weightKg < 20 || weightKg > 500) { out.skipped++; continue }
        out.weights.push({ date, weightKg: Math.round(weightKg * 100) / 100 })
      }
    } else {
      out.errors.push('Could not find a Weight column.')
    }
    return out
  }

  if (type === 'dailysummary') {
    const findN = (key: string) => findCol(norm, [key, ...(NUTRIENTS.find((n) => n.key === key)?.aliases || [])])
    const cols = {
      calories: findN('calories'),
      protein: findN('protein'),
      carbs: findN('carbs'),
      fat: findN('fat'),
      fiber: findN('fiber'),
    }
    if (cols.calories < 0) {
      out.errors.push('Could not find a Calories column.')
      return out
    }
    for (let r = 1; r < rows.length; r++) {
      const row = rows[r]!
      const date = parseCronometerDate(get(row, dateCol))
      if (!date || isFutureISO(date, new Date(), timezone)) { out.skipped++; continue }
      const calories = parseNumberCell(get(row, cols.calories))
      if (!(calories > 0)) { out.skipped++; continue }
      out.daily.push({
        date,
        calories: Math.round(calories),
        protein: Math.round(parseNumberCell(get(row, cols.protein)) * 10) / 10,
        carbs: Math.round(parseNumberCell(get(row, cols.carbs)) * 10) / 10,
        fat: Math.round(parseNumberCell(get(row, cols.fat)) * 10) / 10,
        fiber: Math.round(parseNumberCell(get(row, cols.fiber)) * 10) / 10,
      })
    }
    return out
  }

  out.errors.push('Unrecognized Cronometer file. Expected servings, exercises, biometrics or daily summary CSV.')
  return out
}

export function previewCronometerFiles(files: Array<{ name: string; text: string }>, timezone: string = DEFAULT_TIMEZONE) {
  const analyzed = files.map((f) => analyzeCronometerFile(f.name, f.text, timezone))
  const fileSummaries = analyzed.map((a) => {
    const days = new Set<string>()
    for (const s of a.servings) days.add(s.date)
    for (const e of a.exercises) days.add(e.date)
    for (const w of a.weights) days.add(w.date)
    for (const d of a.daily) days.add(d.date)
    const sortedDays = Array.from(days).sort()
    return {
      name: a.name,
      type: a.type,
      rows: a.rowCount,
      skipped: a.skipped,
      errors: a.errors,
      servings: a.servings.length,
      exercises: a.exercises.length,
      weights: a.weights.length,
      daily: a.daily.length,
      dayCount: sortedDays.length,
      firstDay: sortedDays[0] || null,
      lastDay: sortedDays[sortedDays.length - 1] || null,
      sampleFoods: a.servings.slice(0, 5).map((s) => `${s.name} (${s.quantity} ${s.unit})`),
    }
  })
  return {
    files: fileSummaries,
    totals: {
      servings: analyzed.reduce((n, a) => n + a.servings.length, 0),
      exercises: analyzed.reduce((n, a) => n + a.exercises.length, 0),
      weights: analyzed.reduce((n, a) => n + a.weights.length, 0),
      daily: analyzed.reduce((n, a) => n + a.daily.length, 0),
    },
  }
}

export function commitCronometerFiles(userId: number, files: Array<{ name: string; text: string }>, replace: boolean, timezone: string = DEFAULT_TIMEZONE) {
  const analyzed = files.map((f) => analyzeCronometerFile(f.name, f.text, timezone))
  const db = useDb()

  const servings = analyzed.flatMap((a) => a.servings)
  const exercises = analyzed.flatMap((a) => a.exercises)
  // last weight per day wins
  const weightMap = new Map<string, number>()
  for (const a of analyzed) for (const w of a.weights) weightMap.set(w.date, w.weightKg)
  const weights = Array.from(weightMap.entries()).map(([date, weightKg]) => ({ date, weightKg }))
  const dailyMap = new Map<string, DailyRecord>()
  for (const a of analyzed) for (const d of a.daily) dailyMap.set(d.date, d)

  const daySet = new Set<string>()
  for (const s of servings) daySet.add(s.date)
  for (const e of exercises) daySet.add(e.date)
  const days = Array.from(daySet)

  let insertedServings = 0
  let skippedServings = 0
  let insertedExercises = 0
  let skippedExercises = 0
  let insertedWeights = 0
  let insertedDaily = 0

  db.exec('BEGIN')
  try {
    if (replace) {
      const delEntries = db.prepare('DELETE FROM entries WHERE user_id = ? AND date = ?')
      const delExercises = db.prepare('DELETE FROM exercises WHERE user_id = ? AND date = ?')
      for (const day of days) {
        delEntries.run(userId, day)
        delExercises.run(userId, day)
      }
    }

    // existing entries on affected days for dedupe
    const existingEntries = new Set<string>()
    const existingSort = new Map<string, number>()
    const existingRows = db.prepare(
      'SELECT date, meal, name, amount_g, sort FROM entries WHERE user_id = ? AND date >= ? AND date <= ?',
    ).all(userId, addDays(minDay(days), -1), addDays(maxDay(days), 1)) as Array<Record<string, any>>
    for (const r of existingRows) {
      existingEntries.add(`${r.date}|${r.meal}|${r.name}|${Number(r.amount_g).toFixed(2)}`)
      const k = `${r.date}|${r.meal}`
      existingSort.set(k, Math.max(existingSort.get(k) || 0, Number(r.sort) || 0))
    }
    const insertEntry = db.prepare(
      `INSERT INTO entries (user_id, date, meal, food_id, name, amount_g, quantity, unit, per100, source, sort, created_at)
       VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, 'import', ?, ?)`,
    )
    const now = new Date().toISOString()
    for (const s of servings) {
      const key = `${s.date}|${s.meal}|${s.name}|${s.amountG.toFixed(2)}`
      if (existingEntries.has(key)) { skippedServings++; continue }
      existingEntries.add(key)
      const sortKey = `${s.date}|${s.meal}`
      const sort = (existingSort.get(sortKey) || 0) + 1
      existingSort.set(sortKey, sort)
      insertEntry.run(userId, s.date, s.meal, s.name, s.amountG, s.quantity, s.unit, JSON.stringify(s.per100), sort, now)
      insertedServings++
    }

    const existingExercises = new Set<string>()
    const existingExerciseRows = db.prepare(
      'SELECT date, name, minutes, calories FROM exercises WHERE user_id = ? AND date >= ? AND date <= ?',
    ).all(userId, addDays(minDay(days), -1), addDays(maxDay(days), 1)) as Array<Record<string, any>>
    for (const r of existingExerciseRows) {
      existingExercises.add(`${r.date}|${r.name}|${Number(r.minutes)}|${Number(r.calories)}`)
    }
    const insertExercise = db.prepare(
      'INSERT INTO exercises (user_id, date, name, minutes, calories, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    )
    for (const e of exercises) {
      const key = `${e.date}|${e.name}|${e.minutes}|${e.calories}`
      if (existingExercises.has(key)) { skippedExercises++; continue }
      existingExercises.add(key)
      insertExercise.run(userId, e.date, e.name, e.minutes, e.calories, now)
      insertedExercises++
    }

    const upsertWeight = replace
      ? db.prepare(
        `INSERT INTO weights (user_id, date, weight_kg, created_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(user_id, date) DO UPDATE SET weight_kg = excluded.weight_kg, created_at = excluded.created_at`,
      )
      : db.prepare('INSERT OR IGNORE INTO weights (user_id, date, weight_kg, created_at) VALUES (?, ?, ?, ?)')
    for (const w of weights) {
      const res = upsertWeight.run(userId, w.date, w.weightKg, now)
      if (res.changes) insertedWeights++
    }

    const upsertDaily = db.prepare(
      `INSERT INTO imported_daily (user_id, date, calories, protein, carbs, fat, fiber) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, date) DO UPDATE SET calories = excluded.calories, protein = excluded.protein,
         carbs = excluded.carbs, fat = excluded.fat, fiber = excluded.fiber`,
    )
    for (const d of dailyMap.values()) {
      upsertDaily.run(userId, d.date, d.calories, d.protein, d.carbs, d.fat, d.fiber)
      insertedDaily++
    }

    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }

  if (insertedWeights > 0) {
    const latest = db.prepare('SELECT weight_kg FROM weights WHERE user_id = ? ORDER BY date DESC LIMIT 1').get(userId) as { weight_kg: number } | undefined
    if (latest) db.prepare('UPDATE settings SET weight_kg = ? WHERE user_id = ?').run(Number(latest.weight_kg), userId)
  }

  return {
    imported: {
      servings: insertedServings,
      exercises: insertedExercises,
      weights: insertedWeights,
      daily: insertedDaily,
    },
    skipped: { servings: skippedServings, exercises: skippedExercises },
    errors: analyzed.flatMap((a) => a.errors.map((e) => `${a.name}: ${e}`)),
  }
}

function minDay(days: string[]): string {
  return days.length ? days.reduce((a, b) => (a < b ? a : b)) : '9999-12-31'
}
function maxDay(days: string[]): string {
  return days.length ? days.reduce((a, b) => (a > b ? a : b)) : '0000-01-01'
}

export function validIsoOrNull(s: string | null): string | null {
  return isValidISO(s) ? s : null
}
