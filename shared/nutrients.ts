export type NutrientCategory = 'macro' | 'vitamin' | 'mineral' | 'other'

export interface NutrientDef {
  key: string
  labelEn: string
  labelUk: string
  unit: 'kcal' | 'g' | 'mg' | 'µg'
  /** Daily value used for the %DV panel. Macros use their own targets where relevant. */
  dv: number
  category: NutrientCategory
  digits: number
  /** Extra CSV header aliases (lowercase, no units) used by the importer. */
  aliases?: string[]
}

export const NUTRIENTS: NutrientDef[] = [
  { key: 'calories', labelEn: 'Calories', labelUk: 'Калорії', unit: 'kcal', dv: 2000, category: 'macro', digits: 0, aliases: ['calories', 'energy', 'kcal', 'energy kcal'] },
  { key: 'protein', labelEn: 'Protein', labelUk: 'Білки', unit: 'g', dv: 50, category: 'macro', digits: 1, aliases: ['protein'] },
  { key: 'carbs', labelEn: 'Carbohydrates', labelUk: 'Вуглеводи', unit: 'g', dv: 275, category: 'macro', digits: 1, aliases: ['carbs', 'carbohydrates', 'carbohydrate', 'total carbohydrate'] },
  { key: 'fat', labelEn: 'Fat', labelUk: 'Жири', unit: 'g', dv: 78, category: 'macro', digits: 1, aliases: ['fat', 'total fat', 'total lipid fat'] },
  { key: 'fiber', labelEn: 'Fiber', labelUk: 'Клітковина', unit: 'g', dv: 28, category: 'macro', digits: 1, aliases: ['fiber', 'dietary fiber', 'fibre'] },
  { key: 'sugar', labelEn: 'Sugars', labelUk: 'Цукри', unit: 'g', dv: 50, category: 'macro', digits: 1, aliases: ['sugars', 'sugar', 'total sugars'] },
  { key: 'saturatedFat', labelEn: 'Saturated fat', labelUk: 'Насичені жири', unit: 'g', dv: 20, category: 'macro', digits: 1, aliases: ['saturated fat', 'saturated', 'saturates'] },
  { key: 'cholesterol', labelEn: 'Cholesterol', labelUk: 'Холестерин', unit: 'mg', dv: 300, category: 'other', digits: 0, aliases: ['cholesterol'] },
  { key: 'sodium', labelEn: 'Sodium', labelUk: 'Натрій', unit: 'mg', dv: 2300, category: 'mineral', digits: 0, aliases: ['sodium'] },
  { key: 'potassium', labelEn: 'Potassium', labelUk: 'Калій', unit: 'mg', dv: 4700, category: 'mineral', digits: 0, aliases: ['potassium'] },
  { key: 'calcium', labelEn: 'Calcium', labelUk: 'Кальцій', unit: 'mg', dv: 1300, category: 'mineral', digits: 0, aliases: ['calcium'] },
  { key: 'iron', labelEn: 'Iron', labelUk: 'Залізо', unit: 'mg', dv: 18, category: 'mineral', digits: 1, aliases: ['iron'] },
  { key: 'magnesium', labelEn: 'Magnesium', labelUk: 'Магній', unit: 'mg', dv: 420, category: 'mineral', digits: 0, aliases: ['magnesium'] },
  { key: 'zinc', labelEn: 'Zinc', labelUk: 'Цинк', unit: 'mg', dv: 11, category: 'mineral', digits: 1, aliases: ['zinc'] },
  { key: 'phosphorus', labelEn: 'Phosphorus', labelUk: 'Фосфор', unit: 'mg', dv: 1250, category: 'mineral', digits: 0, aliases: ['phosphorus'] },
  { key: 'copper', labelEn: 'Copper', labelUk: 'Мідь', unit: 'mg', dv: 0.9, category: 'mineral', digits: 2, aliases: ['copper'] },
  { key: 'manganese', labelEn: 'Manganese', labelUk: 'Марганець', unit: 'mg', dv: 2.3, category: 'mineral', digits: 2, aliases: ['manganese'] },
  { key: 'selenium', labelEn: 'Selenium', labelUk: 'Селен', unit: 'µg', dv: 55, category: 'mineral', digits: 0, aliases: ['selenium'] },
  { key: 'vitaminA', labelEn: 'Vitamin A', labelUk: 'Вітамін A', unit: 'µg', dv: 900, category: 'vitamin', digits: 0, aliases: ['vitamin a', 'vitamin a rae', 'vitamin a iu'] },
  { key: 'vitaminC', labelEn: 'Vitamin C', labelUk: 'Вітамін C', unit: 'mg', dv: 90, category: 'vitamin', digits: 1, aliases: ['vitamin c'] },
  { key: 'vitaminD', labelEn: 'Vitamin D', labelUk: 'Вітамін D', unit: 'µg', dv: 20, category: 'vitamin', digits: 1, aliases: ['vitamin d'] },
  { key: 'vitaminE', labelEn: 'Vitamin E', labelUk: 'Вітамін E', unit: 'mg', dv: 15, category: 'vitamin', digits: 1, aliases: ['vitamin e'] },
  { key: 'vitaminK', labelEn: 'Vitamin K', labelUk: 'Вітамін K', unit: 'µg', dv: 120, category: 'vitamin', digits: 1, aliases: ['vitamin k'] },
  { key: 'thiamin', labelEn: 'Thiamin (B1)', labelUk: 'Тіамін (B1)', unit: 'mg', dv: 1.2, category: 'vitamin', digits: 2, aliases: ['thiamin', 'thiamine', 'vitamin b1', 'b1'] },
  { key: 'riboflavin', labelEn: 'Riboflavin (B2)', labelUk: 'Рибофлавін (B2)', unit: 'mg', dv: 1.3, category: 'vitamin', digits: 2, aliases: ['riboflavin', 'vitamin b2', 'b2'] },
  { key: 'niacin', labelEn: 'Niacin (B3)', labelUk: 'Ніацин (B3)', unit: 'mg', dv: 16, category: 'vitamin', digits: 1, aliases: ['niacin', 'vitamin b3', 'b3'] },
  { key: 'pantothenicAcid', labelEn: 'Pantothenic acid (B5)', labelUk: 'Пантотенова кислота (B5)', unit: 'mg', dv: 5, category: 'vitamin', digits: 2, aliases: ['pantothenic acid', 'vitamin b5', 'b5'] },
  { key: 'vitaminB6', labelEn: 'Vitamin B6', labelUk: 'Вітамін B6', unit: 'mg', dv: 1.7, category: 'vitamin', digits: 2, aliases: ['vitamin b6', 'b6'] },
  { key: 'biotin', labelEn: 'Biotin (B7)', labelUk: 'Біотин (B7)', unit: 'µg', dv: 30, category: 'vitamin', digits: 1, aliases: ['biotin', 'vitamin b7', 'b7'] },
  { key: 'folate', labelEn: 'Folate (B9)', labelUk: 'Фолат (B9)', unit: 'µg', dv: 400, category: 'vitamin', digits: 0, aliases: ['folate', 'folic acid', 'vitamin b9', 'b9'] },
  { key: 'vitaminB12', labelEn: 'Vitamin B12', labelUk: 'Вітамін B12', unit: 'µg', dv: 2.4, category: 'vitamin', digits: 2, aliases: ['vitamin b12', 'b12', 'cobalamin'] },
  { key: 'choline', labelEn: 'Choline', labelUk: 'Холін', unit: 'mg', dv: 550, category: 'other', digits: 0, aliases: ['choline'] },
]

export const NUTRIENT_MAP: Record<string, NutrientDef> = Object.fromEntries(
  NUTRIENTS.map((n) => [n.key, n]),
)

/** Daily upper limits used by the Diary limit warnings and Key Nutrients card. */
export const KEY_NUTRIENT_LIMITS = {
  sugar: NUTRIENT_MAP.sugar!.dv,
  sodium: NUTRIENT_MAP.sodium!.dv,
} as const

export type NutrientLimitStatus = 'normal' | 'warning' | 'exceeded'

export function nutrientLimitProgress(value: number, limit: number): {
  pctRaw: number
  pct: number
  status: NutrientLimitStatus
} {
  const safeValue = Number.isFinite(value) && value > 0 ? value : 0
  const pctRaw = limit > 0 ? (safeValue / limit) * 100 : 0
  const pct = Math.round(pctRaw)
  const status: NutrientLimitStatus = pctRaw >= 100 ? 'exceeded' : pctRaw >= 80 ? 'warning' : 'normal'
  return { pctRaw, pct, status }
}

export const MACRO_KEYS = ['protein', 'carbs', 'fat'] as const

export const MICRO_NUTRIENTS = NUTRIENTS.filter((n) => !['calories', 'protein', 'carbs', 'fat'].includes(n.key))

export const VITAMINS = NUTRIENTS.filter((n) => n.category === 'vitamin')
export const MINERALS = NUTRIENTS.filter((n) => n.category === 'mineral')

export function emptyNutrients(): Record<string, number> {
  const out: Record<string, number> = {}
  for (const n of NUTRIENTS) out[n.key] = 0
  return out
}

export function normalizeNutrients(input: Record<string, unknown> | null | undefined): Record<string, number> {
  const out: Record<string, number> = {}
  if (!input) return out
  for (const n of NUTRIENTS) {
    const raw = input[n.key]
    const v = typeof raw === 'number' ? raw : Number(raw)
    if (Number.isFinite(v) && v !== 0) out[n.key] = v
  }
  return out
}

export function scaleNutrients(per100: Record<string, number>, grams: number): Record<string, number> {
  const factor = grams / 100
  const out: Record<string, number> = {}
  for (const n of NUTRIENTS) {
    const v = per100[n.key]
    if (v) out[n.key] = v * factor
  }
  return out
}

export function sumNutrients(list: Array<{ nutrients: Record<string, number> }>): Record<string, number> {
  const out = emptyNutrients()
  for (const item of list) {
    for (const key in item.nutrients) {
      const v = item.nutrients[key]
      if (v) out[key] = (out[key] || 0) + v
    }
  }
  return out
}

export function nutrientLabel(def: NutrientDef, locale: string): string {
  return locale === 'uk' ? def.labelUk : def.labelEn
}

export function formatNutrientValue(def: NutrientDef, value: number): string {
  if (!Number.isFinite(value)) return '0'
  const v = value >= 100 ? Math.round(value) : Number(value.toFixed(def.digits))
  return v.toLocaleString('en-US', { maximumFractionDigits: def.digits })
}
