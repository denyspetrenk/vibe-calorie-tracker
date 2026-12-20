import { existsSync } from 'node:fs'
import type { H3Event } from 'h3'
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai'
import type { Schema } from '@google/genai'
import type {
  AiAnalysis,
  AiConfidence,
  AiFoodItem,
  AiNutrients,
  AiUsage,
  MealKey,
  Settings,
  User,
} from '~~/shared/types'
import { MEALS } from '~~/shared/types'
import { DEFAULT_TIMEZONE, isFutureISO, isValidISO } from '~~/shared/dates'
import { scaleNutrients, sumNutrients } from '~~/shared/nutrients'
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
