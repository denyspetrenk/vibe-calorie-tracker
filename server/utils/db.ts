import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { CoachMeal, DayNote, DayNoteKind, Entry, Exercise, Food, FoodUnits, MealKey, Settings, UnitKey, User, WeightLog } from '~~/shared/types'
import { COACH_MEALS } from '~~/shared/types'
import { normalizeNutrients } from '~~/shared/nutrients'
import { SEED_FOODS } from './seed-foods'

const DB_KEY = '__caloriboo_db__'

export function dataDir(): string {
  const dir = resolve(process.env.DATA_DIR || join(process.cwd(), 'data'))
  mkdirSync(dir, { recursive: true })
  return dir
}

export function useDb(): DatabaseSync {
  const g = globalThis as unknown as Record<string, DatabaseSync | undefined>
  if (g[DB_KEY]) return g[DB_KEY]!
  const db = new DatabaseSync(join(dataDir(), 'caloriboo.db'))
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;')
  migrate(db)
  seedFoods(db)
  g[DB_KEY] = db
  return db
}

function migrate(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      locale TEXT NOT NULL DEFAULT 'en',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      height_cm REAL NOT NULL DEFAULT 170,
      weight_kg REAL NOT NULL DEFAULT 70,
      age INTEGER NOT NULL DEFAULT 30,
      sex TEXT NOT NULL DEFAULT 'female',
      activity TEXT NOT NULL DEFAULT 'moderate',
      goal TEXT NOT NULL DEFAULT 'maintain',
      rate_kg_week REAL NOT NULL DEFAULT 0.5,
      calorie_override INTEGER,
      protein_pct REAL NOT NULL DEFAULT 30,
      carbs_pct REAL NOT NULL DEFAULT 40,
      fat_pct REAL NOT NULL DEFAULT 30,
      fiber_target REAL NOT NULL DEFAULT 28,
      units TEXT NOT NULL DEFAULT 'metric',
      locale TEXT NOT NULL DEFAULT 'en'
    );

    CREATE TABLE IF NOT EXISTS foods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      name_uk TEXT,
      brand TEXT,
      source TEXT NOT NULL DEFAULT 'custom',
      per100 TEXT NOT NULL,
      serving_g REAL NOT NULL DEFAULT 100,
      units TEXT NOT NULL DEFAULT '{}',
      favorite INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      meal TEXT NOT NULL,
      food_id INTEGER REFERENCES foods(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      amount_g REAL NOT NULL,
      quantity REAL NOT NULL DEFAULT 100,
      unit TEXT NOT NULL DEFAULT 'g',
      per100 TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'food',
      sort INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS exercises (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      name TEXT NOT NULL,
      minutes REAL NOT NULL DEFAULT 0,
      calories REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS weights (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      weight_kg REAL NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(user_id, date)
    );

    CREATE TABLE IF NOT EXISTS imported_daily (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      calories REAL NOT NULL DEFAULT 0,
      protein REAL NOT NULL DEFAULT 0,
      carbs REAL NOT NULL DEFAULT 0,
      fat REAL NOT NULL DEFAULT 0,
      fiber REAL NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, date)
    );

    CREATE TABLE IF NOT EXISTS favorites (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      food_id INTEGER NOT NULL REFERENCES foods(id) ON DELETE CASCADE,
      PRIMARY KEY (user_id, food_id)
    );

    CREATE TABLE IF NOT EXISTS ai_usage (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      count INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (user_id, date)
    );

    CREATE TABLE IF NOT EXISTS day_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      kind TEXT NOT NULL,
      meal TEXT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_entries_user_date ON entries(user_id, date);
    CREATE INDEX IF NOT EXISTS idx_exercises_user_date ON exercises(user_id, date);
    CREATE INDEX IF NOT EXISTS idx_day_notes_user_date ON day_notes(user_id, date);
    CREATE INDEX IF NOT EXISTS idx_foods_user ON foods(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_favorites_user ON favorites(user_id);
  `)

  dropLegacyVideoSchema(db)
}

/** Remove the retired background-video table and settings columns from older databases. */
function dropLegacyVideoSchema(db: DatabaseSync) {
  db.exec('DROP TABLE IF EXISTS videos')
  const columns = db.prepare('PRAGMA table_info(settings)').all() as Array<{ name: string }>
  for (const name of ['video_enabled', 'video_dim']) {
    if (columns.some((col) => col.name === name)) {
      db.exec(`ALTER TABLE settings DROP COLUMN ${name}`)
    }
  }
}

function seedFoods(db: DatabaseSync) {
  const row = db.prepare('SELECT COUNT(*) AS c FROM foods WHERE user_id IS NULL').get() as { c: number }
  if (row && row.c > 0) return
  const insert = db.prepare(
    `INSERT INTO foods (user_id, name, name_uk, brand, source, per100, serving_g, units, favorite, created_at)
     VALUES (NULL, ?, ?, NULL, 'seed', ?, ?, ?, 0, ?)`,
  )
  const now = new Date().toISOString()
  db.exec('BEGIN')
  try {
    for (const food of SEED_FOODS) {
      insert.run(food.name, food.nameUk, JSON.stringify(food.per100), food.servingG, JSON.stringify(food.units), now)
    }
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
}

/* ------------------------------ Settings ------------------------------ */

function parseSettings(row: Record<string, any>): Settings {
  return {
    heightCm: Number(row.height_cm),
    weightKg: Number(row.weight_kg),
    age: Number(row.age),
    sex: row.sex === 'male' ? 'male' : 'female',
    activity: row.activity,
    goal: row.goal,
    rateKgWeek: Number(row.rate_kg_week),
    calorieOverride: row.calorie_override === null || row.calorie_override === undefined ? null : Number(row.calorie_override),
    proteinPct: Number(row.protein_pct),
    carbsPct: Number(row.carbs_pct),
    fatPct: Number(row.fat_pct),
    fiberTarget: Number(row.fiber_target),
    units: row.units === 'imperial' ? 'imperial' : 'metric',
    locale: row.locale === 'uk' ? 'uk' : 'en',
  }
}

export function ensureSettings(userId: number, locale: 'en' | 'uk' = 'en'): void {
  const db = useDb()
  db.prepare('INSERT OR IGNORE INTO settings (user_id, locale) VALUES (?, ?)').run(userId, locale)
}

export function getSettings(userId: number): Settings {
  const db = useDb()
  ensureSettings(userId)
  const row = db.prepare('SELECT * FROM settings WHERE user_id = ?').get(userId) as Record<string, any>
  return parseSettings(row)
}

const SETTINGS_COLUMNS: Record<string, string> = {
  heightCm: 'height_cm',
  weightKg: 'weight_kg',
  age: 'age',
  sex: 'sex',
  activity: 'activity',
  goal: 'goal',
  rateKgWeek: 'rate_kg_week',
  calorieOverride: 'calorie_override',
  proteinPct: 'protein_pct',
  carbsPct: 'carbs_pct',
  fatPct: 'fat_pct',
  fiberTarget: 'fiber_target',
  units: 'units',
  locale: 'locale',
}

export function updateSettings(userId: number, patch: Record<string, unknown>): Settings {
  const db = useDb()
  ensureSettings(userId)
  const sets: string[] = []
  const vals: Array<string | number | null> = []
  for (const [key, col] of Object.entries(SETTINGS_COLUMNS)) {
    if (!(key in patch) || patch[key] === undefined) continue
    let v = patch[key]
    if (key === 'calorieOverride') {
      const n = Number(v)
      v = v === null || v === '' || !Number.isFinite(n) || n <= 0 ? null : Math.round(n)
    }
    if (typeof v === 'number' && !Number.isFinite(v)) continue
    sets.push(`${col} = ?`)
    vals.push(v as string | number | null)
  }
  if (sets.length) {
    vals.push(userId)
    db.prepare(`UPDATE settings SET ${sets.join(', ')} WHERE user_id = ?`).run(...vals)
  }
  return getSettings(userId)
}

/* ------------------------------ Users ------------------------------ */

export function mapUser(row: Record<string, any>): User {
  return {
    id: Number(row.id),
    username: String(row.username),
    displayName: String(row.display_name),
    locale: row.locale === 'uk' ? 'uk' : 'en',
  }
}

export function getUserById(id: number): User | null {
  const row = useDb().prepare('SELECT * FROM users WHERE id = ?').get(id) as Record<string, any> | undefined
  return row ? mapUser(row) : null
}

export function getUserByUsername(username: string): Record<string, any> | null {
  const row = useDb().prepare('SELECT * FROM users WHERE username = ? COLLATE NOCASE').get(username) as Record<string, any> | undefined
  return row ?? null
}

export function countUsers(): number {
  const row = useDb().prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }
  return Number(row?.c || 0)
}

/* ------------------------------ Foods ------------------------------ */

export function mapFoodRow(row: Record<string, any>): Food {
  let per100: Record<string, number> = {}
  let units: FoodUnits = {}
  try { per100 = normalizeNutrients(JSON.parse(row.per100)) } catch {}
  try { units = JSON.parse(row.units || '{}') || {} } catch {}
  return {
    id: row.id === null || row.id === undefined ? null : Number(row.id),
    name: String(row.name),
    nameUk: row.name_uk || null,
    brand: row.brand || null,
    source: row.source || 'custom',
    per100,
    servingG: Number(row.serving_g) || 100,
    units,
    favorite: Number(row.favorite) === 1,
  }
}

export function getFoodRow(id: number, userId: number): Record<string, any> | null {
  const row = useDb().prepare(
    'SELECT * FROM foods WHERE id = ? AND (user_id IS NULL OR user_id = ?)',
  ).get(id, userId) as Record<string, any> | undefined
  return row ?? null
}

/* ------------------------------ Entries ------------------------------ */

export function mapEntryRow(row: Record<string, any>): Entry {
  let per100: Record<string, number> = {}
  let foodUnits: FoodUnits = {}
  try { per100 = JSON.parse(row.per100) } catch {}
  try { if (row.food_units) foodUnits = JSON.parse(row.food_units) || {} } catch {}
  return {
    id: Number(row.id),
    date: String(row.date),
    meal: row.meal as MealKey,
    foodId: row.food_id === null || row.food_id === undefined ? null : Number(row.food_id),
    name: String(row.name),
    amountG: Number(row.amount_g),
    quantity: Number(row.quantity),
    unit: row.unit as UnitKey,
    per100,
    sort: Number(row.sort) || 0,
    ...(row.food_serving_g !== undefined && row.food_serving_g !== null ? { servingG: Number(row.food_serving_g) } : {}),
    ...(row.food_units ? { foodUnits } : {}),
  }
}

export function mapExerciseRow(row: Record<string, any>): Exercise {
  return {
    id: Number(row.id),
    date: String(row.date),
    name: String(row.name),
    minutes: Number(row.minutes),
    calories: Number(row.calories),
  }
}

export function mapWeightRow(row: Record<string, any>): WeightLog {
  return { id: Number(row.id), date: String(row.date), weightKg: Number(row.weight_kg) }
}

/* ------------------------------ AI usage ------------------------------ */

export function getAiUsageCount(userId: number, date: string): number {
  const row = useDb().prepare(
    'SELECT count FROM ai_usage WHERE user_id = ? AND date = ?',
  ).get(userId, date) as { count: number } | undefined
  return Math.max(0, Number(row?.count || 0))
}

export function incrementAiUsage(userId: number, date: string): number {
  useDb().prepare(
    `INSERT INTO ai_usage (user_id, date, count, updated_at)
     VALUES (?, ?, 1, ?)
     ON CONFLICT(user_id, date) DO UPDATE SET count = count + 1, updated_at = excluded.updated_at`,
  ).run(userId, date, new Date().toISOString())
  return getAiUsageCount(userId, date)
}

/* ------------------------------ Day notes ------------------------------ */

function isDayNoteKind(value: unknown): value is DayNoteKind {
  return value === 'meal_suggestion' || value === 'day_summary' || value === 'custom'
}

function isCoachMealValue(value: unknown): value is CoachMeal {
  return typeof value === 'string' && (COACH_MEALS as readonly string[]).includes(value)
}

export function mapDayNoteRow(row: Record<string, any>): DayNote {
  return {
    id: Number(row.id),
    date: String(row.date),
    kind: isDayNoteKind(row.kind) ? row.kind : 'custom',
    meal: isCoachMealValue(row.meal) ? row.meal : null,
    title: String(row.title),
    content: String(row.content),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }
}

export function listDayNotes(userId: number, date: string): DayNote[] {
  const rows = useDb().prepare(
    'SELECT * FROM day_notes WHERE user_id = ? AND date = ? ORDER BY created_at ASC, id ASC',
  ).all(userId, date) as Record<string, any>[]
  return rows.map(mapDayNoteRow)
}

export function getDayNote(userId: number, id: number): DayNote | null {
  const row = useDb().prepare(
    'SELECT * FROM day_notes WHERE id = ? AND user_id = ?',
  ).get(id, userId) as Record<string, any> | undefined
  return row ? mapDayNoteRow(row) : null
}

export function createDayNote(userId: number, input: {
  date: string
  kind: DayNoteKind
  meal: CoachMeal | null
  title: string
  content: string
}): DayNote {
  const now = new Date().toISOString()
  const res = useDb().prepare(
    `INSERT INTO day_notes (user_id, date, kind, meal, title, content, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(userId, input.date, input.kind, input.meal, input.title, input.content, now, now)
  const row = useDb().prepare('SELECT * FROM day_notes WHERE id = ?').get(Number(res.lastInsertRowid)) as Record<string, any>
  return mapDayNoteRow(row)
}

export function updateDayNote(userId: number, id: number, patch: {
  title: string
  content: string
}): DayNote | null {
  const existing = getDayNote(userId, id)
  if (!existing) return null
  useDb().prepare(
    'UPDATE day_notes SET title = ?, content = ?, updated_at = ? WHERE id = ? AND user_id = ?',
  ).run(patch.title, patch.content, new Date().toISOString(), id, userId)
  return getDayNote(userId, id)
}

export function deleteDayNote(userId: number, id: number): boolean {
  const res = useDb().prepare('DELETE FROM day_notes WHERE id = ? AND user_id = ?').run(id, userId)
  return Number(res.changes) > 0
}
