export type MealKey = 'breakfast' | 'lunch' | 'dinner' | 'snacks' | 'supplements'
export const MEALS: MealKey[] = ['breakfast', 'lunch', 'dinner', 'snacks', 'supplements']

export type Sex = 'female' | 'male'
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'veryActive'
export type Goal = 'lose' | 'maintain' | 'gain'

export interface User {
  id: number
  username: string
  displayName: string
  locale: 'en' | 'uk'
}

export interface Settings {
  heightCm: number
  weightKg: number
  age: number
  sex: Sex
  activity: ActivityLevel
  goal: Goal
  rateKgWeek: number
  calorieOverride: number | null
  proteinPct: number
  carbsPct: number
  fatPct: number
  fiberTarget: number
  units: 'metric' | 'imperial'
  videoEnabled: boolean
  videoDim: number
  locale: 'en' | 'uk'
}

export interface Targets {
  bmr: number
  tdee: number
  calculated: number
  calories: number
  isOverride: boolean
  protein: number
  carbs: number
  fat: number
  fiber: number
  bmi: number
}

export interface FoodUnits {
  piece?: number
  cup?: number
  tbsp?: number
  tsp?: number
}

export interface Food {
  id: number | null
  name: string
  nameUk?: string | null
  brand?: string | null
  source: 'seed' | 'custom' | 'ai' | 'import' | 'quick'
  per100: Record<string, number>
  servingG: number
  units: FoodUnits
  favorite: boolean
}

export type UnitKey = 'g' | 'oz' | 'ml' | 'serving' | 'piece' | 'cup' | 'tbsp' | 'tsp'

export interface Entry {
  id: number
  date: string
  meal: MealKey
  foodId: number | null
  name: string
  amountG: number
  quantity: number
  unit: UnitKey
  per100: Record<string, number>
  sort: number
  /** Filled when the source food still exists (used for unit conversion when editing). */
  servingG?: number
  foodUnits?: FoodUnits
}

export interface Exercise {
  id: number
  date: string
  name: string
  minutes: number
  calories: number
}

export interface WeightLog {
  id: number
  date: string
  weightKg: number
}

export interface VideoItem {
  id: number
  filename: string
  title: string
  mime: string
  size: number
  createdAt: string
}
