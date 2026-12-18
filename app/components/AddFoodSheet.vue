<script setup lang="ts">
import {
  Search, X, Star, Pencil, Plus, Zap, Sparkles, ArrowLeft, Camera, ChefHat, MessageSquareText, LoaderCircle,
} from '@lucide/vue'
import type { Food, MealKey, UnitKey } from '~~/shared/types'
import { MEALS } from '~~/shared/types'
import { availableUnits, gramsPerUnit } from '~~/shared/units'
import { scaleNutrients } from '~~/shared/nutrients'

const props = defineProps<{ open: boolean; date: string; meal: MealKey }>()
const emit = defineEmits<{ close: []; saved: [meal: MealKey] }>()

const { t, locale, formatNumber, formatDate, mealLabel } = useI18n()
const toast = useToast()

type Step = 'browse' | 'amount' | 'custom' | 'quick' | 'ai'
type Tab = 'recent' | 'favorites' | 'all' | 'custom'

const step = ref<Step>('browse')
const tab = ref<Tab>('recent')
const query = ref('')

const recent = ref<Food[]>([])
const favorites = ref<Food[]>([])
const allFoods = ref<Food[]>([])
const searchResults = ref<Food[]>([])
const listsLoading = ref(false)
const allLoading = ref(false)
const searching = ref(false)
const allLoaded = ref(false)
let searchTimer: ReturnType<typeof setTimeout> | undefined
let searchSeq = 0

const selected = ref<Food | null>(null)
const editingFood = ref<Food | null>(null)

const qty = ref('100')
const unit = ref<UnitKey>('g')
const addMeal = ref<MealKey>('breakfast')
const addDate = ref('')
const adding = ref(false)
const amountReady = ref(false)

const quick = reactive({ name: '', calories: '', protein: '', carbs: '', fat: '', fiber: '' })
const quickSaving = ref(false)

const error = ref('')

const tabs = computed<Array<{ key: Tab; label: string }>>(() => [
  { key: 'recent', label: t('recent') },
  { key: 'favorites', label: t('favorites') },
  { key: 'all', label: t('allFoods') },
  { key: 'custom', label: t('myFoods') },
])

const loading = computed(() => {
  if (query.value.trim()) return searching.value
  if (tab.value === 'all' || tab.value === 'custom') return allLoading.value
  return listsLoading.value
})

const displayed = computed<Food[]>(() => {
  if (query.value.trim()) return searchResults.value
  if (tab.value === 'recent') return recent.value
  if (tab.value === 'favorites') return favorites.value
  if (tab.value === 'custom') return allFoods.value.filter((f) => f.source === 'custom')
  return allFoods.value
})

const emptyTitle = computed(() => {
  const q = query.value.trim()
  if (q) return t('noResults', { q })
  if (tab.value === 'favorites') return t('noFavorites')
  if (tab.value === 'recent') return t('noRecent')
  return t('noFoods')
})

const emptyHint = computed(() => {
  if (query.value.trim()) return t('noResultsHint')
  if (tab.value === 'favorites') return t('noFavoritesHint')
  if (tab.value === 'recent') return t('noRecentHint')
  return t('noFoods')
})

const units = computed<UnitKey[]>(() => (selected.value ? availableUnits(selected.value) : ['g']))
const grams = computed(() => {
  if (!selected.value) return 0
  const q = Number(qty.value)
  if (!Number.isFinite(q) || q <= 0) return 0
  return Math.round(q * gramsPerUnit(selected.value, unit.value) * 100) / 100
})
const preview = computed<Record<string, number>>(() => (selected.value ? scaleNutrients(selected.value.per100, grams.value) : {}))

const headerTitle = computed(() => {
  if (step.value === 'amount') return t('amountTitle')
  if (step.value === 'custom') return editingFood.value ? t('editCustomFood') : t('newCustomFood')
  if (step.value === 'quick') return t('quickAddTitle')
  if (step.value === 'ai') return t('aiSoon')
  return t('addFood')
})

const headerSubtitle = computed(() => {
  if (step.value === 'amount' && selected.value) return foodName(selected.value, locale.value)
  if (step.value === 'browse') return `${mealLabel(props.meal)} · ${formatDate(props.date, { weekday: 'short', month: 'short', day: 'numeric' })}`
  return ''
})

function resetState() {
  step.value = 'browse'
  tab.value = 'recent'
  query.value = ''
  selected.value = null
  editingFood.value = null
  searchResults.value = []
  error.value = ''
  quick.name = ''
  quick.calories = ''
  quick.protein = ''
  quick.carbs = ''
  quick.fat = ''
  quick.fiber = ''
  addMeal.value = props.meal
  addDate.value = clampDateToToday(props.date)
}

async function loadLists() {
  listsLoading.value = true
  try {
    const [r, f] = await Promise.all([
      $fetch<{ foods: Food[] }>('/api/foods', { query: { view: 'recent', limit: 24 } }),
      $fetch<{ foods: Food[] }>('/api/foods', { query: { view: 'favorites', limit: 60 } }),
    ])
    recent.value = r.foods
    favorites.value = f.foods
    if (!query.value.trim() && tab.value === 'recent' && recent.value.length === 0) {
      tab.value = 'all'
      await loadAll()
    }
  } catch {
    // Non-fatal: the list stays empty and the user can retry by typing.
  } finally {
    listsLoading.value = false
  }
}

async function loadAll(force = false) {
  if (allLoading.value) return
  if (allLoaded.value && !force) return
  allLoading.value = true
  try {
    const res = await $fetch<{ foods: Food[] }>('/api/foods', { query: { limit: 100 } })
    allFoods.value = res.foods
    allLoaded.value = true
  } catch {
    // ignore
  } finally {
    allLoading.value = false
  }
}

async function refreshCurrent() {
  query.value = ''
  await loadLists()
  if (tab.value === 'all' || tab.value === 'custom') await loadAll(true)
}

watch(query, (q) => {
  if (searchTimer) clearTimeout(searchTimer)
  const seq = ++searchSeq
  const term = q.trim()
  if (!term) {
    searchResults.value = []
    searching.value = false
    return
  }
  searching.value = true
  searchTimer = setTimeout(async () => {
    try {
      const res = await $fetch<{ foods: Food[] }>('/api/foods', { query: { q: term, limit: 60 } })
      if (seq === searchSeq) searchResults.value = res.foods
    } catch {
      if (seq === searchSeq) searchResults.value = []
    } finally {
      if (seq === searchSeq) searching.value = false
    }
  }, 220)
})

watch(tab, (next) => {
  if (!query.value.trim() && (next === 'all' || next === 'custom')) loadAll()
})

watch(() => props.open, (open) => {
  if (open) {
    resetState()
    loadLists()
    loadAll()
  }
})

onBeforeUnmount(() => { if (searchTimer) clearTimeout(searchTimer) })

function avatarStyle(name: string) {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0
  const hue = hash % 360
  return {
    background: `hsla(${hue}, 55%, 62%, 0.18)`,
    color: `hsl(${hue}, 70%, 78%)`,
  }
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] || '?') + (parts[1]?.[0] || '')).toUpperCase()
}

function isOwn(food: Food) {
  return food.source === 'custom' && !!food.id
}

function favouriteLabel(food: Food) {
  return food.favorite ? t('favoriteRemove') : t('favoriteAdd')
}

function chosen(food: Food) {
  selected.value = food
  amountReady.value = false
  unit.value = 'g'
  qty.value = '100'
  addMeal.value = props.meal
  addDate.value = clampDateToToday(props.date)
  error.value = ''
  step.value = 'amount'
  nextTick(() => { amountReady.value = true })
}

watch(unit, (newUnit, oldUnit) => {
  if (!amountReady.value || !selected.value || !oldUnit || newUnit === oldUnit) return
  const q = Number(qty.value)
  if (!Number.isFinite(q) || q <= 0) return
  const g = q * gramsPerUnit(selected.value, oldUnit)
  const per = gramsPerUnit(selected.value, newUnit)
  if (per > 0) qty.value = String(Math.round((g / per) * 1000) / 1000)
})

function back() {
  error.value = ''
  editingFood.value = null
  step.value = 'browse'
}

function openCustomNew() {
  editingFood.value = null
  error.value = ''
  step.value = 'custom'
}

function openCustomEdit(food: Food) {
  editingFood.value = food
  error.value = ''
  step.value = 'custom'
}

function openQuick() {
  error.value = ''
  addMeal.value = props.meal
  addDate.value = clampDateToToday(props.date)
  step.value = 'quick'
}

async function toggleFavorite(food: Food) {
  if (!food.id) return
  const next = !food.favorite
  const apply = (list: Food[]) => {
    for (const f of list) {
      if (f.id === food.id) f.favorite = next
    }
  }
  apply(recent.value); apply(favorites.value); apply(allFoods.value); apply(searchResults.value)
  if (selected.value?.id === food.id) selected.value.favorite = next

  try {
    await $fetch(`/api/foods/${food.id}`, { method: 'PATCH', body: { favorite: next } })
    if (next) {
      toast.success(t('favoriteAdded'))
      if (!favorites.value.some((f) => f.id === food.id)) favorites.value.unshift({ ...food, favorite: true })
    } else {
      toast.info(t('favoriteRemoved'))
      favorites.value = favorites.value.filter((f) => f.id !== food.id)
    }
  } catch (err) {
    const revert = !next
    const set = (list: Food[]) => { for (const f of list) if (f.id === food.id) f.favorite = revert }
    set(recent.value); set(allFoods.value); set(searchResults.value)
    if (selected.value?.id === food.id) selected.value.favorite = revert
    toast.error(apiErrorMessage(err, t('error')))
  }
}

async function addFood() {
  const food = selected.value
  if (!food || adding.value) return
  if (grams.value <= 0) { error.value = t('amount') + ' > 0'; return }
  if (!isValidISO(addDate.value) || isFutureISO(addDate.value)) {
    error.value = t('futureDateNotAllowed')
    return
  }
  adding.value = true
  error.value = ''
  try {
    await $fetch('/api/entries', {
      method: 'POST',
      body: {
        date: addDate.value,
        meal: addMeal.value,
        foodId: food.id,
        quantity: Number(qty.value),
        unit: unit.value,
        amountG: grams.value,
        name: foodName(food, locale.value),
      },
    })
    toast.success(t('addedToDiary', { meal: mealLabel(addMeal.value) }))
    emit('saved', addMeal.value)
  } catch (err) {
    error.value = apiErrorMessage(err, t('error'))
  } finally {
    adding.value = false
  }
}

async function saveQuick() {
  if (quickSaving.value) return
  const cal = Number(quick.calories)
  if (!quick.calories || !Number.isFinite(cal) || cal < 0) {
    error.value = t('caloriesRequired')
    return
  }
  if (!isValidISO(addDate.value) || isFutureISO(addDate.value)) {
    error.value = t('futureDateNotAllowed')
    return
  }
  quickSaving.value = true
  error.value = ''
  try {
    await $fetch('/api/entries', {
      method: 'POST',
      body: {
        date: addDate.value,
        meal: addMeal.value,
        quick: {
          name: quick.name.trim() || t('quickAddTitle'),
          calories: cal,
          protein: Number(quick.protein) || 0,
          carbs: Number(quick.carbs) || 0,
          fat: Number(quick.fat) || 0,
          fiber: Number(quick.fiber) || 0,
        },
      },
    })
    toast.success(t('addedQuick'))
    emit('saved', addMeal.value)
  } catch (err) {
    error.value = apiErrorMessage(err, t('error'))
  } finally {
    quickSaving.value = false
  }
}

async function onCustomSaved(food: Food, created: boolean) {
  await refreshCurrent()
  if (created) {
    selected.value = food
    addMeal.value = props.meal
    addDate.value = clampDateToToday(props.date)
    amountReady.value = false
    unit.value = 'g'
    qty.value = '100'
    step.value = 'amount'
    nextTick(() => { amountReady.value = true })
  } else {
    editingFood.value = null
    step.value = 'browse'
  }
}

async function onCustomDeleted() {
  await refreshCurrent()
  editingFood.value = null
  step.value = 'browse'
}
</script>

<template>
  <Sheet :open="props.open" :title="headerTitle" :subtitle="headerSubtitle" @close="emit('close')">
    <!-- BROWSE -->
    <div v-if="step === 'browse'" class="space-y-4">
      <div class="relative">
        <Search class="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-white/35" />
        <input
          v-model="query"
          class="field !pl-10 !pr-9"
          type="search"
          :placeholder="t('searchPlaceholder')"
          autocomplete="off"
          enterkeyhint="search"
        >
        <button
          v-if="query"
          type="button"
          class="absolute right-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-white/40 hover:bg-white/10"
          :aria-label="t('close')"
          @click="query = ''"
        >
          <X class="size-3.5" />
        </button>
      </div>

      <div class="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
        <button
          v-for="tb in tabs"
          :key="tb.key"
          type="button"
          class="chip"
          :class="tab === tb.key && !query.trim() ? 'active' : ''"
          @click="query = ''; tab = tb.key"
        >{{ tb.label }}</button>
      </div>

      <div class="grid grid-cols-2 gap-2">
        <button type="button" class="btn btn-ghost !py-2 text-xs" @click="openQuick">
          <Zap class="size-3.5" />{{ t('quickAdd') }}
        </button>
        <button type="button" class="btn btn-ghost !py-2 text-xs" @click="openCustomNew">
          <Plus class="size-3.5" />{{ t('customFood') }}
        </button>
      </div>

      <!-- Loading -->
      <div v-if="loading" class="space-y-1.5">
        <div v-for="i in 5" :key="i" class="flex animate-pulse items-center gap-3 rounded-2xl px-1.5 py-2">
          <div class="size-10 rounded-2xl bg-white/[0.07]" />
          <div class="flex-1 space-y-1.5">
            <div class="h-3 w-1/2 rounded-full bg-white/[0.08]" />
            <div class="h-2.5 w-2/3 rounded-full bg-white/[0.05]" />
          </div>
        </div>
      </div>

      <!-- Results -->
      <div v-else-if="displayed.length" class="-mx-1 space-y-0.5">
        <div
          v-for="food in displayed"
          :key="`${food.id ?? food.name}-${food.name}`"
          class="flex items-center gap-1 rounded-2xl px-1 transition-colors hover:bg-white/[0.05]"
        >
          <button type="button" class="flex min-w-0 flex-1 items-center gap-3 px-1.5 py-2 text-left" @click="chosen(food)">
            <span class="flex size-10 shrink-0 items-center justify-center rounded-2xl text-[13px] font-semibold" :style="avatarStyle(food.name)">
              {{ initials(food.name) }}
            </span>
            <span class="min-w-0 flex-1">
              <span class="block truncate text-[15px] font-medium text-white/95">{{ foodName(food, locale) }}</span>
              <span class="num block truncate text-xs text-white/45">
                {{ formatNumber(food.per100.calories || 0) }} {{ t('kcal') }} / 100 {{ t('gramsShort') }}
                <template v-if="food.brand"> · {{ food.brand }}</template>
              </span>
            </span>
          </button>
          <button
            v-if="food.id"
            type="button"
            class="flex size-9 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-white/[0.08]"
            :aria-label="favouriteLabel(food)"
            :aria-pressed="food.favorite"
            @click="toggleFavorite(food)"
          >
            <Star class="size-4" :fill="food.favorite ? 'currentColor' : 'none'" :class="food.favorite ? 'text-[#ffd38a]' : 'text-white/30'" />
          </button>
          <button
            v-if="isOwn(food)"
            type="button"
            class="flex size-9 shrink-0 items-center justify-center rounded-full text-white/35 transition-colors hover:bg-white/[0.08] hover:text-white"
            :aria-label="t('editCustomFood')"
            @click="openCustomEdit(food)"
          >
            <Pencil class="size-3.5" />
          </button>
        </div>
      </div>

      <!-- Empty -->
      <div v-else class="rounded-2xl border border-dashed border-white/12 bg-black/10 px-4 py-6 text-center">
        <p class="text-sm font-medium text-white/70">{{ emptyTitle }}</p>
        <p class="mt-1 text-xs text-white/40">{{ emptyHint }}</p>
        <div class="mt-3 flex flex-wrap justify-center gap-2">
          <button type="button" class="chip active" @click="openCustomNew">
            <Plus class="size-3.5" />{{ t('customFood') }}
          </button>
          <button v-if="tab !== 'all' && !query.trim()" type="button" class="chip" @click="tab = 'all'">
            {{ t('allFoods') }}
          </button>
        </div>
      </div>

      <!-- AI teaser -->
      <button type="button" class="glass-soft flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.07]" @click="step = 'ai'">
        <span class="flex size-9 shrink-0 items-center justify-center rounded-2xl bg-[rgba(201,247,126,0.14)] text-[var(--accent)]">
          <Sparkles class="size-4" />
        </span>
        <span class="min-w-0 flex-1">
          <span class="block text-sm font-medium">{{ t('aiTitle') }}</span>
          <span class="block truncate text-xs text-white/45">{{ t('aiPhoto') }} · {{ t('aiRecipe') }}</span>
        </span>
        <span class="chip !px-2.5 !py-1 !text-[10px]">{{ t('comingSoon') }}</span>
      </button>
    </div>

    <!-- AMOUNT -->
    <div v-else-if="step === 'amount' && selected" class="space-y-4">
      <button type="button" class="chip" @click="back"><ArrowLeft class="size-3.5" />{{ t('back') }}</button>

      <div class="glass-soft p-4">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <h3 class="text-[17px] font-semibold leading-snug">{{ foodName(selected, locale) }}</h3>
            <p class="num mt-0.5 text-xs text-white/45">
              {{ formatNumber(selected.per100.calories || 0) }} {{ t('kcal') }} / 100 {{ t('gramsShort') }}
              · {{ selected.source === 'custom' ? t('myFood') : t('builtInFood') }}
            </p>
          </div>
          <button
            v-if="selected.id"
            type="button"
            class="icon-btn size-9 shrink-0"
            :class="selected.favorite ? '!border-[rgba(255,211,138,0.4)] !text-[#ffd38a]' : ''"
            :aria-label="favouriteLabel(selected)"
            @click="toggleFavorite(selected)"
          >
            <Star class="size-4" :fill="selected.favorite ? 'currentColor' : 'none'" />
          </button>
        </div>

        <div class="mt-4 grid grid-cols-2 gap-3">
          <div>
            <label class="label" for="af-qty">{{ t('quantity') }}</label>
            <input id="af-qty" v-model="qty" class="field num" type="number" inputmode="decimal" step="any" min="0.01">
          </div>
          <div>
            <label class="label" for="af-unit">{{ t('unit') }}</label>
            <select id="af-unit" v-model="unit" class="field">
              <option v-for="u in units" :key="u" :value="u">{{ unitLabel(u, locale) }}</option>
            </select>
          </div>
        </div>
        <p class="num mt-2 text-xs text-white/40">
          = {{ formatNumber(grams, 1) }} {{ t('gramsShort') }}
          <span v-if="unit !== 'g'"> · 1 {{ unitLabel(unit, locale) }} = {{ formatNumber(gramsPerUnit(selected, unit), 1) }} {{ t('gramsShort') }}</span>
          <span v-else-if="selected.servingG !== 100"> · {{ t('servingSize') }} {{ formatNumber(selected.servingG, 1) }} {{ t('gramsShort') }}</span>
        </p>
      </div>

      <div class="rounded-2xl border border-white/10 bg-black/25 p-4">
        <div class="flex items-end justify-between gap-3">
          <div>
            <p class="label !mb-1">{{ t('calories') }}</p>
            <p class="num font-serif text-[38px] leading-none text-white">
              {{ formatNumber(preview.calories || 0) }}<span class="ml-1.5 font-sans text-sm text-white/45">{{ t('kcal') }}</span>
            </p>
          </div>
          <div class="grid grid-cols-3 gap-3 text-right">
            <div>
              <p class="text-[10px] font-semibold uppercase tracking-wider text-white/40">{{ t('proteinShort') }}</p>
              <p class="num mt-0.5 text-sm font-semibold">{{ formatNumber(preview.protein || 0, 1) }}<span class="text-[10px] font-normal text-white/40">{{ t('gramsShort') }}</span></p>
            </div>
            <div>
              <p class="text-[10px] font-semibold uppercase tracking-wider text-white/40">{{ t('carbsShort') }}</p>
              <p class="num mt-0.5 text-sm font-semibold">{{ formatNumber(preview.carbs || 0, 1) }}<span class="text-[10px] font-normal text-white/40">{{ t('gramsShort') }}</span></p>
            </div>
            <div>
              <p class="text-[10px] font-semibold uppercase tracking-wider text-white/40">{{ t('fatShort') }}</p>
              <p class="num mt-0.5 text-sm font-semibold">{{ formatNumber(preview.fat || 0, 1) }}<span class="text-[10px] font-normal text-white/40">{{ t('gramsShort') }}</span></p>
            </div>
          </div>
        </div>
        <p class="num mt-3 text-[11px] text-white/40">
          {{ t('fiber') }} {{ formatNumber(preview.fiber || 0, 1) }} {{ t('gramsShort') }}
          · {{ t('sugar') }} {{ formatNumber(preview.sugar || 0, 1) }} {{ t('gramsShort') }}
          · {{ t('sodium') }} {{ formatNumber(preview.sodium || 0) }} mg
        </p>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="label" for="af-meal">{{ t('meal') }}</label>
          <select id="af-meal" v-model="addMeal" class="field">
            <option v-for="m in MEALS" :key="m" :value="m">{{ mealLabel(m) }}</option>
          </select>
        </div>
        <div>
          <label class="label" for="af-date">{{ t('date') }}</label>
          <input id="af-date" v-model="addDate" class="field" type="date" :max="todayISO()">
        </div>
      </div>

      <div v-if="error" class="rounded-xl border border-[rgba(255,138,122,0.3)] bg-[rgba(255,138,122,0.1)] px-3 py-2.5 text-sm text-[#ffc4b8]">{{ error }}</div>

      <button type="button" class="btn btn-primary w-full py-3" :disabled="adding || grams <= 0" @click="addFood">
        <LoaderCircle v-if="adding" class="size-4 animate-spin" />
        <Plus v-else class="size-4" />
        {{ adding ? t('saving') : t('addToDiary') }}
      </button>
    </div>

    <!-- CUSTOM -->
    <div v-else-if="step === 'custom'" class="space-y-4">
      <button type="button" class="chip" @click="back"><ArrowLeft class="size-3.5" />{{ t('back') }}</button>
      <CustomFoodForm
        :key="editingFood?.id || 'new'"
        :food="editingFood"
        :initial-name="editingFood ? '' : query.trim()"
        @saved="onCustomSaved"
        @deleted="onCustomDeleted"
        @cancel="back"
      />
    </div>

    <!-- QUICK ADD -->
    <div v-else-if="step === 'quick'" class="space-y-4">
      <button type="button" class="chip" @click="back"><ArrowLeft class="size-3.5" />{{ t('back') }}</button>
      <p class="text-sm leading-relaxed text-white/55">{{ t('quickAddHint') }}</p>

      <div>
        <label class="label" for="q-name">{{ t('foodName') }}</label>
        <input id="q-name" v-model="quick.name" class="field" type="text" maxlength="120" :placeholder="t('quickAddNamePlaceholder')">
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="label" for="q-cal">{{ t('calories') }} *</label>
          <input id="q-cal" v-model="quick.calories" class="field num" type="number" inputmode="decimal" min="0" step="any" placeholder="0">
        </div>
        <div>
          <label class="label" for="q-protein">{{ t('protein') }} ({{ t('gramsShort') }})</label>
          <input id="q-protein" v-model="quick.protein" class="field num" type="number" inputmode="decimal" min="0" step="any" placeholder="0">
        </div>
        <div>
          <label class="label" for="q-carbs">{{ t('carbs') }} ({{ t('gramsShort') }})</label>
          <input id="q-carbs" v-model="quick.carbs" class="field num" type="number" inputmode="decimal" min="0" step="any" placeholder="0">
        </div>
        <div>
          <label class="label" for="q-fat">{{ t('fat') }} ({{ t('gramsShort') }})</label>
          <input id="q-fat" v-model="quick.fat" class="field num" type="number" inputmode="decimal" min="0" step="any" placeholder="0">
        </div>
        <div>
          <label class="label" for="q-fiber">{{ t('fiber') }} ({{ t('gramsShort') }})</label>
          <input id="q-fiber" v-model="quick.fiber" class="field num" type="number" inputmode="decimal" min="0" step="any" placeholder="0">
        </div>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="label" for="q-meal">{{ t('meal') }}</label>
          <select id="q-meal" v-model="addMeal" class="field">
            <option v-for="m in MEALS" :key="m" :value="m">{{ mealLabel(m) }}</option>
          </select>
        </div>
        <div>
          <label class="label" for="q-date">{{ t('date') }}</label>
          <input id="q-date" v-model="addDate" class="field" type="date" :max="todayISO()">
        </div>
      </div>

      <div v-if="error" class="rounded-xl border border-[rgba(255,138,122,0.3)] bg-[rgba(255,138,122,0.1)] px-3 py-2.5 text-sm text-[#ffc4b8]">{{ error }}</div>

      <button type="button" class="btn btn-primary w-full py-3" :disabled="quickSaving" @click="saveQuick">
        <LoaderCircle v-if="quickSaving" class="size-4 animate-spin" /><Zap v-else class="size-4" />
        {{ quickSaving ? t('saving') : t('addToDiary') }}
      </button>
    </div>

    <!-- AI PLACEHOLDER -->
    <div v-else-if="step === 'ai'" class="space-y-4">
      <button type="button" class="chip" @click="back"><ArrowLeft class="size-3.5" />{{ t('back') }}</button>
      <div class="rounded-3xl border border-[rgba(201,247,126,0.25)] bg-[radial-gradient(120%_100%_at_20%_0%,rgba(201,247,126,0.14),transparent_60%)] p-5 text-center">
        <span class="mx-auto flex size-12 items-center justify-center rounded-2xl bg-[rgba(201,247,126,0.16)] text-[var(--accent)]">
          <Sparkles class="size-6" />
        </span>
        <h3 class="mt-3 font-serif text-[24px] leading-tight">{{ t('aiTitle') }}</h3>
        <p class="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-white/55">{{ t('aiBody') }}</p>
      </div>
      <div class="grid gap-2 sm:grid-cols-3">
        <div v-for="item in [
          { icon: Camera, label: t('aiPhoto') },
          { icon: ChefHat, label: t('aiRecipe') },
          { icon: MessageSquareText, label: t('aiSearch') },
        ]" :key="item.label" class="glass-soft flex items-center gap-3 px-3.5 py-3 opacity-80 sm:flex-col sm:text-center">
          <component :is="item.icon" class="size-5 shrink-0 text-white/60" />
          <div>
            <p class="text-sm font-medium">{{ item.label }}</p>
            <p class="text-[10px] uppercase tracking-[0.12em] text-white/35">{{ t('comingSoon') }}</p>
          </div>
        </div>
      </div>
    </div>
  </Sheet>
</template>
