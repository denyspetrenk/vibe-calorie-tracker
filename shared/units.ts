import type { Food, FoodUnits, UnitKey } from './types'
import type { ActivityLevel, Goal, Settings, Targets } from './types'

export const LB_PER_KG = 2.2046226218
export const OZ_PER_GRAM = 1 / 28.349523125

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  veryActive: 1.9,
}

export function computeTargets(s: Pick<Settings,
  'heightCm' | 'weightKg' | 'age' | 'sex' | 'activity' | 'goal' | 'rateKgWeek' |
  'calorieOverride' | 'proteinPct' | 'carbsPct' | 'fatPct' | 'fiberTarget'>): Targets {
  const heightCm = clamp(Number(s.heightCm) || 170, 80, 250)
  const weightKg = clamp(Number(s.weightKg) || 70, 25, 400)
  const age = clamp(Number(s.age) || 30, 10, 120)

  const bmrRaw = 10 * weightKg + 6.25 * heightCm - 5 * age + (s.sex === 'male' ? 5 : -161)
  const bmr = Math.round(bmrRaw)
  const tdee = Math.round(bmrRaw * (ACTIVITY_MULTIPLIERS[s.activity] || 1.375))

  const rate = clamp(Number(s.rateKgWeek) || 0, 0, 1.5)
  let adjustment = 0
  if (s.goal === 'lose') adjustment = -(rate * 7700) / 7
  else if (s.goal === 'gain') adjustment = (rate * 7700) / 7

  const calculated = Math.max(1000, Math.round(tdee + adjustment))
  const isOverride = Number.isFinite(Number(s.calorieOverride)) && Number(s.calorieOverride) > 0
  const calories = isOverride ? Math.round(Number(s.calorieOverride)) : calculated

  const pPct = clamp(Number(s.proteinPct) || 0, 0, 100)
  const cPct = clamp(Number(s.carbsPct) || 0, 0, 100)
  const fPct = clamp(Number(s.fatPct) || 0, 0, 100)

  const bmi = weightKg / Math.pow(heightCm / 100, 2)

  return {
    bmr,
    tdee,
    calculated,
    calories,
    isOverride,
    protein: Math.round((calories * pPct) / 100 / 4),
    carbs: Math.round((calories * cPct) / 100 / 4),
    fat: Math.round((calories * fPct) / 100 / 9),
    fiber: Math.round(Number(s.fiberTarget) || 28),
    bmi: Math.round(bmi * 10) / 10,
  }
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

export const UNIT_GRAMS: Partial<Record<UnitKey, number>> = {
  g: 1,
  oz: 28.349523125,
  ml: 1,
  tbsp: 15,
  tsp: 5,
}

export function availableUnits(food: Pick<Food, 'servingG' | 'units'>): UnitKey[] {
  const units: UnitKey[] = ['g', 'serving']
  if (food.units?.piece) units.push('piece')
  if (food.units?.cup) units.push('cup')
  if (food.units?.tbsp) units.push('tbsp')
  units.push('oz')
  if (food.units?.tsp) units.push('tsp')
  return units
}

export function gramsPerUnit(food: Pick<Food, 'servingG' | 'units'>, unit: UnitKey): number {
  if (unit === 'serving') return Number(food.servingG) || 100
  if (unit === 'piece') return Number(food.units?.piece) || Number(food.servingG) || 100
  if (unit === 'cup') return Number(food.units?.cup) || 240
  if (unit === 'tbsp') return Number(food.units?.tbsp) || 15
  if (unit === 'tsp') return Number(food.units?.tsp) || 5
  return UNIT_GRAMS[unit] || 1
}

export function toGrams(food: Pick<Food, 'servingG' | 'units'>, quantity: number, unit: UnitKey): number {
  const q = Number(quantity)
  if (!Number.isFinite(q) || q <= 0) return 0
  return Math.round(q * gramsPerUnit(food, unit) * 100) / 100
}

export function defaultUnits(): FoodUnits {
  return {}
}

export const UNIT_LABELS: Record<UnitKey, { en: string; uk: string; pluralEn?: string }> = {
  g: { en: 'g', uk: 'г' },
  oz: { en: 'oz', uk: 'унц' },
  ml: { en: 'ml', uk: 'мл' },
  serving: { en: 'serving', uk: 'порція' },
  piece: { en: 'piece', uk: 'шт' },
  cup: { en: 'cup', uk: 'склянка' },
  tbsp: { en: 'tbsp', uk: 'ст. л.' },
  tsp: { en: 'tsp', uk: 'ч. л.' },
}

export function kgToDisplay(kg: number, units: 'metric' | 'imperial'): number {
  return units === 'imperial' ? kg * LB_PER_KG : kg
}

export function displayToKg(value: number, units: 'metric' | 'imperial'): number {
  return units === 'imperial' ? value / LB_PER_KG : value
}

export function cmToDisplay(cm: number, units: 'metric' | 'imperial'): number {
  return units === 'imperial' ? cm / 2.54 : cm
}

export function displayToCm(value: number, units: 'metric' | 'imperial'): number {
  return units === 'imperial' ? value * 2.54 : value
}

export function activityLabels(): Record<ActivityLevel, { en: string; uk: string }> {
  return {
    sedentary: { en: 'Sedentary (little exercise)', uk: 'Сидячий (мало руху)' },
    light: { en: 'Lightly active (1–3 days/week)', uk: 'Легка активність (1–3 дні/тиждень)' },
    moderate: { en: 'Moderately active (3–5 days/week)', uk: 'Помірна активність (3–5 днів/тиждень)' },
    active: { en: 'Very active (6–7 days/week)', uk: 'Висока активність (6–7 днів/тиждень)' },
    veryActive: { en: 'Athlete (physical job + training)', uk: 'Атлет (фізична робота + тренування)' },
  }
}

export function goalLabels(): Record<Goal, { en: string; uk: string }> {
  return {
    lose: { en: 'Lose weight', uk: 'Схуднути' },
    maintain: { en: 'Maintain weight', uk: 'Підтримувати вагу' },
    gain: { en: 'Gain weight', uk: 'Набрати вагу' },
  }
}

/** MET values for the built-in exercise presets. */
export const EXERCISE_PRESETS: Array<{ key: string; en: string; uk: string; met: number }> = [
  { key: 'walking', en: 'Walking', uk: 'Ходьба', met: 3.5 },
  { key: 'running', en: 'Running', uk: 'Біг', met: 8.3 },
  { key: 'cycling', en: 'Cycling', uk: 'Велосипед', met: 7.5 },
  { key: 'strength', en: 'Strength training', uk: 'Силові тренування', met: 5 },
  { key: 'yoga', en: 'Yoga', uk: 'Йога', met: 3 },
  { key: 'swimming', en: 'Swimming', uk: 'Плавання', met: 7 },
  { key: 'hiit', en: 'HIIT', uk: 'HIIT', met: 9 },
  { key: 'dancing', en: 'Dancing', uk: 'Танці', met: 5.5 },
]

export function estimateExerciseCalories(met: number, weightKg: number, minutes: number): number {
  return Math.round(met * 3.5 * weightKg / 200 * minutes)
}
