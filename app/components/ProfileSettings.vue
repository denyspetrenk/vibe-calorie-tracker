<script setup lang="ts">
import { Save, UserRound, Target, Info } from '@lucide/vue'
import type { ActivityLevel, Goal, Settings, Sex } from '~~/shared/types'
import {
  activityLabels, goalLabels, computeTargets, LB_PER_KG, clamp,
} from '~~/shared/units'

const { t, locale, formatNumber, formatDate } = useI18n()
const auth = useAuth()
const toast = useToast()

const saved = computed(() => auth.settings.value)
const user = computed(() => auth.user.value)

const displayName = ref('')
const sex = ref<Sex>('female')
const age = ref('30')
const activity = ref<ActivityLevel>('moderate')
const goal = ref<Goal>('maintain')
const rate = ref('0.5')
const units = ref<'metric' | 'imperial'>('metric')
const height = ref('170')
const weight = ref('70')
const proteinPct = ref('30')
const carbsPct = ref('40')
const fatPct = ref('30')
const fiberTarget = ref('28')
const useOverride = ref(false)
const override = ref('')
const saving = ref(false)
const error = ref('')
let hydrated = false
let lastUnits: 'metric' | 'imperial' = 'metric'

function hydrate() {
  const s = saved.value
  if (!s) return
  displayName.value = user.value?.displayName || ''
  sex.value = s.sex
  age.value = String(s.age)
  activity.value = s.activity
  goal.value = s.goal
  rate.value = String(s.rateKgWeek || 0.5)
  units.value = s.units
  lastUnits = s.units
  height.value = String(Math.round(kgToHeightDisplay(s.heightCm, s.units) * 10) / 10)
  weight.value = String(Math.round(kgToWeightDisplay(s.weightKg, s.units) * 10) / 10)
  proteinPct.value = String(s.proteinPct)
  carbsPct.value = String(s.carbsPct)
  fatPct.value = String(s.fatPct)
  fiberTarget.value = String(s.fiberTarget)
  useOverride.value = s.calorieOverride !== null && s.calorieOverride !== undefined
  override.value = s.calorieOverride ? String(s.calorieOverride) : ''
  hydrated = true
}

function kgToHeightDisplay(cm: number, u: 'metric' | 'imperial') {
  return u === 'imperial' ? cm / 2.54 : cm
}
function heightDisplayToCm(v: number, u: 'metric' | 'imperial') {
  return u === 'imperial' ? v * 2.54 : v
}
function kgToWeightDisplay(kg: number, u: 'metric' | 'imperial') {
  return u === 'imperial' ? kg * LB_PER_KG : kg
}
function weightDisplayToKg(v: number, u: 'metric' | 'imperial') {
  return u === 'imperial' ? v / LB_PER_KG : v
}

watch(saved, (s) => { if (s && !hydrated) hydrate() }, { immediate: true })

function switchUnits(next: 'metric' | 'imperial') {
  if (next === lastUnits) return
  const h = Number(height.value)
  const w = Number(weight.value)
  if (Number.isFinite(h) && h > 0) {
    const cm = heightDisplayToCm(h, lastUnits)
    height.value = String(Math.round(kgToHeightDisplay(cm, next) * 10) / 10)
  }
  if (Number.isFinite(w) && w > 0) {
    const kg = weightDisplayToKg(w, lastUnits)
    weight.value = String(Math.round(kgToWeightDisplay(kg, next) * 10) / 10)
  }
  lastUnits = next
  units.value = next
}

const activityOptions = computed(() => {
  const labels = activityLabels()
  return (Object.keys(labels) as ActivityLevel[]).map((k) => ({
    value: k,
    label: locale.value === 'uk' ? labels[k].uk : labels[k].en,
  }))
})

const goalOptions = computed(() => {
  const labels = goalLabels()
  return (Object.keys(labels) as Goal[]).map((k) => ({
    value: k,
    label: locale.value === 'uk' ? labels[k].uk : labels[k].en,
  }))
})

const rateOptions = computed(() => {
  if (goal.value === 'maintain') return []
  return [0.25, 0.5, 0.75].map((r) => ({ value: String(r), label: r.toFixed(2) }))
})

watch(goal, (g) => {
  if (g === 'maintain') rate.value = '0'
  else if (!Number(rate.value)) rate.value = '0.5'
})

const macroSum = computed(() => (Number(proteinPct.value) || 0) + (Number(carbsPct.value) || 0) + (Number(fatPct.value) || 0))
const macroSumOk = computed(() => Math.abs(macroSum.value - 100) < 0.51)

const previewTargets = computed(() => computeTargets({
  heightCm: clamp(heightDisplayToCm(Number(height.value) || 170, units.value), 80, 250),
  weightKg: clamp(weightDisplayToKg(Number(weight.value) || 70, units.value), 25, 400),
  age: clamp(Number(age.value) || 30, 10, 120),
  sex: sex.value,
  activity: activity.value,
  goal: goal.value,
  rateKgWeek: goal.value === 'maintain' ? 0 : Number(rate.value) || 0,
  calorieOverride: useOverride.value && Number(override.value) > 0 ? Number(override.value) : null,
  proteinPct: Number(proteinPct.value) || 0,
  carbsPct: Number(carbsPct.value) || 0,
  fatPct: Number(fatPct.value) || 0,
  fiberTarget: Number(fiberTarget.value) || 28,
}))

function pctOf(part: number, kcalPerGram: number) {
  return Math.round((part * kcalPerGram / Math.max(previewTargets.value.calories, 1)) * 100)
}

async function save() {
  if (saving.value) return
  error.value = ''
  if (!macroSumOk.value) { error.value = t('macroSumError'); return }
  saving.value = true
  try {
    const hCm = heightDisplayToCm(Number(height.value) || 170, units.value)
    const wKg = weightDisplayToKg(Number(weight.value) || 70, units.value)
    await auth.updateSettings({
      displayName: displayName.value.trim(),
      heightCm: hCm,
      weightKg: wKg,
      age: Number(age.value) || 30,
      sex: sex.value,
      activity: activity.value,
      goal: goal.value,
      rateKgWeek: goal.value === 'maintain' ? 0 : Number(rate.value) || 0,
      calorieOverride: useOverride.value && override.value !== '' && Number(override.value) > 0 ? Math.round(Number(override.value)) : null,
      proteinPct: Number(proteinPct.value) || 0,
      carbsPct: Number(carbsPct.value) || 0,
      fatPct: Number(fatPct.value) || 0,
      fiberTarget: Number(fiberTarget.value) || 28,
      units: units.value,
    })
    toast.success(t('profileSaved'))
    hydrate()
  } catch (err) {
    error.value = apiErrorMessage(err, t('error'))
  } finally {
    saving.value = false
  }
}

const heightUnit = computed(() => (units.value === 'imperial' ? t('inch') : t('cm')))
const weightUnit = computed(() => (units.value === 'imperial' ? t('lb') : t('kg')))
</script>

<template>
  <form class="glass p-5 sm:p-6 fade-up" @submit.prevent="save">
    <div class="flex items-start gap-3">
      <span class="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[rgba(201,247,126,0.14)] text-[var(--accent)]">
        <UserRound class="size-5" />
      </span>
      <div class="min-w-0 flex-1">
        <h2 class="font-serif text-[22px] leading-tight">{{ t('profile') }}</h2>
        <p class="mt-0.5 text-xs leading-relaxed text-white/45">{{ t('profileSubtitle') }}</p>
      </div>
      <div class="hidden shrink-0 sm:block">
        <SegmentedControl
          :model-value="units"
          :options="[{ value: 'metric', label: 'kg · cm' }, { value: 'imperial', label: 'lb · in' }]"
          size="sm"
          @update:model-value="switchUnits($event as 'metric' | 'imperial')"
        />
      </div>
    </div>
    <div class="mt-3 sm:hidden">
      <SegmentedControl
        :model-value="units"
        :options="[{ value: 'metric', label: 'kg · cm' }, { value: 'imperial', label: 'lb · in' }]"
        size="sm"
        @update:model-value="switchUnits($event as 'metric' | 'imperial')"
      />
    </div>

    <div class="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
      <div class="col-span-2 sm:col-span-4">
        <label class="label" for="pf-name">{{ t('displayName') }} <span class="normal-case tracking-normal opacity-60">({{ t('optional') }})</span></label>
        <input id="pf-name" v-model="displayName" class="field" type="text" maxlength="60" autocomplete="name">
      </div>

      <div>
        <label class="label" for="pf-age">{{ t('age') }}</label>
        <input id="pf-age" v-model="age" class="field num" type="number" inputmode="numeric" min="10" max="120" required>
      </div>
      <div class="min-w-0">
        <label class="label" for="pf-sex">{{ t('sex') }}</label>
        <select id="pf-sex" v-model="sex" class="field w-full min-w-0 max-w-full box-border appearance-none">
          <option value="female">{{ t('female') }}</option>
          <option value="male">{{ t('male') }}</option>
        </select>
      </div>
      <div>
        <label class="label" for="pf-height">{{ t('height') }}</label>
        <div class="relative">
          <input id="pf-height" v-model="height" class="field num !pr-12" type="number" inputmode="decimal" step="any" min="1" required>
          <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-white/40">{{ heightUnit }}</span>
        </div>
      </div>
      <div>
        <label class="label" for="pf-weight">{{ t('weight') }}</label>
        <div class="relative">
          <input id="pf-weight" v-model="weight" class="field num !pr-12" type="number" inputmode="decimal" step="any" min="1" required>
          <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-white/40">{{ weightUnit }}</span>
        </div>
      </div>

      <div class="col-span-2 min-w-0">
        <label class="label" for="pf-activity">{{ t('activity') }}</label>
        <select id="pf-activity" v-model="activity" class="field w-full min-w-0 max-w-full box-border appearance-none">
          <option v-for="o in activityOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
      </div>
      <div class="min-w-0" :class="goal === 'maintain' ? 'col-span-2 sm:col-span-1' : ''">
        <label class="label" for="pf-goal">{{ t('goal') }}</label>
        <select id="pf-goal" v-model="goal" class="field w-full min-w-0 max-w-full box-border appearance-none">
          <option v-for="o in goalOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
      </div>
      <div v-if="goal !== 'maintain'" class="min-w-0">
        <label class="label" for="pf-rate">{{ t('rate') }} (kg/week)</label>
        <select id="pf-rate" v-model="rate" class="field w-full min-w-0 max-w-full box-border appearance-none num">
          <option v-for="o in rateOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
      </div>
    </div>

    <!-- Targets -->
    <div class="mt-6 border-t border-white/10 pt-5">
      <div class="flex items-start gap-3">
        <span class="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[rgba(159,216,255,0.14)] text-[#9fd8ff]">
          <Target class="size-5" />
        </span>
        <div class="min-w-0 flex-1">
          <h2 class="font-serif text-[22px] leading-tight">{{ t('targets') }}</h2>
          <p class="mt-0.5 text-xs leading-relaxed text-white/45">{{ t('targetsSubtitle') }}</p>
        </div>
      </div>

      <!-- Preview stats -->
      <div class="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div class="glass-soft px-3.5 py-3">
          <p class="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/40">{{ t('bmr') }}</p>
          <p class="num mt-1 text-lg font-semibold">{{ formatNumber(previewTargets.bmr) }} <span class="text-[11px] font-normal text-white/40">{{ t('kcal') }}</span></p>
        </div>
        <div class="glass-soft px-3.5 py-3">
          <p class="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/40">{{ t('tdee') }}</p>
          <p class="num mt-1 text-lg font-semibold">{{ formatNumber(previewTargets.tdee) }} <span class="text-[11px] font-normal text-white/40">{{ t('kcal') }}</span></p>
        </div>
        <div class="glass-soft px-3.5 py-3">
          <p class="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/40">{{ t('bmi') }}</p>
          <p class="num mt-1 text-lg font-semibold">{{ previewTargets.bmi.toFixed(1) }}</p>
        </div>
        <div class="glass-soft border-[rgba(201,247,126,0.3)] bg-[rgba(201,247,126,0.09)] px-3.5 py-3">
          <p class="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--accent)]/80">{{ t('calorieTarget') }}</p>
          <p class="num mt-1 text-lg font-semibold text-[var(--accent)]">{{ formatNumber(previewTargets.calories) }} <span class="text-[11px] font-normal text-white/45">{{ t('kcal') }}</span></p>
        </div>
      </div>

      <!-- Override -->
      <div class="mt-4 flex flex-col gap-3 rounded-2xl border border-white/10 bg-black/15 p-4 sm:flex-row sm:items-center sm:justify-between">
        <label class="flex cursor-pointer items-start gap-3">
          <input v-model="useOverride" type="checkbox" class="mt-0.5 size-4 shrink-0 accent-[var(--accent)]">
          <span>
            <span class="block text-sm font-medium">{{ t('overrideLabel') }}</span>
            <span class="block text-xs text-white/45">
              {{ t('overrideHint') }} · {{ t('calculatedNumber', { n: formatNumber(previewTargets.calculated) }) }}
            </span>
          </span>
        </label>
        <div v-if="useOverride" class="relative w-full shrink-0 sm:w-40">
          <input
            v-model="override"
            class="field num !pr-12"
            type="number"
            inputmode="numeric"
            min="600"
            max="10000"
            step="10"
            :placeholder="t('overridePlaceholder')"
          >
          <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-white/40">{{ t('kcal') }}</span>
        </div>
      </div>

      <!-- Macros -->
      <div class="mt-4">
        <div class="mb-2 flex items-center justify-between gap-2">
          <span class="label !mb-0">{{ t('macros') }}</span>
          <span class="num text-xs" :class="macroSumOk ? 'text-white/45' : 'text-[#ff9f8a]'">{{ t('macroSum', { n: formatNumber(macroSum, 1) }) }}</span>
        </div>
        <div class="grid grid-cols-3 gap-3">
          <div>
            <label class="label !text-[10px]" for="pf-pp">{{ t('proteinPct') }}</label>
            <input id="pf-pp" v-model="proteinPct" class="field num" type="number" inputmode="numeric" min="0" max="100" step="1">
            <p class="num mt-1.5 text-[11px] text-white/45">{{ t('macroGrams', { n: previewTargets.protein }) }} · {{ t('proteinShort') }} {{ pctOf(previewTargets.protein, 4) }}%</p>
          </div>
          <div>
            <label class="label !text-[10px]" for="pf-cp">{{ t('carbsPct') }}</label>
            <input id="pf-cp" v-model="carbsPct" class="field num" type="number" inputmode="numeric" min="0" max="100" step="1">
            <p class="num mt-1.5 text-[11px] text-white/45">{{ t('macroGrams', { n: previewTargets.carbs }) }} · {{ t('carbsShort') }} {{ pctOf(previewTargets.carbs, 4) }}%</p>
          </div>
          <div>
            <label class="label !text-[10px]" for="pf-fp">{{ t('fatPct') }}</label>
            <input id="pf-fp" v-model="fatPct" class="field num" type="number" inputmode="numeric" min="0" max="100" step="1">
            <p class="num mt-1.5 text-[11px] text-white/45">{{ t('macroGrams', { n: previewTargets.fat }) }} · {{ t('fatShort') }} {{ pctOf(previewTargets.fat, 9) }}%</p>
          </div>
        </div>

        <!-- Macro bar -->
        <div class="mt-3 flex h-2 overflow-hidden rounded-full bg-white/[0.06]">
          <div class="h-full bg-[#c9f77e] transition-all duration-300" :style="{ width: `${clamp(Number(proteinPct) || 0, 0, 100)}%` }" />
          <div class="h-full bg-[#8fe3c4] transition-all duration-300" :style="{ width: `${clamp(Number(carbsPct) || 0, 0, 100)}%` }" />
          <div class="h-full bg-[#a9c9a0] transition-all duration-300" :style="{ width: `${clamp(Number(fatPct) || 0, 0, 100)}%` }" />
        </div>
      </div>

      <div class="mt-4 max-w-xs">
        <label class="label" for="pf-fiber">{{ t('fiberTarget') }}</label>
        <input id="pf-fiber" v-model="fiberTarget" class="field num" type="number" inputmode="numeric" min="0" max="100" step="1">
      </div>
    </div>

    <p class="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-white/35">
      <Info class="mt-0.5 size-3.5 shrink-0" />{{ t('healthNote') }}
    </p>

    <div v-if="error" class="mt-4 rounded-xl border border-[rgba(255,138,122,0.3)] bg-[rgba(255,138,122,0.1)] px-3 py-2.5 text-sm text-[#ffc4b8]">
      {{ error }}
    </div>

    <div class="mt-5 flex justify-end">
      <button type="submit" class="btn btn-primary w-full sm:w-auto sm:px-8" :disabled="saving || !macroSumOk">
        <Save class="size-4" />{{ saving ? t('saving') : t('saveProfile') }}
      </button>
    </div>
  </form>
</template>
