<script setup lang="ts">
import { AlertCircle, RotateCw, Flame, Scale, ChartColumnBig, UtensilsCrossed } from '@lucide/vue'
import type { Targets, WeightLog } from '~~/shared/types'
import { kgToDisplay } from '~~/shared/units'

definePageMeta({ layout: 'default' })

interface StatsResponse {
  range: { start: string; end: string; days: number }
  series: Array<{ date: string; calories: number; protein: number; carbs: number; fat: number; fiber: number; burned: number; logged: boolean; imported: boolean }>
  weights: Array<{ date: string; weightKg: number }>
  averages: { calories: number; protein: number; carbs: number; fat: number; fiber: number; burned: number; daysLogged: number }
  targets: Targets
}

const { t, formatNumber, formatDate, locale } = useI18n()
const auth = useAuth()
const toast = useToast()

const days = ref<'7' | '30' | '90'>('7')
const data = ref<StatsResponse | null>(null)
const loading = ref(true)
const error = ref('')

const rangeOptions = computed(() => [
  { value: '7', label: t('range7') },
  { value: '30', label: t('range30') },
  { value: '90', label: t('range90') },
])

let seq = 0
async function load() {
  const mySeq = ++seq
  if (!data.value) loading.value = true
  error.value = ''
  try {
    const res = await $fetch<StatsResponse>('/api/stats', { query: { days: days.value } })
    if (mySeq !== seq) return
    data.value = res
  } catch (err) {
    if (mySeq !== seq) return
    const message = apiErrorMessage(err, t('error'))
    if (data.value) toast.error(message)
    else error.value = message
  } finally {
    if (mySeq === seq) loading.value = false
  }
}

watch(days, load, { immediate: true })

const units = computed(() => auth.settings.value?.units || 'metric')
const weightPoints = computed(() => (data.value?.weights || []).map((w) => ({
  date: w.date,
  value: Math.round(kgToDisplay(w.weightKg, units.value) * 10) / 10,
})))
const weightUnit = computed(() => (units.value === 'imperial' ? t('lb') : t('kg')))

const weightSummary = computed(() => {
  const w = data.value?.weights || []
  if (!w.length) return null
  const first = w[0]!
  const last = w[w.length - 1]!
  const change = last.weightKg - first.weightKg
  return {
    latest: Math.round(kgToDisplay(last.weightKg, units.value) * 10) / 10,
    change: Math.round(kgToDisplay(Math.abs(change), units.value) * 10) / 10,
    sign: change > 0 ? '+' : change < 0 ? '−' : '',
    firstDate: first.date,
    lastDate: last.date,
  }
})

const hasAnyData = computed(() => !!data.value?.series.some((d) => d.logged || d.burned > 0))

const avgTiles = computed(() => {
  if (!data.value) return []
  const a = data.value.averages
  return [
    { key: 'calories', label: t('avgCalories'), value: formatNumber(a.calories), unit: t('kcal'), color: '#c9f77e' },
    { key: 'protein', label: t('avgProtein'), value: formatNumber(a.protein), unit: t('gramsShort'), color: '#c9f77e' },
    { key: 'carbs', label: t('avgCarbs'), value: formatNumber(a.carbs), unit: t('gramsShort'), color: '#9fd8ff' },
    { key: 'fat', label: t('avgFat'), value: formatNumber(a.fat), unit: t('gramsShort'), color: '#ff9f8a' },
    { key: 'fiber', label: t('avgFiber'), value: formatNumber(a.fiber), unit: t('gramsShort'), color: '#8fe3c4' },
    { key: 'burned', label: t('avgBurned'), value: formatNumber(a.burned), unit: t('kcal'), color: '#ff9f8a' },
  ]
})

function showToast(msg: string) {
  toast.info(msg)
}

useHead({ title: computed(() => `${t('statsTitle')} · CaloriBOO`) })
</script>

<template>
  <div class="space-y-5">
    <!-- Title -->
    <section class="flex flex-col gap-4 pt-2 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="font-serif text-[clamp(2rem,6vw,2.9rem)] font-medium leading-tight tracking-tight">{{ t('statsTitle') }}</h1>
        <p class="mt-1 text-sm text-white/50">{{ t('statsSubtitle') }}</p>
      </div>
      <div class="flex items-center gap-2">
        <span v-if="data && !loading" class="num hidden text-xs text-white/40 sm:block">
          {{ formatDate(data.range.start, { month: 'short', day: 'numeric' }) }} – {{ formatDate(data.range.end, { month: 'short', day: 'numeric' }) }}
        </span>
        <SegmentedControl v-model="days" :options="rangeOptions" />
      </div>
    </section>

    <!-- Loading -->
    <div v-if="loading && !data" class="space-y-4">
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div v-for="i in 6" :key="i" class="glass h-24 animate-pulse opacity-60" />
      </div>
      <div class="glass h-72 animate-pulse opacity-60" />
      <div class="glass h-72 animate-pulse opacity-60" />
    </div>

    <!-- Error -->
    <div v-else-if="error && !data" class="glass mx-auto flex max-w-md flex-col items-center gap-3 p-6 text-center">
      <span class="flex size-11 items-center justify-center rounded-full bg-[rgba(255,138,122,0.15)] text-[#ff9f8a]">
        <AlertCircle class="size-5" />
      </span>
      <p class="text-sm text-white/70">{{ error }}</p>
      <button type="button" class="btn btn-primary" @click="load()"><RotateCw class="size-4" />{{ t('retry') }}</button>
    </div>

    <template v-else-if="data">
      <!-- Averages -->
      <section class="fade-up">
        <div class="mb-2.5 flex items-center justify-between px-1">
          <h2 class="label !mb-0">{{ t('averages') }}</h2>
          <span class="chip !py-1 !text-[11px]">{{ t('daysLogged') }}: {{ data.averages.daysLogged }} / {{ data.range.days }}</span>
        </div>
        <div class="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          <div v-for="tile in avgTiles" :key="tile.key" class="glass !rounded-2xl px-3.5 py-3">
            <p class="flex items-center gap-1.5 text-[11px] font-medium text-white/50">
              <i class="size-1.5 rounded-full" :style="{ background: tile.color }" />{{ tile.label }}
            </p>
            <p class="num mt-1.5 font-serif text-[26px] leading-none text-white">
              {{ tile.value }}<span class="ml-1 font-sans text-[11px] font-normal text-white/40">{{ tile.unit }}</span>
            </p>
          </div>
        </div>
      </section>

      <!-- Empty -->
      <section v-if="!hasAnyData" class="glass flex flex-col items-center gap-2 px-6 py-12 text-center">
        <span class="flex size-12 items-center justify-center rounded-2xl bg-white/[0.06] text-white/40">
          <ChartColumnBig class="size-6" />
        </span>
        <h3 class="mt-1 font-serif text-xl">{{ t('noData') }}</h3>
        <p class="max-w-sm text-sm text-white/45">{{ t('noDataHint') }}</p>
      </section>

      <!-- Charts -->
      <template v-else>
        <section class="glass p-5 sm:p-6">
          <div class="mb-4 flex items-start gap-2.5">
            <span class="flex size-9 shrink-0 items-center justify-center rounded-2xl bg-[rgba(201,247,126,0.14)] text-[var(--accent)]">
              <Flame class="size-[18px]" />
            </span>
            <div>
              <h2 class="text-[15px] font-semibold">{{ t('caloriesChart') }}</h2>
              <p class="text-xs text-white/45">{{ t('caloriesChartHint') }}</p>
            </div>
          </div>
          <CalorieChart :series="data.series" :target="data.targets.calories" />
        </section>

        <div class="grid gap-4 lg:grid-cols-2">
          <section class="glass p-5 sm:p-6">
            <div class="mb-4 flex items-start gap-2.5">
              <span class="flex size-9 shrink-0 items-center justify-center rounded-2xl bg-[rgba(159,216,255,0.14)] text-[#9fd8ff]">
                <UtensilsCrossed class="size-[18px]" />
              </span>
              <div>
                <h2 class="text-[15px] font-semibold">{{ t('macrosChart') }}</h2>
                <p class="text-xs text-white/45">{{ t('macrosChartHint') }}</p>
              </div>
            </div>
            <MacroChart :series="data.series" />
          </section>

          <section class="glass p-5 sm:p-6">
            <div class="mb-4 flex items-start justify-between gap-3">
              <div class="flex items-start gap-2.5">
                <span class="flex size-9 shrink-0 items-center justify-center rounded-2xl bg-[rgba(143,227,196,0.14)] text-[#8fe3c4]">
                  <Scale class="size-[18px]" />
                </span>
                <div>
                  <h2 class="text-[15px] font-semibold">{{ t('weightChart') }}</h2>
                  <p class="text-xs text-white/45">{{ t('weightChartHint') }}</p>
                </div>
              </div>
              <div v-if="weightSummary" class="text-right">
                <p class="num font-serif text-2xl leading-none">{{ weightSummary.latest }}<span class="ml-1 font-sans text-[11px] text-white/40">{{ weightUnit }}</span></p>
                <p class="num mt-1 text-[11px] text-white/45">
                  {{ t('weightChange') }}: {{ weightSummary.sign }}{{ weightSummary.change }} {{ weightUnit }}
                </p>
              </div>
            </div>

            <LineChart v-if="weightPoints.length >= 2" :points="weightPoints" color="#8fe3c4" :unit="weightUnit" :digits="1" />
            <div v-else class="flex h-48 flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-white/12 bg-black/10 text-center">
              <p class="text-sm text-white/55">{{ weightPoints.length === 1 ? t('chartEmpty') : t('noWeightData') }}</p>
              <p class="max-w-xs text-xs text-white/35">{{ t('noWeightDataHint') }}</p>
              <p v-if="weightPoints.length === 1" class="num mt-1 text-lg font-semibold text-white/80">{{ weightPoints[0]!.value }} {{ weightUnit }}</p>
            </div>
          </section>
        </div>
      </template>
    </template>
  </div>
</template>
