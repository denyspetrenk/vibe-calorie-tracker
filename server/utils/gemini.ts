import { existsSync } from 'node:fs'
import type { H3Event } from 'h3'
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai'
import type { Schema } from '@google/genai'
import type {
  AiAdviceMode,
  AiAdviceResponse,
  AiAnalysis,
  AiConfidence,
  AiFoodItem,
  AiNutrients,
  AiUsage,
  CoachMeal,
  MealKey,
  Settings,
  User,
} from '~~/shared/types'
import { COACH_MEALS, MEALS } from '~~/shared/types'
import { DEFAULT_TIMEZONE, diffDays, getCurrentHour, isFutureISO, isValidISO, parseISO } from '~~/shared/dates'
import { KEY_NUTRIENT_LIMITS, NUTRIENTS, scaleNutrients, sumNutrients } from '~~/shared/nutrients'
import { computeTargets } from '~~/shared/units'

const MAX_DESCRIPTION_LENGTH = 500
const MAX_TAGS = 8
const MAX_TAG_LENGTH = 40
const MAX_IMAGE_BYTES = 2 * 1024 * 1024
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export interface AiAnalyzeInput {
  date: string
  meal: MealKey
  description: string
  tags: string[]
  image: { mimeType: string; data: string } | null
}

type AiErrorCode =
  | 'unauthorized'
  | 'missing_api_key'
  | 'invalid_api_key'
  | 'daily_limit'
  | 'rate_limited'
  | 'overloaded'
  | 'timeout'
  | 'blocked'
  | 'empty_input'
  | 'future_date'
  | 'invalid_input'
  | 'invalid_image_type'
  | 'image_too_large'
  | 'malformed_response'
  | 'network'
  | 'unknown'

const AI_MESSAGES: Record<AiErrorCode, { en: string; uk: string }> = {
  unauthorized: {
    en: 'Please sign in to use AI analysis.',
    uk: 'Увійдіть, щоб скористатися AI-аналізом.',
  },
  missing_api_key: {
    en: 'AI is not configured on the server yet. Add GEMINI_API_KEY and restart the app.',
    uk: 'AI ще не налаштований на сервері. Додайте GEMINI_API_KEY і перезапустіть застосунок.',
  },
  invalid_api_key: {
    en: 'The AI key on the server is invalid. Check GEMINI_API_KEY.',
    uk: 'Ключ AI на сервері недійсний. Перевірте GEMINI_API_KEY.',
  },
  daily_limit: {
    en: 'You have reached today’s AI request limit. Try again tomorrow.',
    uk: 'Ви досягли денного ліміту AI-запитів. Спробуйте завтра.',
  },
  rate_limited: {
    en: 'Gemini is rate-limited right now. Wait a minute and try again.',
    uk: 'Gemini зараз обмежує запити. Зачекайте хвилину й спробуйте ще раз.',
  },
  overloaded: {
    en: 'Gemini is overloaded right now. Try again in a moment.',
    uk: 'Gemini зараз перевантажений. Спробуйте трохи згодом.',
  },
  timeout: {
    en: 'The AI request timed out. Try again with a smaller photo or a shorter description.',
    uk: 'AI-запит перевищив час очікування. Спробуйте менше фото або коротший опис.',
  },
  blocked: {
    en: 'The content could not be analyzed. Try a clearer photo or a different description.',
    uk: 'Не вдалося проаналізувати вміст. Спробуйте чіткіше фото або інший опис.',
  },
  empty_input: {
    en: 'Add a photo or a description first.',
    uk: 'Спочатку додайте фото або опис.',
  },
  future_date: {
    en: 'Future dates are not allowed. Choose today or an earlier date.',
    uk: 'Майбутні дати недоступні. Виберіть сьогодні або ранішу дату.',
  },
  invalid_input: {
    en: 'Check the photo, description and tags and try again.',
    uk: 'Перевірте фото, опис і теги та спробуйте ще раз.',
  },
  invalid_image_type: {
    en: 'Use a JPEG, PNG or WebP image.',
    uk: 'Використайте зображення JPEG, PNG або WebP.',
  },
  image_too_large: {
    en: 'That image is too large. Try a smaller photo.',
    uk: 'Це зображення завелике. Спробуйте менше фото.',
  },
  malformed_response: {
    en: 'The AI returned an unexpected response. Try again.',
    uk: 'AI повернув неочікувану відповідь. Спробуйте ще раз.',
  },
  network: {
    en: 'Could not reach the AI service. Check the connection and try again.',
    uk: 'Не вдалося зв’язатися з AI-сервісом. Перевірте з’єднання та спробуйте ще раз.',
  },
  unknown: {
    en: 'AI analysis failed. Try again.',
    uk: 'AI-аналіз не вдався. Спробуйте ще раз.',
  },
}

function aiError(
  code: AiErrorCode,
  statusCode: number,
  locale: 'en' | 'uk',
  extra: Record<string, unknown> = {},
) {
  const message = AI_MESSAGES[code][locale] || AI_MESSAGES[code].en
  return createError({
    statusCode,
    statusMessage: code,
    message,
    data: { code, message, ...extra },
  })
}

function localeOf(settings: Settings): 'en' | 'uk' {
  return settings.locale === 'uk' ? 'uk' : 'en'
}

let dotenvChecked = false

/**
 * Load `.env` at runtime for local `nuxt dev` / `node .output/server/index.mjs`
 * runs. Existing process env wins, and Docker containers pass env directly.
 * This keeps secrets out of build artifacts.
 */
function ensureLocalEnvLoaded() {
  if (dotenvChecked) return
  dotenvChecked = true
  try {
    if (existsSync('.env') && typeof process.loadEnvFile === 'function') process.loadEnvFile()
  } catch {
    // ignore missing/unreadable .env
  }
}

interface GeminiRuntimeConfig {
  apiKey: string
  primaryModel: string
  fallbackModel: string
  maxDailyRequests: number
}

function geminiRuntimeConfig(event?: H3Event): GeminiRuntimeConfig {
  ensureLocalEnvLoaded()
  const config = event ? useRuntimeConfig(event) : useRuntimeConfig()
  const apiKey = String(process.env.GEMINI_API_KEY || config.geminiApiKey || '').trim()
  const primaryModel = String(process.env.GEMINI_MODEL || config.geminiModel || 'gemini-3.8-flash').trim() || 'gemini-3.8-flash'
  const fallbackRaw = process.env.GEMINI_FALLBACK_MODEL !== undefined
    ? process.env.GEMINI_FALLBACK_MODEL
    : config.geminiFallbackModel
  const fallbackModel = String(fallbackRaw ?? '').trim()
  const limitRaw = process.env.GEMINI_MAX_DAILY_REQUESTS !== undefined
    ? process.env.GEMINI_MAX_DAILY_REQUESTS
    : config.geminiMaxDailyRequests
  const parsedLimit = Number(limitRaw)
  const maxDailyRequests = Number.isFinite(parsedLimit) && parsedLimit > 0
    ? Math.min(10000, Math.floor(parsedLimit))
    : 0
  return { apiKey, primaryModel, fallbackModel, maxDailyRequests }
}

export function getAiDailyLimit(): number {
  return geminiRuntimeConfig().maxDailyRequests
}

export function aiUsageSummary(userId: number, event?: H3Event): AiUsage {
  const limit = getAiDailyLimit()
  const used = getAiUsageCount(userId, appTodayKey(event))
  return {
    used,
    limit,
    remaining: limit > 0 ? Math.max(0, limit - used) : null,
  }
}

function normalizeBase64(raw: string): string {
  const trimmed = raw.trim()
  const withoutPrefix = trimmed.startsWith('data:')
    ? trimmed.slice(trimmed.indexOf(',') + 1)
    : trimmed
  return withoutPrefix.replace(/\s+/g, '')
}

export function parseAiAnalyzeInput(body: any, locale: 'en' | 'uk', timezone: string = DEFAULT_TIMEZONE): AiAnalyzeInput {
  const date = typeof body?.date === 'string' ? body.date : ''
  if (!isValidISO(date)) throw aiError('invalid_input', 400, locale)
  if (isFutureISO(date, new Date(), timezone)) throw aiError('future_date', 400, locale)

  const meal = body?.meal as MealKey
  if (!MEALS.includes(meal)) throw aiError('invalid_input', 400, locale)

  const description = String(body?.description ?? '').trim()
  if (description.length > MAX_DESCRIPTION_LENGTH) throw aiError('invalid_input', 400, locale)

  const rawTags = Array.isArray(body?.tags) ? body.tags : []
  if (rawTags.length > MAX_TAGS) throw aiError('invalid_input', 400, locale)
  const tags: string[] = []
  const seen = new Set<string>()
  for (const raw of rawTags) {
    const tag = String(raw ?? '').trim().replace(/^#/, '')
    if (!tag) continue
    if (tag.length > MAX_TAG_LENGTH) throw aiError('invalid_input', 400, locale)
    const key = tag.toLocaleLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    tags.push(tag)
  }

  let image: AiAnalyzeInput['image'] = null
  if (body?.image && typeof body.image === 'object') {
    const mimeType = String(body.image.mimeType || '').toLowerCase()
    if (!ALLOWED_IMAGE_TYPES.includes(mimeType)) throw aiError('invalid_image_type', 400, locale)
    const data = normalizeBase64(String(body.image.data || ''))
    if (!data || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) throw aiError('invalid_input', 400, locale)
    const bytes = Buffer.from(data, 'base64').byteLength
    if (bytes <= 0) throw aiError('invalid_input', 400, locale)
    if (bytes > MAX_IMAGE_BYTES) throw aiError('image_too_large', 400, locale)
    image = { mimeType, data }
  }

  if (!description && !image) throw aiError('empty_input', 400, locale)

  return { date, meal, description, tags, image }
}

/* ------------------------------ Structured output schema ------------------------------ */

// Keep the schema compact: Gemini rejects large/deeply constrained schemas
// ("too many states for serving"). Bounds and range checks run server-side
// in sanitizeAiAnalysis instead of via minimum/minItems/maxItems predicates.
const nutrientProperties: Record<string, Schema> = {
  calories: { type: Type.NUMBER, description: 'Energy, kcal' },
  protein: { type: Type.NUMBER, description: 'Protein, g' },
  carbs: { type: Type.NUMBER, description: 'Carbs, g' },
  fat: { type: Type.NUMBER, description: 'Fat, g' },
  fiber: { type: Type.NUMBER, description: 'Fiber, g' },
  sugar: { type: Type.NUMBER, description: 'Sugar, g' },
  sodium: { type: Type.NUMBER, description: 'Sodium, mg' },
}

const nutrientKeys = ['calories', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'sodium']

const analysisSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING, description: 'Meal name in the requested locale' },
    totalAmountG: { type: Type.NUMBER, description: 'Total edible weight, g' },
    totals: {
      type: Type.OBJECT,
      properties: nutrientProperties,
      required: nutrientKeys,
    },
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          quantity: { type: Type.NUMBER },
          unit: { type: Type.STRING },
          amountG: { type: Type.NUMBER },
          ...nutrientProperties,
        },
        required: ['name', 'quantity', 'unit', 'amountG', ...nutrientKeys],
      },
    },
    confidence: { type: Type.STRING, enum: ['low', 'medium', 'high'] },
    assumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
    goalNote: { type: Type.STRING, nullable: true },
  },
  required: ['name', 'totalAmountG', 'totals', 'items', 'confidence', 'assumptions'],
}

/* ------------------------------ Prompt ------------------------------ */

function round(n: number, digits = 1): number {
  const p = 10 ** digits
  return Math.round(n * p) / p
}

function safeNumber(value: unknown, min: number, max: number, fallback = 0): number {
  const n = Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

function consumedForDate(userId: number, date: string): Record<string, number> {
  const db = useDb()
  const rows = db.prepare(
    'SELECT * FROM entries WHERE user_id = ? AND date = ? ORDER BY sort ASC, id ASC',
  ).all(userId, date) as Record<string, any>[]

  if (rows.length) {
    return sumNutrients(rows.map((row) => {
      const entry = mapEntryRow(row)
      return { nutrients: scaleNutrients(entry.per100, entry.amountG) }
    }))
  }

  const imported = db.prepare(
    'SELECT * FROM imported_daily WHERE user_id = ? AND date = ?',
  ).get(userId, date) as Record<string, any> | undefined
  if (imported) {
    return {
      calories: Number(imported.calories) || 0,
      protein: Number(imported.protein) || 0,
      carbs: Number(imported.carbs) || 0,
      fat: Number(imported.fat) || 0,
      fiber: Number(imported.fiber) || 0,
    }
  }
  return {}
}

function remainingFor(settings: Settings, consumed: Record<string, number>) {
  const targets = computeTargets(settings)
  return {
    targets,
    remaining: {
      calories: Math.round(targets.calories - (consumed.calories || 0)),
      protein: round(targets.protein - (consumed.protein || 0)),
      carbs: round(targets.carbs - (consumed.carbs || 0)),
      fat: round(targets.fat - (consumed.fat || 0)),
      fiber: round(targets.fiber - (consumed.fiber || 0)),
    },
  }
}

function buildPromptForUser(userId: number, input: AiAnalyzeInput, settings: Settings): string {
  const locale = localeOf(settings)
  const localeName = locale === 'uk' ? 'Ukrainian (uk)' : 'English (en)'
  const consumed = consumedForDate(userId, input.date)
  const { targets, remaining } = remainingFor(settings, consumed)
  const tagList = input.tags.length ? input.tags.join(', ') : '(none)'
  const description = input.description || '(no text description; use the photo only)'

  return [
    'You are CaloriBOO, a careful nutrition estimation assistant. Estimate the meal from the photo and/or text description.',
    '',
    `OUTPUT LOCALE: ${localeName}. Write the dish name, every item name, assumptions and goalNote in this locale.`,
    `PREFERRED UNITS: ${settings.units === 'imperial' ? 'imperial (lb / in)' : 'metric (kg / cm)'}. Nutrition values themselves must always use kcal, grams and milligrams.`,
    '',
    'USER PROFILE (context only; never identify or contact the user):',
    `- Sex: ${settings.sex}`,
    `- Age: ${settings.age}`,
    `- Height: ${settings.heightCm} cm`,
    `- Weight: ${settings.weightKg} kg`,
    `- Activity level: ${settings.activity}`,
    `- Goal: ${settings.goal}`,
    `- Daily targets: ${targets.calories} kcal, protein ${targets.protein} g, carbs ${targets.carbs} g, fat ${targets.fat} g, fiber ${targets.fiber} g`,
    '',
    `SELECTED DATE: ${input.date}`,
    `MEAL SLOT: ${input.meal}`,
    `CONSUMED SO FAR ON THAT DATE: ${Math.round(consumed.calories || 0)} kcal, protein ${round(consumed.protein || 0)} g, carbs ${round(consumed.carbs || 0)} g, fat ${round(consumed.fat || 0)} g, fiber ${round(consumed.fiber || 0)} g`,
    `REMAINING AFTER THIS DATE: ${remaining.calories} kcal, protein ${remaining.protein} g, carbs ${remaining.carbs} g, fat ${remaining.fat} g, fiber ${remaining.fiber} g`,
    '',
    'HIGH-PRIORITY TAGS (restaurant, brand, preparation or packaging clues; handle typos, transliteration and Ukrainian/English mixing gracefully):',
    tagList,
    '',
    'USER DESCRIPTION:',
    description,
    '',
    'RULES:',
    '1. Give an objective, realistic estimate. Recognise brands and restaurant items when mentioned (for example, “2 пончики з шоколадом з Lviv круасан” means two chocolate donuts from Lviv Croissants; “Big Mac meal with medium fries and Cola Zero” means the named McDonald’s items).',
    '2. Do NOT skew or distort the objective calorie estimate because the user wants to lose or gain weight. Use the profile and remaining targets ONLY to sanity-check ambiguous unbranded portion context and to write the optional goalNote.',
    '3. Break multi-item meals into separate items. Include quantity, unit, estimated grams and nutrition per item. Make item totals consistent with the meal totals.',
    '4. Estimate total edible weight in grams. Account for typical recipes, cooking oil, sauces and drinks when relevant.',
    '5. Flag uncertainty honestly: use confidence low/medium/high and 1–3 short assumptions (for example, assumed weight per donut, brand reference, cooking oil).',
    '6. goalNote is optional. If present, write ONE concise sentence explaining how the meal fits the user’s remaining day. Never moralise or shame the user.',
    '7. If the photo is unclear or the portion is ambiguous, say so in the assumptions instead of inventing precision.',
    '8. Return only the structured JSON object requested by the schema.',
  ].join('\n')
}

/* ------------------------------ Sanitisation ------------------------------ */

function sanitizeNutrients(raw: any, fallback?: AiNutrients): AiNutrients {
  const source = raw && typeof raw === 'object' ? raw : {}
  const base = fallback || { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sodium: 0 }
  return {
    calories: round(safeNumber(source.calories, 0, 20000, base.calories), 0),
    protein: round(safeNumber(source.protein, 0, 2000, base.protein)),
    carbs: round(safeNumber(source.carbs, 0, 2000, base.carbs)),
    fat: round(safeNumber(source.fat, 0, 2000, base.fat)),
    fiber: round(safeNumber(source.fiber, 0, 500, base.fiber)),
    sugar: round(safeNumber(source.sugar, 0, 2000, base.sugar)),
    sodium: round(safeNumber(source.sodium, 0, 100000, base.sodium), 0),
  }
}

function sumItemNutrients(items: AiFoodItem[]): AiNutrients {
  const out: AiNutrients = { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sodium: 0 }
  for (const item of items) {
    out.calories += item.calories
    out.protein += item.protein
    out.carbs += item.carbs
    out.fat += item.fat
    out.fiber += item.fiber
    out.sugar += item.sugar
    out.sodium += item.sodium
  }
  out.calories = round(out.calories, 0)
  out.protein = round(out.protein)
  out.carbs = round(out.carbs)
  out.fat = round(out.fat)
  out.fiber = round(out.fiber)
  out.sugar = round(out.sugar)
  out.sodium = round(out.sodium, 0)
  return out
}

export function sanitizeAiAnalysis(raw: unknown, locale: 'en' | 'uk'): AiAnalysis {
  let parsed: any = raw
  if (typeof parsed === 'string') {
    const cleaned = parsed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
    try {
      parsed = JSON.parse(cleaned)
    } catch {
      throw aiError('malformed_response', 502, locale)
    }
  }
  if (!parsed || typeof parsed !== 'object') throw aiError('malformed_response', 502, locale)

  const fallbackName = locale === 'uk' ? 'Оцінена страва' : 'Estimated meal'
  const name = String(parsed.name ?? '').trim().slice(0, 120) || fallbackName

  const rawItems = Array.isArray(parsed.items) ? parsed.items.slice(0, 30) : []
  const items: AiFoodItem[] = rawItems.map((item: any, index: number) => {
    const itemName = String(item?.name ?? '').trim().slice(0, 120) || `${name} ${index + 1}`
    const amountG = round(safeNumber(item?.amountG, 0, 20000, 0))
    const quantity = round(safeNumber(item?.quantity, 0, 10000, amountG > 0 ? amountG : 1))
    const unit = String(item?.unit ?? '').trim().slice(0, 30) || 'g'
    return {
      name: itemName,
      quantity,
      unit,
      amountG,
      ...sanitizeNutrients(item),
    }
  })

  let totals = sanitizeNutrients(parsed.totals)
  let totalAmountG = round(safeNumber(parsed.totalAmountG, 0, 20000, 0))

  if (!items.length) {
    items.push({
      name,
      quantity: totalAmountG > 0 ? totalAmountG : 100,
      unit: 'g',
      amountG: totalAmountG > 0 ? totalAmountG : 100,
      ...totals,
    })
    if (totalAmountG <= 0) totalAmountG = 100
  }

  const itemSum = sumItemNutrients(items)
  const caloriesMismatch = Math.abs(itemSum.calories - totals.calories)
  const reference = Math.max(totals.calories, itemSum.calories, 1)
  if (itemSum.calories > 0 && (totals.calories <= 0 || caloriesMismatch / reference > 0.25)) {
    totals = {
      calories: itemSum.calories,
      protein: itemSum.protein || totals.protein,
      carbs: itemSum.carbs || totals.carbs,
      fat: itemSum.fat || totals.fat,
      fiber: itemSum.fiber || totals.fiber,
      sugar: itemSum.sugar || totals.sugar,
      sodium: itemSum.sodium || totals.sodium,
    }
  }

  if (totalAmountG <= 0) {
    totalAmountG = round(items.reduce((sum, item) => sum + item.amountG, 0), 0) || 100
  }
  if (totals.calories <= 0) throw aiError('malformed_response', 502, locale)

  const confidence: AiConfidence = ['low', 'medium', 'high'].includes(String(parsed.confidence))
    ? (String(parsed.confidence) as AiConfidence)
    : 'medium'

  const assumptions = (Array.isArray(parsed.assumptions) ? parsed.assumptions : [])
    .map((value: unknown) => String(value ?? '').trim().slice(0, 180))
    .filter(Boolean)
    .slice(0, 3)

  if (!assumptions.length) {
    assumptions.push(locale === 'uk'
      ? 'Розмір порції оцінено за наданими даними.'
      : 'Portion size estimated from the provided details.')
  }

  const goalNote = String(parsed.goalNote ?? '').trim().slice(0, 240)

  return {
    name,
    totalAmountG,
    totals,
    items,
    confidence,
    assumptions,
    goalNote,
  }
}

/* ------------------------------ Gemini call ------------------------------ */

let client: GoogleGenAI | null = null

function getClient(apiKey: string): GoogleGenAI {
  if (!client) {
    client = new GoogleGenAI({
      apiKey,
      httpOptions: { timeout: 30_000 },
    })
  }
  return client
}

function errorStatus(err: any): number {
  const direct = Number(err?.status || err?.code || 0)
  if (Number.isFinite(direct) && direct >= 100 && direct <= 599) return direct
  const match = String(err?.message || '').match(/"code"\s*:\s*(\d{3})/)
  return match ? Number(match[1]) : 0
}

function errorText(err: any): string {
  return String(err?.message || err?.data?.message || err?.data?.error?.message || '')
}

function classifyStatus(status: number, message: string): AiErrorCode | null {
  if (status === 429 || /RESOURCE_EXHAUSTED|quota exceeded|rate limit/i.test(message)) return 'rate_limited'
  if (status === 401 || status === 403 || /API[_ ]?KEY_INVALID|API key not valid|PERMISSION_DENIED|UNAUTHENTICATED/i.test(message)) {
    return 'invalid_api_key'
  }
  if (status === 503 || /UNAVAILABLE|overloaded|high demand/i.test(message)) return 'overloaded'
  if (status === 504 || /DEADLINE_EXCEEDED|deadline expired|timeout|timed out/i.test(message)) return 'timeout'
  if (status >= 500) return 'overloaded'
  if (/fetch failed|network|ENOTFOUND|ECONNREFUSED|ECONNRESET/i.test(message)) return 'network'
  return null
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

const AI_ERROR_HTTP: Record<AiErrorCode, number> = {
  unauthorized: 401,
  missing_api_key: 503,
  invalid_api_key: 503,
  daily_limit: 429,
  rate_limited: 429,
  overloaded: 503,
  timeout: 504,
  blocked: 422,
  empty_input: 400,
  future_date: 400,
  invalid_input: 400,
  invalid_image_type: 400,
  image_too_large: 400,
  malformed_response: 502,
  network: 502,
  unknown: 502,
}

async function generate(
  apiKey: string,
  model: string,
  prompt: string,
  image: AiAnalyzeInput['image'],
  locale: 'en' | 'uk',
): Promise<string> {
  const ai = getClient(apiKey)
  const contents = image
    ? [
        { inlineData: { mimeType: image.mimeType, data: image.data } },
        { text: prompt },
      ]
    : [{ text: prompt }]

  const response = await ai.models.generateContent({
    model,
    contents,
    config: {
      responseMimeType: 'application/json',
      responseSchema: analysisSchema,
      temperature: 0.2,
      maxOutputTokens: 4096,
      // Keep latency predictable for interactive meal logging while still
      // allowing brief reasoning for portion/brand estimates.
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  })

  const finishReason = String(response.candidates?.[0]?.finishReason || '')
  const blockReason = String(response.promptFeedback?.blockReason || '')
  if (blockReason || ['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'RECITATION'].includes(finishReason)) {
    throw aiError('blocked', 422, locale)
  }

  const text = response.text
  if (!text || !text.trim()) throw aiError('malformed_response', 502, locale)
  return text
}

export async function analyzeWithGemini(
  event: H3Event,
  user: User,
  input: AiAnalyzeInput,
): Promise<{ analysis: AiAnalysis; usage: AiUsage; model: string }> {
  const config = geminiRuntimeConfig(event)
  const settings = getSettings(user.id)
  const locale = localeOf(settings)

  const apiKey = config.apiKey
  if (!apiKey) throw aiError('missing_api_key', 503, locale)

  const usage = aiUsageSummary(user.id, event)
  if (usage.limit > 0 && usage.used >= usage.limit) {
    throw aiError('daily_limit', 429, locale, { limit: usage.limit })
  }

  const primary = config.primaryModel
  const fallback = config.fallbackModel
  const models = [primary, fallback].filter((model, index, list) => model && list.indexOf(model) === index)

  const prompt = buildPromptForUser(user.id, input, settings)
  // Primary once, then the fallback up to twice on transient failures
  // (429 rate limit, 503 overload, 504 timeout).
  const plan = models.length === 1
    ? [models[0]!, models[0]!]
    : [models[0]!, ...models.slice(1).flatMap((model) => [model, model])]
  let lastTypedError: any = null

  for (let i = 0; i < plan.length; i++) {
    const model = plan[i]!
    if (i > 0) await sleep(i >= 2 ? 600 : 250)
    try {
      const text = await generate(apiKey, model, prompt, input.image, locale)
      const analysis = sanitizeAiAnalysis(text, locale)
      const used = incrementAiUsage(user.id, appTodayKey(event))
      const limit = getAiDailyLimit()
      return {
        analysis,
        usage: {
          used,
          limit,
          remaining: limit > 0 ? Math.max(0, limit - used) : null,
        },
        model,
      }
    } catch (err: any) {
      const isOwnError = Boolean(err?.data?.code)
      const code: AiErrorCode | null = isOwnError
        ? err.data.code
        : classifyStatus(errorStatus(err), errorText(err))
      // Content blocks and malformed output will not improve on another model.
      if (code === 'blocked' || code === 'malformed_response' || code === 'invalid_api_key') {
        throw isOwnError ? err : aiError(code, AI_ERROR_HTTP[code], locale)
      }
      const retryable = code === 'rate_limited' || code === 'overloaded' || code === 'timeout'
      if (!retryable) {
        throw isOwnError ? err : aiError(code ?? 'unknown', AI_ERROR_HTTP[code ?? 'unknown'], locale)
      }
      lastTypedError = isOwnError ? err : aiError(code, AI_ERROR_HTTP[code], locale)
    }
  }

  throw lastTypedError ?? aiError('unknown', AI_ERROR_HTTP.unknown, locale)
}

/* ------------------------------ AI Coach advice ------------------------------ */

export interface AiAdviceInput {
  date: string
  mode: AiAdviceMode
  meal: CoachMeal | null
  hint: string
}

const MAX_HINT_LENGTH = 300

const COACH_MEAL_LABELS: Record<CoachMeal, { en: string; uk: string }> = {
  breakfast: { en: 'Breakfast', uk: 'Сніданок' },
  lunch: { en: 'Lunch', uk: 'Обід' },
  dinner: { en: 'Dinner', uk: 'Вечеря' },
  snacks: { en: 'Snacks', uk: 'Перекус' },
}

const FRUIT_PATTERN = /(apple|banana|berr|fruit|orange|pear|grape|kiwi|mango|melon|watermelon|peach|plum|cherr|strawberr|blueberr|raspberr|яблук|банан|ягід|ягод|фрукт|апельсин|груш|виноград|ківі|манго|дин|персик|слив|вишн|полуниц|чорниц|малин)/i

function isCoachMeal(value: unknown): value is CoachMeal {
  return typeof value === 'string' && (COACH_MEALS as readonly string[]).includes(value)
}

function defaultCoachMeal(timezone: string): CoachMeal {
  const hour = getCurrentHour(timezone)
  if (hour < 11) return 'breakfast'
  if (hour < 16) return 'lunch'
  if (hour < 21) return 'dinner'
  return 'snacks'
}

export function parseAiAdviceInput(
  body: any,
  locale: 'en' | 'uk',
  timezone: string = DEFAULT_TIMEZONE,
): AiAdviceInput {
  const date = typeof body?.date === 'string' ? body.date : ''
  if (!isValidISO(date)) throw aiError('invalid_input', 400, locale)
  if (isFutureISO(date, new Date(), timezone)) throw aiError('future_date', 400, locale)

  const mode = body?.mode
  if (mode !== 'meal_suggestion' && mode !== 'day_summary') {
    throw aiError('invalid_input', 400, locale)
  }

  let meal: CoachMeal | null = null
  if (mode === 'meal_suggestion') {
    const rawMeal = body?.meal
    if (rawMeal !== undefined && rawMeal !== null && rawMeal !== '') {
      if (!isCoachMeal(rawMeal)) throw aiError('invalid_input', 400, locale)
      meal = rawMeal
    } else {
      meal = defaultCoachMeal(timezone)
    }
  }

  const hint = String(body?.hint ?? '').trim()
  if (hint.length > MAX_HINT_LENGTH) throw aiError('invalid_input', 400, locale)

  return { date, mode, meal, hint }
}

function fmtNum(value: number, digits = 0): string {
  const n = Number(value)
  if (!Number.isFinite(n)) return '0'
  if (digits <= 0) return String(Math.round(n))
  const p = 10 ** digits
  return String(Math.round(n * p) / p)
}

function pctOfLimit(value: number, limit: number): string {
  if (!Number.isFinite(limit) || limit <= 0) return 'n/a'
  return `${Math.round((Number(value) || 0) / limit * 100)}%`
}

function currentTimeInZone(timezone: string): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date())
  } catch {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: DEFAULT_TIMEZONE,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date())
  }
}

interface AdvicePromptInput {
  event: H3Event
  userId: number
  input: AiAdviceInput
  settings: Settings
}

function buildAdvicePrompt({ event, userId, input, settings }: AdvicePromptInput): string {
  const locale = localeOf(settings)
  const localeName = locale === 'uk' ? 'Ukrainian (uk)' : 'English (en)'
  const timezone = appTimezone(event)
  const today = appTodayKey(event)
  const targets = computeTargets(settings)
  const db = useDb()

  const entries = (db.prepare(
    'SELECT * FROM entries WHERE user_id = ? AND date = ? ORDER BY sort ASC, id ASC',
  ).all(userId, input.date) as Record<string, any>[])
    .slice(0, 80)
    .map(mapEntryRow)

  const exercises = (db.prepare(
    'SELECT * FROM exercises WHERE user_id = ? AND date = ? ORDER BY id ASC',
  ).all(userId, input.date) as Record<string, any>[])
    .slice(0, 40)
    .map(mapExerciseRow)

  const imported = db.prepare(
    'SELECT * FROM imported_daily WHERE user_id = ? AND date = ?',
  ).get(userId, input.date) as Record<string, any> | undefined

  let consumed: Record<string, number> = {}
  if (entries.length) {
    consumed = sumNutrients(entries.map((entry) => ({
      nutrients: scaleNutrients(entry.per100, entry.amountG),
    })))
  } else if (imported) {
    consumed = {
      calories: Number(imported.calories) || 0,
      protein: Number(imported.protein) || 0,
      carbs: Number(imported.carbs) || 0,
      fat: Number(imported.fat) || 0,
      fiber: Number(imported.fiber) || 0,
    }
  }

  const eatenKcal = Number(consumed.calories) || 0
  const burnedKcal = exercises.reduce((sum, ex) => sum + (Number(ex.calories) || 0), 0)
  const remainingKcal = Math.round(targets.calories + burnedKcal - eatenKcal)

  const sugarLimit = KEY_NUTRIENT_LIMITS.sugar
  const sodiumLimit = KEY_NUTRIENT_LIMITS.sodium
  const sugar = Number(consumed.sugar) || 0
  const sodium = Number(consumed.sodium) || 0
  const fiber = Number(consumed.fiber) || 0

  const baseNutrientKeys = new Set(['calories', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'sodium'])
  const otherNutrients = NUTRIENTS
    .filter((def) => !baseNutrientKeys.has(def.key) && (Number(consumed[def.key]) || 0) > 0)
    .slice(0, 12)
    .map((def) => `${def.labelEn} ${fmtNum(consumed[def.key] || 0, def.digits)} ${def.unit}`)

  const fruitEntries = entries.filter((entry) => FRUIT_PATTERN.test(entry.name))
  const hasFruit = fruitEntries.length > 0

  const mealLines: string[] = []
  if (entries.length) {
    for (const meal of MEALS) {
      const mealEntries = entries.filter((entry) => entry.meal === meal)
      if (!mealEntries.length) continue
      mealLines.push(`${meal}:`)
      for (const entry of mealEntries) {
        const n = scaleNutrients(entry.per100, entry.amountG)
        mealLines.push(
          `- ${entry.name} — ${fmtNum(entry.amountG)} g, ${fmtNum(n.calories || 0)} kcal, `
          + `protein ${fmtNum(n.protein || 0, 1)} g, carbs ${fmtNum(n.carbs || 0, 1)} g, `
          + `fat ${fmtNum(n.fat || 0, 1)} g, fiber ${fmtNum(n.fiber || 0, 1)} g, `
          + `sugar ${fmtNum(n.sugar || 0, 1)} g, sodium ${fmtNum(n.sodium || 0)} mg`,
        )
      }
    }
  } else if (imported) {
    mealLines.push(
      `- Imported daily totals only (Cronometer): ${fmtNum(eatenKcal)} kcal, `
      + `protein ${fmtNum(consumed.protein || 0, 1)} g, carbs ${fmtNum(consumed.carbs || 0, 1)} g, `
      + `fat ${fmtNum(consumed.fat || 0, 1)} g, fiber ${fmtNum(fiber, 1)} g (individual foods not listed)`,
    )
  } else {
    mealLines.push('(nothing logged yet on this date)')
  }

  const exerciseLines = exercises.length
    ? exercises.map((ex) => {
        const mins = Number(ex.minutes) || 0
        return `- ${ex.name}${mins > 0 ? ` (${fmtNum(mins)} min)` : ''} — ${fmtNum(ex.calories || 0)} kcal burned`
      })
    : ['(no exercise logged)']

  const isToday = input.date === today
  const dayDiff = diffDays(today, input.date)
  const relation = isToday
    ? 'today'
    : dayDiff === 1
      ? 'yesterday'
      : dayDiff > 1
        ? `${dayDiff} days ago`
        : input.date

  const modeTask = input.mode === 'meal_suggestion'
    ? [
        `TASK — MEAL SUGGESTION for the "${input.meal}" meal slot (${COACH_MEAL_LABELS[input.meal!][locale]}).`,
        'Suggest 2–3 practical, realistic meal ideas for this slot that fit the remaining calories and macros (pay special attention to the protein vs carbs/fat balance), and respect the sugar and sodium limits.',
        'Give approximate portions and keep the ideas easy to prepare with everyday foods unless the user hint says otherwise.',
        input.hint
          ? `Incorporate the user's hint/preference: "${input.hint}".`
          : 'No extra user hint was provided.',
      ]
    : [
        `TASK — DAY SUMMARY for ${input.date} (${relation}).`,
        'Objectively summarize how this day went: what worked well, calorie and macro balance, and sugar/sodium/fiber notes.',
        hasFruit
          ? 'Fruit entries are present on this day, so if sugar is high, distinguish natural sugar from fruit rather than scolding harshly.'
          : 'If sugar is high without fruit entries, note it calmly and practically.',
        isToday
          ? 'Finish with 1–2 concrete, actionable tips for the rest of today.'
          : 'Finish with 1–2 concrete, actionable tips for tomorrow.',
        'If little or nothing was logged, say so gently without judgement and give a simple starting point.',
      ]

  const lines = [
    'You are CaloriBOO’s AI Coach, a supportive, practical nutrition advisor. Use only the data provided below; do not invent foods or numbers that are not implied by it.',
    '',
    `OUTPUT LANGUAGE: ${localeName}. Write the entire response in this language.`,
    `USER UNITS: ${settings.units === 'imperial' ? 'imperial preference' : 'metric preference'} (nutrition values always use kcal, g and mg).`,
    '',
    'OUTPUT FORMAT (strict):',
    '- Plain readable text only. Do NOT use markdown: no headings with #, no **bold**, no tables, no code blocks.',
    '- Target roughly 120–220 words. Use 2–4 short paragraphs, or a short intro plus simple lines starting with "- ".',
    '- No greetings, no filler, no sign-off. Start directly with the useful content.',
    '- Tone: supportive, calm, concise, practical. Never shame or moralise.',
    '- Safety: no extreme or unsafe diet advice, no detoxes, no prolonged fasting, no medical claims.',
    '',
    'USER PROFILE (non-PII context only; never identify or contact the user):',
    `- Sex: ${settings.sex}`,
    `- Age: ${settings.age}`,
    `- Height: ${settings.heightCm} cm`,
    `- Weight: ${settings.weightKg} kg`,
    `- Activity level: ${settings.activity}`,
    `- Goal: ${settings.goal}`,
    `- Pace: ${settings.rateKgWeek} kg/week`,
    `- Unit system: ${settings.units}`,
    `- Locale: ${locale}`,
    `- Daily targets: ${targets.calories} kcal, protein ${targets.protein} g, carbs ${targets.carbs} g, fat ${targets.fat} g, fiber ${targets.fiber} g`,
    `- Sugar upper limit: ${sugarLimit} g/day`,
    `- Sodium upper limit: ${sodiumLimit} mg/day`,
    '',
    'DAY STATUS:',
    `- Date: ${input.date} (${relation})`,
    `- Is today: ${isToday ? 'yes' : 'no'}`,
    `- Current local time (${timezone}): ${currentTimeInZone(timezone)}${isToday ? '' : ' (reference only; the day being reviewed is not today)'}`,
    `- Calories eaten: ${fmtNum(eatenKcal)} kcal`,
    `- Calories burned by exercise: ${fmtNum(burnedKcal)} kcal`,
    `- Remaining calories (target + burned - eaten): ${fmtNum(remainingKcal)} kcal`,
    `- Protein: eaten ${fmtNum(consumed.protein || 0, 1)} g / target ${targets.protein} g / remaining ${fmtNum(targets.protein - (Number(consumed.protein) || 0), 1)} g`,
    `- Carbs: eaten ${fmtNum(consumed.carbs || 0, 1)} g / target ${targets.carbs} g / remaining ${fmtNum(targets.carbs - (Number(consumed.carbs) || 0), 1)} g`,
    `- Fat: eaten ${fmtNum(consumed.fat || 0, 1)} g / target ${targets.fat} g / remaining ${fmtNum(targets.fat - (Number(consumed.fat) || 0), 1)} g`,
    `- Fiber: ${fmtNum(fiber, 1)} g / target ${targets.fiber} g (${pctOfLimit(fiber, targets.fiber)} of target)`,
    `- Sugar: ${fmtNum(sugar, 1)} g (${pctOfLimit(sugar, sugarLimit)} of ${sugarLimit} g limit)`,
    `- Sodium: ${fmtNum(sodium)} mg (${pctOfLimit(sodium, sodiumLimit)} of ${sodiumLimit} mg limit)`,
    `- Other logged nutrients (non-zero): ${otherNutrients.length ? otherNutrients.join(', ') : 'none'}`,
    `- Fruit entries present: ${hasFruit ? 'yes' : 'no'}`,
    '',
    'FOOD ENTRIES GROUPED BY MEAL:',
    ...mealLines,
    '',
    'EXERCISE LOGGED:',
    ...exerciseLines,
    '',
    ...modeTask,
    '',
    'RULES:',
    '1. Ground every suggestion in the numbers above (remaining calories/macros, limits, time of day if today).',
    '2. Be realistic about portions and food combinations; avoid unrealistic or very restrictive plans.',
    '3. If remaining calories are very low, suggest something light and protein-forward rather than skipping meals.',
    '4. If the day is empty, handle it gracefully and offer a simple, practical starting point.',
    '5. Return only the plain-text advice, with no extra labels or markdown.',
  ]

  return lines.join('\n')
}

function sanitizeAdviceText(raw: string): string {
  let text = String(raw || '').replace(/\r\n?/g, '\n')
  text = text.replace(/```[a-zA-Z0-9_-]*\n?/g, '').replace(/```/g, '')
  const lines = text.split('\n').map((line) => {
    let out = line
    out = out.replace(/^\s{0,3}#{1,6}\s+/, '')
    out = out.replace(/^\s*#{1,6}\s*$/, '')
    out = out.replace(/\*\*(.+?)\*\*/g, '$1')
    out = out.replace(/__(.+?)__/g, '$1')
    out = out.replace(/`([^`]+)`/g, '$1')
    out = out.replace(/^\s*[*•]\s+/, '- ')
    if (/^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(out)) return ''
    return out
  })
  text = lines.join('\n')
  text = text.replace(/[ \t]+\n/g, '\n')
  text = text.replace(/\n{3,}/g, '\n\n').trim()
  return text.slice(0, 4000)
}

function buildAdviceTitle(input: AiAdviceInput, locale: 'en' | 'uk'): string {
  const dateLabel = new Intl.DateTimeFormat(locale === 'uk' ? 'uk-UA' : 'en-US', {
    month: 'short',
    day: 'numeric',
  }).format(parseISO(input.date))

  if (input.mode === 'meal_suggestion' && input.meal) {
    const mealLabel = COACH_MEAL_LABELS[input.meal][locale]
    return locale === 'uk'
      ? `Ідея: ${mealLabel} · ${dateLabel}`
      : `${mealLabel} idea · ${dateLabel}`
  }
  return locale === 'uk' ? `Підсумок дня · ${dateLabel}` : `Day summary · ${dateLabel}`
}

async function generatePlainText(
  apiKey: string,
  model: string,
  prompt: string,
  locale: 'en' | 'uk',
): Promise<string> {
  const ai = getClient(apiKey)
  const response = await ai.models.generateContent({
    model,
    contents: [{ text: prompt }],
    config: {
      responseMimeType: 'text/plain',
      temperature: 0.6,
      maxOutputTokens: 1400,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  })

  const finishReason = String(response.candidates?.[0]?.finishReason || '')
  const blockReason = String(response.promptFeedback?.blockReason || '')
  if (blockReason || ['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'RECITATION'].includes(finishReason)) {
    throw aiError('blocked', 422, locale)
  }

  const text = response.text
  if (!text || !text.trim()) throw aiError('malformed_response', 502, locale)
  return text
}

export async function adviseWithGemini(
  event: H3Event,
  user: User,
  input: AiAdviceInput,
): Promise<AiAdviceResponse> {
  const config = geminiRuntimeConfig(event)
  const settings = getSettings(user.id)
  const locale = localeOf(settings)

  const apiKey = config.apiKey
  if (!apiKey) throw aiError('missing_api_key', 503, locale)

  const usage = aiUsageSummary(user.id, event)
  if (usage.limit > 0 && usage.used >= usage.limit) {
    throw aiError('daily_limit', 429, locale, { limit: usage.limit })
  }

  const primary = config.primaryModel
  const fallback = config.fallbackModel
  const models = [primary, fallback].filter((model, index, list) => model && list.indexOf(model) === index)
  const prompt = buildAdvicePrompt({ event, userId: user.id, input, settings })
  const plan = models.length === 1
    ? [models[0]!, models[0]!]
    : [models[0]!, ...models.slice(1).flatMap((model) => [model, model])]
  let lastTypedError: any = null

  for (let i = 0; i < plan.length; i++) {
    const model = plan[i]!
    if (i > 0) await sleep(i >= 2 ? 600 : 250)
    try {
      const raw = await generatePlainText(apiKey, model, prompt, locale)
      const advice = sanitizeAdviceText(raw)
      if (!advice) throw aiError('malformed_response', 502, locale)
      const used = incrementAiUsage(user.id, appTodayKey(event))
      const limit = getAiDailyLimit()
      return {
        advice,
        mode: input.mode,
        date: input.date,
        meal: input.meal,
        suggestedTitle: buildAdviceTitle(input, locale),
        quota: {
          used,
          limit,
          remaining: limit > 0 ? Math.max(0, limit - used) : null,
        },
      }
    } catch (err: any) {
      const isOwnError = Boolean(err?.data?.code)
      const code: AiErrorCode | null = isOwnError
        ? err.data.code
        : classifyStatus(errorStatus(err), errorText(err))
      if (code === 'blocked' || code === 'malformed_response' || code === 'invalid_api_key') {
        throw isOwnError ? err : aiError(code, AI_ERROR_HTTP[code], locale)
      }
      const retryable = code === 'rate_limited' || code === 'overloaded' || code === 'timeout'
      if (!retryable) {
        throw isOwnError ? err : aiError(code ?? 'unknown', AI_ERROR_HTTP[code ?? 'unknown'], locale)
      }
      lastTypedError = isOwnError ? err : aiError(code, AI_ERROR_HTTP[code], locale)
    }
  }

  throw lastTypedError ?? aiError('unknown', AI_ERROR_HTTP.unknown, locale)
}
