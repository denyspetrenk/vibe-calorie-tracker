import { availableUnits, gramsPerUnit, UNIT_LABELS } from '~~/shared/units'
import type { Entry, Food, UnitKey } from '~~/shared/types'

export function foodName(food: Pick<Food, 'name' | 'nameUk'>, locale: string): string {
  return locale === 'uk' && food.nameUk ? food.nameUk : food.name
}

export function unitLabel(unit: UnitKey, locale: string): string {
  return locale === 'uk' ? UNIT_LABELS[unit].uk : UNIT_LABELS[unit].en
}

export function entryAvailableUnits(entry: Entry): UnitKey[] {
  const units = availableUnits({ servingG: entry.servingG || 100, units: entry.foodUnits || {} })
  if (!units.includes(entry.unit)) units.push(entry.unit)
  return units
}

export function entryGramsPerUnit(entry: Entry, unit: UnitKey): number {
  if (unit === entry.unit && entry.quantity > 0) return entry.amountG / entry.quantity
  return gramsPerUnit({ servingG: entry.servingG || 100, units: entry.foodUnits || {} }, unit)
}

export function formatQuantity(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return '0'
  const rounded = Math.round(n * Math.pow(10, digits)) / Math.pow(10, digits)
  return String(rounded)
}

export function formatWeight(kg: number, units: 'metric' | 'imperial', digits = 1): string {
  const v = units === 'imperial' ? kg * 2.2046226218 : kg
  return `${v.toFixed(digits)} ${units === 'imperial' ? 'lb' : 'kg'}`
}

export function formatHeight(cm: number, units: 'metric' | 'imperial'): string {
  if (units === 'imperial') {
    const totalIn = cm / 2.54
    const feet = Math.floor(totalIn / 12)
    const inches = Math.round(totalIn - feet * 12)
    return `${feet}′ ${inches}″`
  }
  return `${Math.round(cm)} cm`
}
