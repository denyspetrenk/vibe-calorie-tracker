<script setup lang="ts">
import { Sparkles, AlertCircle, RotateCw, Plus } from '@lucide/vue'
import type {
  AiAdviceMode, CoachMeal, DayNote, Entry, Exercise, MealKey, Settings, Targets, WeightLog,
} from '~~/shared/types'
import { MEALS } from '~~/shared/types'
import { scaleNutrients, sumNutrients, KEY_NUTRIENT_LIMITS, nutrientLimitProgress } from '~~/shared/nutrients'
import { quoteForDate } from '~/data/quotes'

const props = defineProps<{ date: string; todayKey: string }>()
const emit = defineEmits<{ changeDate: [date: string] }>()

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
const timezone = useAppTimezone()

const date = computed(() => props.date)

const data = ref<DiaryResponse | null>(null)
const notes = ref<DayNote[]>([])
const loading = ref(true)
const error = ref('')
let requestSeq = 0
let notesSeq = 0

const addOpen = ref(false)
const addMeal = ref<MealKey>('breakfast')
const aiOpen = ref(false)
const aiMeal = ref<MealKey>('breakfast')
const coachOpen = ref(false)
const coachMode = ref<AiAdviceMode>('meal_suggestion')
const coachMeal = ref<CoachMeal | null>(null)
const selectedEntry = ref<Entry | null>(null)
const detailOpen = ref(false)
const exerciseOpen = ref(false)
const highlightNutrient = ref<'sugar' | 'sodium' | null>(null)

function mealForNow(): MealKey {
  const h = getCurrentHour(timezone)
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

watch(date, () => { load(); loadNotes() }, { immediate: true })

async function loadNotes() {
  const seq = ++notesSeq
  try {
    const res = await $fetch<{ notes: DayNote[] }>('/api/notes', { query: { date: date.value } })
    if (seq !== notesSeq) return
    notes.value = res.notes
  } catch {
    if (seq === notesSeq) notes.value = []
  }
}

function openCoach(payload: { mode: AiAdviceMode; meal: CoachMeal | null }) {
  coachMode.value = payload.mode
  coachMeal.value = payload.meal
  coachOpen.value = true
}

function onCoachSaved() {
  loadNotes()
}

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
const isToday = computed(() => date.value === props.todayKey)

const limitAlerts = computed(() => {
  const alerts: Array<{ key: 'sugar' | 'sodium'; status: 'warning' | 'exceeded'; message: string }> = []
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
  if (!isValidISO(d) || isFutureISO(d, new Date(), timezone)) return
  emit('changeDate', d)
}

function openAdd(meal: MealKey) {
  addMeal.value = meal
  addOpen.value = true
}

function openAi(meal: MealKey) {
  aiMeal.value = meal
  aiOpen.value = true
}

function openAiFromAdd() {
  aiMeal.value = addMeal.value
  addOpen.value = false
  aiOpen.value = true
}

function focusNutrient(key: 'sugar' | 'sodium') {
  highlightNutrient.value = highlightNutrient.value === key ? null : key
  if (highlightNutrient.value && import.meta.client) {
    nextTick(() => {
      document.querySelector('[data-diary]')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }
}

function openEntry(entry: Entry) {
  selectedEntry.value = entry
  detailOpen.value = true
}

async function copyYesterdayMeal(meal?: MealKey) {
  if (isFutureISO(date.value, new Date(), timezone)) return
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
  <div class="min-w-0">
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
    <div v-if="loading" class="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-6">
      <div class="min-w-0 space-y-4">
        <div v-for="i in 4" :key="i" class="glass h-32 animate-pulse !rounded-3xl opacity-60" />
      </div>
      <div class="min-w-0 space-y-4">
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
    <div v-else-if="data && settings && targets" class="min-w-0">
      <!-- Mobile-only single limit banner; tapping highlights the culprits. -->
      <div v-if="limitAlerts.length" class="mb-4 space-y-2 lg:hidden">
        <button
          v-for="alert in limitAlerts"
          :key="alert.key"
          type="button"
          role="alert"
          class="flex w-full items-start gap-2 rounded-2xl border px-4 py-2.5 text-left text-sm font-medium"
          :class="alert.status === 'exceeded'
            ? 'border-[rgba(255,159,138,0.5)] bg-[rgba(255,159,138,0.14)] text-[#ffc4b8]'
            : 'border-[rgba(255,211,138,0.45)] bg-[rgba(255,211,138,0.12)] text-[#ffd38a]'"
          @click="focusNutrient(alert.key)"
        >
          <AlertCircle class="mt-0.5 size-4 shrink-0" />
          <span class="min-w-0">
            {{ alert.message }}
            <span v-if="alert.key === 'sugar'" class="mt-1 block text-[11px] font-normal opacity-70">{{ t('sugarNaturalNote') }}</span>
          </span>
        </button>
      </div>

      <div class="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-6">
        <!-- Left: diary -->
        <div data-diary class="order-2 min-w-0 space-y-4 fade-up lg:order-none">
          <DiarySection
            v-for="m in MEALS"
            :key="m"
            :meal="m"
            :entries="entriesByMeal[m]"
            :highlight="highlightNutrient"
            @add="openAdd(m)"
            @ai="openAi(m)"
            @copy-yesterday="copyYesterdayMeal(m)"
            @select="openEntry"
          />

          <ExerciseSection
            :exercises="exercises"
            @add="exerciseOpen = true"
            @delete="deleteExercise"
          />

          <DayNotesCard
            v-if="notes.length"
            :notes="notes"
            :date="date"
            @changed="loadNotes"
          />
        </div>

        <!-- Right column. On phones it dissolves into the main grid so the
             balance card can sit directly under the date switcher. -->
        <aside class="contents min-w-0 lg:sticky lg:top-20 lg:order-none lg:block lg:space-y-4 fade-up">
          <SummaryCard
            class="order-1 lg:order-none"
            :totals="totals"
            :targets="targets"
            :burned="burned"
            :using-imported="usingImported"
            :is-today="isToday"
            :is-yesterday="date === addDays(todayKey, -1)"
            :has-entries="entries.length > 0"
            @add="openAdd(mealForNow())"
            @ai="openAi(mealForNow())"
            @copy-yesterday="copyYesterdayMeal()"
            @coach="openCoach"
          />

          <NutrientPanel
            id="key-nutrients"
            class="order-3 lg:order-none"
            :totals="totals"
            :fiber-target="targets.fiber"
            :highlight="highlightNutrient"
            @highlight="focusNutrient"
          />

          <WeightCard
            class="order-4 lg:order-none"
            :date="date"
            :weight="data.weight"
            :latest="data.latestWeight"
            :units="settings.units"
            @saved="onWeightSaved"
          />
        </aside>
      </div>

      <!-- Floating mobile quick-add pill, docked above the bottom nav. -->
      <div class="pointer-events-none fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 flex justify-end px-4 lg:hidden">
        <div class="pointer-events-auto flex items-center gap-1.5 rounded-full border border-white/12 bg-[var(--slate-surface)] p-1 shadow-lg">
          <button type="button" class="chip chip-on" @click="openAi(mealForNow())">
            <Sparkles class="size-3.5" />{{ t('aiBadge') }}
          </button>
          <button type="button" class="chip" @click="openAdd(mealForNow())">
            <Plus class="size-3.5" />{{ t('add') }}
          </button>
        </div>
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

    <AiCoachSheet
      :open="coachOpen"
      :date="date"
      :mode="coachMode"
      :meal="coachMeal"
      @close="coachOpen = false"
      @saved="onCoachSaved"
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
