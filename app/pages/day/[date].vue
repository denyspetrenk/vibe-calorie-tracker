<script setup lang="ts">
import { Sparkles, AlertCircle, RotateCw } from '@lucide/vue'
import type { Entry, Exercise, MealKey, Settings, Targets, WeightLog } from '~~/shared/types'
import { MEALS } from '~~/shared/types'
import { scaleNutrients, sumNutrients, KEY_NUTRIENT_LIMITS, nutrientLimitProgress } from '~~/shared/nutrients'
import { quoteForDate } from '~/data/quotes'

definePageMeta({ layout: 'default' })

interface DiaryResponse {
  date: string
  entries: Entry[]
  exercises: Exercise[]
  weight: WeightLog | null
  latestWeight: WeightLog | null
  importedDaily: { calories: number; protein: number; carbs: number; fat: number; fiber: number } | null
  settings: Settings
  targets: Targets
}

const route = useRoute()
const router = useRouter()
const { t, locale } = useI18n()
const toast = useToast()
const auth = useAuth()

const date = computed(() => {
  const p = route.params.date
  if (typeof p === 'string' && isValidISO(p)) return clampDateToToday(p)
  return todayISO()
})

watch(() => route.params.date, (p) => {
  if (typeof p === 'string' && isValidISO(p) && isFutureISO(p)) {
    router.replace({ path: `/day/${todayISO()}`, query: route.query })
  }
}, { immediate: true })

const data = ref<DiaryResponse | null>(null)
const loading = ref(true)
const error = ref('')
let requestSeq = 0

const addOpen = ref(false)
const addMeal = ref<MealKey>('breakfast')
const aiOpen = ref(false)
const aiMeal = ref<MealKey>('breakfast')
const selectedEntry = ref<Entry | null>(null)
const detailOpen = ref(false)
const exerciseOpen = ref(false)

function mealForNow(): MealKey {
  const h = new Date().getHours()
  if (h < 11) return 'breakfast'
  if (h < 16) return 'lunch'
  if (h < 21) return 'dinner'
  return 'snacks'
}

async function load(showSpinner = true) {
  const seq = ++requestSeq
  if (showSpinner) loading.value = true
  error.value = ''
  try {
    const res = await $fetch<DiaryResponse>('/api/diary', { query: { date: date.value } })
    if (seq !== requestSeq) return
    data.value = res
    if (res.settings) auth.applySettings(res.settings, res.targets)
  } catch (err) {
    if (seq !== requestSeq) return
    error.value = apiErrorMessage(err, t('loadingError'))
  } finally {
    if (seq === requestSeq) loading.value = false
  }
}

watch(date, () => { load() }, { immediate: true })

watch(() => route.query.add, (add) => {
  if (add === '1') {
    addMeal.value = mealForNow()
    addOpen.value = true
    const q = { ...route.query }
    delete q.add
    router.replace({ query: q })
  }
}, { immediate: true })

const entries = computed(() => data.value?.entries || [])
const exercises = computed(() => data.value?.exercises || [])
const settings = computed(() => data.value?.settings || auth.settings.value)
const targets = computed(() => data.value?.targets || auth.targets.value)
const usingImported = computed(() => entries.value.length === 0 && !!data.value?.importedDaily)

const totals = computed<Record<string, number>>(() => {
  if (entries.value.length) {
    return sumNutrients(entries.value.map((e) => ({ nutrients: scaleNutrients(e.per100, e.amountG) })))
  }
  if (data.value?.importedDaily) {
    const d = data.value.importedDaily
    return { calories: d.calories, protein: d.protein, carbs: d.carbs, fat: d.fat, fiber: d.fiber }
  }
  return {}
})

const burned = computed(() => exercises.value.reduce((a, e) => a + Number(e.calories || 0), 0))

const entriesByMeal = computed(() => {
  const map: Record<MealKey, Entry[]> = { breakfast: [], lunch: [], dinner: [], snacks: [], supplements: [] }
  for (const e of entries.value) map[e.meal]?.push(e)
  return map
})

const quote = computed(() => quoteForDate(date.value, locale.value))
const quoteAuthor = computed(() => {
  const raw = (locale.value === 'uk' ? quote.value.authorUk : quote.value.authorEn) || ''
  const author = raw.trim()
  if (!author) return ''
  const normalized = author.toLowerCase()
  if (normalized === 'caloriboo' || normalized === 'unknown' || normalized === 'невідомий') return ''
  return author
})
const heroDate = computed(() => formatLongDate(date.value, locale.value))
const isToday = computed(() => date.value === todayISO())

const limitAlerts = computed(() => {
  const alerts: Array<{ key: string; status: 'warning' | 'exceeded'; message: string }> = []
  for (const key of ['sugar', 'sodium'] as const) {
    const { pct, status } = nutrientLimitProgress(totals.value[key] || 0, KEY_NUTRIENT_LIMITS[key])
    if (status === 'normal') continue
    const message = key === 'sugar'
      ? t(status === 'exceeded' ? 'sugarLimitExceeded' : 'sugarLimitApproaching', { pct })
      : t(status === 'exceeded' ? 'sodiumLimitExceeded' : 'sodiumLimitApproaching', { pct })
    alerts.push({ key, status, message })
  }
  return alerts
})

useHead({ title: computed(() => `${heroDate.value} · CaloriBOO`) })

function go(d: string) {
  if (!isValidISO(d) || isFutureISO(d)) return
  navigateTo(`/day/${d}`)
}

function openAdd(meal: MealKey) {
  addMeal.value = meal
  addOpen.value = true
}

function openAiFromAdd() {
  aiMeal.value = addMeal.value
  addOpen.value = false
  aiOpen.value = true
}

function openEntry(entry: Entry) {
  selectedEntry.value = entry
  detailOpen.value = true
}

async function copyYesterdayMeal(meal?: MealKey) {
  if (isFutureISO(date.value)) return
  const from = addDays(date.value, -1)
  try {
    const res = await $fetch<{ copied: number }>('/api/entries/copy', {
      method: 'POST',
      body: { fromDate: from, toDate: date.value, ...(meal ? { fromMeal: meal, toMeal: meal } : {}) },
    })
    if (!res.copied) {
      toast.info(t('copyYesterdayEmpty'))
      return
    }
    toast.success(t('copiedEntries', { n: res.copied }))
    await load(false)
  } catch (err) {
    toast.error(apiErrorMessage(err, t('error')))
  }
}

function onSaved() {
  load(false)
}

async function deleteExercise(ex: Exercise) {
  try {
    await $fetch(`/api/exercise/${ex.id}`, { method: 'DELETE' })
    toast.success(t('exerciseDeleted'))
    await load(false)
  } catch (err) {
    toast.error(apiErrorMessage(err, t('error')))
  }
}

function onWeightSaved(payload: { weight: WeightLog; settings: Settings; targets: Targets }) {
  auth.applySettings(payload.settings, payload.targets)
  if (data.value) {
    data.value.weight = payload.weight
    data.value.latestWeight = payload.weight
    data.value.settings = payload.settings
    data.value.targets = payload.targets
  }
}
</script>

<template>
  <div>
    <!-- Hero -->
    <section class="mb-6 mt-2 text-center sm:mb-8 sm:mt-4">
      <h1 class="hero-date font-serif text-[clamp(2rem,7vw,3.4rem)] font-medium leading-[1.05] tracking-[0.015em] text-white">
        {{ heroDate }}
      </h1>
      <div class="mx-auto mt-3 flex max-w-xl items-start justify-center gap-2.5 px-1 sm:mt-4">
        <Sparkles class="mt-1 size-3.5 shrink-0 text-[var(--accent)]/70" />
        <p class="text-[13px] italic leading-relaxed text-white/60 sm:text-sm">
          “{{ locale === 'uk' ? quote.uk : quote.en }}”
          <span v-if="quoteAuthor" class="not-italic text-white/35">— {{ quoteAuthor }}</span>
        </p>
      </div>
      <div class="mt-5 flex justify-center sm:mt-6">
        <DateNav :date="date" @change="go" />
      </div>
    </section>

    <!-- Loading -->
    <div v-if="loading" class="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-6">
      <div class="space-y-4">
        <div v-for="i in 4" :key="i" class="glass h-32 animate-pulse !rounded-3xl opacity-60" />
      </div>
      <div class="space-y-4">
        <div class="glass h-80 animate-pulse !rounded-3xl opacity-60" />
        <div class="glass h-64 animate-pulse !rounded-3xl opacity-60" />
      </div>
    </div>

    <!-- Error -->
    <div v-else-if="error" class="glass mx-auto flex max-w-md flex-col items-center gap-3 p-6 text-center">
      <span class="flex size-11 items-center justify-center rounded-full bg-[rgba(255,138,122,0.15)] text-[#ff9f8a]">
        <AlertCircle class="size-5" />
      </span>
      <p class="text-sm leading-relaxed text-white/70">{{ error }}</p>
      <button type="button" class="btn btn-primary" @click="load()">
        <RotateCw class="size-4" />{{ t('retry') }}
      </button>
    </div>

    <!-- Content -->
    <div v-else-if="data && settings && targets">
      <div v-if="limitAlerts.length" class="mb-4 space-y-2">
        <div
          v-for="alert in limitAlerts"
          :key="alert.key"
          role="alert"
          class="flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-medium"
          :class="alert.status === 'exceeded'
            ? 'border-[rgba(255,159,138,0.5)] bg-[rgba(255,159,138,0.14)] text-[#ffc4b8]'
            : 'border-[rgba(255,211,138,0.45)] bg-[rgba(255,211,138,0.12)] text-[#ffd38a]'"
        >
          <AlertCircle class="size-4 shrink-0" />
          <span>{{ alert.message }}</span>
        </div>
      </div>

      <div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-6">
        <!-- Left: diary -->
        <div class="space-y-4 fade-up">
          <DiarySection
            v-for="m in MEALS"
            :key="m"
            :meal="m"
            :entries="entriesByMeal[m]"
            @add="openAdd(m)"
            @copy-yesterday="copyYesterdayMeal(m)"
            @select="openEntry"
          />

          <ExerciseSection
            :exercises="exercises"
            @add="exerciseOpen = true"
            @delete="deleteExercise"
          />
        </div>

        <!-- Right: summary + nutrients + weight -->
        <aside class="space-y-4 lg:sticky lg:top-5 fade-up">
          <SummaryCard
            :totals="totals"
            :targets="targets"
            :burned="burned"
            :using-imported="usingImported"
            :is-today="isToday"
            @add="openAdd(mealForNow())"
            @copy-yesterday="copyYesterdayMeal()"
          />

          <WeightCard
            :date="date"
            :weight="data.weight"
            :latest="data.latestWeight"
            :units="settings.units"
            @saved="onWeightSaved"
          />

          <NutrientPanel :totals="totals" :fiber-target="targets.fiber" />
        </aside>
      </div>
    </div>

    <!-- Sheets -->
    <AddFoodSheet
      :open="addOpen"
      :date="date"
      :meal="addMeal"
      @close="addOpen = false"
      @saved="addOpen = false; onSaved()"
      @ai="openAiFromAdd"
    />

    <AiFoodAnalyzerSheet
      :open="aiOpen"
      :date="date"
      :meal="aiMeal"
      @close="aiOpen = false"
      @saved="aiOpen = false; onSaved()"
    />

    <EntryDetailSheet
      :open="detailOpen"
      :entry="selectedEntry"
      @close="detailOpen = false"
      @saved="detailOpen = false; onSaved()"
    />

    <ExerciseSheet
      :open="exerciseOpen"
      :date="date"
      :weight-kg="data?.latestWeight?.weightKg || settings?.weightKg || 70"
      @close="exerciseOpen = false"
      @saved="onSaved()"
    />
  </div>
</template>
