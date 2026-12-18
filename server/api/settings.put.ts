import { computeTargets, clamp } from '~~/shared/units'

export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const body = (await readBody(event)) || {}
  const patch: Record<string, unknown> = {}

  if ('heightCm' in body) patch.heightCm = clamp(Number(body.heightCm) || 170, 80, 250)
  if ('weightKg' in body) patch.weightKg = clamp(Number(body.weightKg) || 70, 25, 400)
  if ('age' in body) patch.age = Math.round(clamp(Number(body.age) || 30, 10, 120))
  if ('sex' in body) patch.sex = body.sex === 'male' ? 'male' : 'female'
  if ('activity' in body) {
    patch.activity = ['sedentary', 'light', 'moderate', 'active', 'veryActive'].includes(body.activity)
      ? body.activity
      : 'moderate'
  }
  if ('goal' in body) patch.goal = ['lose', 'maintain', 'gain'].includes(body.goal) ? body.goal : 'maintain'
  if ('rateKgWeek' in body) patch.rateKgWeek = clamp(Number(body.rateKgWeek) || 0, 0, 1.5)
  if ('calorieOverride' in body) {
    const n = Number(body.calorieOverride)
    patch.calorieOverride = body.calorieOverride === null || body.calorieOverride === '' || !Number.isFinite(n) || n <= 0
      ? null
      : clamp(Math.round(n), 600, 10000)
  }
  for (const key of ['proteinPct', 'carbsPct', 'fatPct'] as const) {
    if (key in body) patch[key] = clamp(Number(body[key]) || 0, 0, 100)
  }
  if ('fiberTarget' in body) patch.fiberTarget = clamp(Number(body.fiberTarget) || 28, 0, 100)
  if ('units' in body) patch.units = body.units === 'imperial' ? 'imperial' : 'metric'
  if ('videoEnabled' in body) patch.videoEnabled = Boolean(body.videoEnabled)
  if ('videoDim' in body) patch.videoDim = clamp(Number(body.videoDim) || 0, 0, 0.9)
  if ('locale' in body) patch.locale = body.locale === 'uk' ? 'uk' : 'en'

  let updatedUser = user
  if ('displayName' in body) {
    const displayName = String(body.displayName || '').trim().slice(0, 60)
    if (displayName) {
      useDb().prepare('UPDATE users SET display_name = ? WHERE id = ?').run(displayName, user.id)
      updatedUser = { ...user, displayName }
    }
  }
  if (patch.locale) {
    useDb().prepare('UPDATE users SET locale = ? WHERE id = ?').run(String(patch.locale), user.id)
    updatedUser = { ...updatedUser, locale: patch.locale === 'uk' ? 'uk' : 'en' }
  }

  const settings = updateSettings(user.id, patch)
  return { settings, targets: computeTargets(settings), user: updatedUser }
})
