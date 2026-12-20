<script setup lang="ts">
import { Trash2, Copy, CopyPlus, Save, CalendarClock } from '@lucide/vue'
import type { Entry, MealKey, UnitKey } from '~~/shared/types'
import { MEALS } from '~~/shared/types'
import { MICRO_NUTRIENTS, NUTRIENT_MAP, VITAMINS, MINERALS, scaleNutrients, formatNutrientValue, nutrientLabel } from '~~/shared/nutrients'
import type { NutrientDef } from '~~/shared/nutrients'
import { addDays, isValidISO } from '~~/shared/dates'

const props = defineProps<{ open: boolean; entry: Entry | null }>()
const emit = defineEmits<{ close: []; saved: [] }>()

const { t, locale, formatNumber, formatDate, mealLabel } = useI18n()
const { settings } = useAuth()
const toast = useToast()
const today = useTodayKey()
const timezone = useAppTimezone()

const qty = ref('100')
const unit = ref<UnitKey>('g')
const meal = ref<MealKey>('breakfast')
const date = ref('')
const copyDate = ref('')
const confirmDelete = ref(false)
const busy = ref<'' | 'save' | 'duplicate' | 'copy' | 'delete'>('')
const error = ref('')
const ready = ref(false)

const units = computed(() => (props.entry ? entryAvailableUnits(props.entry) : [] as UnitKey[]))
const grams = computed(() => {
  if (!props.entry) return 0
  const q = Number(qty.value)
  if (!Number.isFinite(q) || q <= 0) return 0
  return Math.round(q * entryGramsPerUnit(props.entry, unit.value) * 100) / 100
})
const nutrients = computed(() => (props.entry ? scaleNutrients(props.entry.per100, grams.value) : {}))
const kcal = computed(() => nutrients.value.calories || 0)

function init() {
  const e = props.entry
  if (!props.open || !e) return
  ready.value = false
  qty.value = formatQuantity(e.quantity || e.amountG)
  unit.value = e.unit
  meal.value = e.meal
  date.value = clampDateToToday(e.date, new Date(), timezone)
  copyDate.value = clampDateToToday(addDays(clampDateToToday(e.date, new Date(), timezone), 1), new Date(), timezone)
  confirmDelete.value = false
  error.value = ''
  nextTick(() => { ready.value = true })
}

watch(() => [props.open, props.entry?.id] as const, init, { immediate: true })

watch(unit, (newUnit, oldUnit) => {
  if (!ready.value || !props.entry || !oldUnit || newUnit === oldUnit) return
  const q = Number(qty.value)
  if (!Number.isFinite(q) || q <= 0) return
  const g = q * entryGramsPerUnit(props.entry, oldUnit)
  const per = entryGramsPerUnit(props.entry, newUnit)
  if (per > 0) {
    qty.value = String(Math.round((g / per) * 1000) / 1000)
  }
})

const macroTiles = computed(() => [
  { label: t('protein'), value: nutrients.value.protein || 0, color: '#c9f77e' },
  { label: t('carbs'), value: nutrients.value.carbs || 0, color: '#8fe3c4' },
  { label: t('fat'), value: nutrients.value.fat || 0, color: '#a9c9a0' },
  { label: t('fiber'), value: nutrients.value.fiber || 0, color: '#b8d4c2' },
])

const others = computed(() => ['sugar', 'saturatedFat', 'cholesterol', 'choline'].map((k) => NUTRIENT_MAP[k]).filter(Boolean) as NutrientDef[])

function item(def: NutrientDef) {
  const value = nutrients.value[def.key] || 0
  return {
    key: def.key,
    label: nutrientLabel(def, locale.value),
    value: formatNutrientValue(def, value),
    unit: def.unit,
    pct: def.dv > 0 ? Math.round((value / def.dv) * 100) : 0,
  }
}

const sections = computed(() => [
  { key: 'vitamins', title: t('vitamins'), items: VITAMINS.map(item) },
  { key: 'minerals', title: t('minerals'), items: MINERALS.map(item) },
  { key: 'other', title: t('otherNutrients'), items: others.value.map(item) },
])

const subtitle = computed(() => {
  if (!props.entry) return ''
  return `${formatNumber(Math.round(kcal.value))} ${t('kcal')} · ${mealLabel(props.entry.meal)}`
})

async function save() {
  const e = props.entry
  if (!e || busy.value) return
  const q = Number(qty.value)
  if (!Number.isFinite(q) || q <= 0 || grams.value <= 0) {
    error.value = t('amount') + ' > 0'
    return
  }
  if (!isValidISO(date.value)) { error.value = t('error'); return }
  if (isFutureISO(date.value, new Date(), timezone)) { error.value = t('futureDateNotAllowed'); return }
  busy.value = 'save'
  error.value = ''
  try {
    await $fetch(`/api/entries/${e.id}`, {
      method: 'PATCH',
      body: { quantity: q, unit: unit.value, amountG: grams.value, meal: meal.value, date: date.value },
    })
    toast.success(t('entrySaved'))
    emit('saved')
    emit('close')
  } catch (err) {
    error.value = apiErrorMessage(err, t('error'))
  } finally {
    busy.value = ''
  }
}

async function duplicate() {
  const e = props.entry
  if (!e || busy.value) return
  if (isFutureISO(e.date, new Date(), timezone)) { error.value = t('futureDateNotAllowed'); return }
  busy.value = 'duplicate'
  try {
    await $fetch(`/api/entries/${e.id}/duplicate`, { method: 'POST', body: {} })
    toast.success(t('entryDuplicated'))
    emit('saved')
    emit('close')
  } catch (err) {
    error.value = apiErrorMessage(err, t('error'))
  } finally {
    busy.value = ''
  }
}

async function copyToDay() {
  const e = props.entry
  if (!e || busy.value) return
  if (!isValidISO(copyDate.value)) { error.value = t('error'); return }
  if (isFutureISO(copyDate.value, new Date(), timezone)) { error.value = t('futureDateNotAllowed'); return }
  busy.value = 'copy'
  error.value = ''
  try {
    await $fetch(`/api/entries/${e.id}/duplicate`, {
      method: 'POST',
      body: { date: copyDate.value, meal: meal.value },
    })
    toast.success(t('copiedToDay', { date: formatDate(copyDate.value, { month: 'short', day: 'numeric' }) }))
    emit('saved')
    emit('close')
  } catch (err) {
    error.value = apiErrorMessage(err, t('error'))
  } finally {
    busy.value = ''
  }
}

async function remove() {
  const e = props.entry
  if (!e || busy.value) return
  if (!confirmDelete.value) { confirmDelete.value = true; return }
  busy.value = 'delete'
  try {
    await $fetch(`/api/entries/${e.id}`, { method: 'DELETE' })
    toast.success(t('entryDeleted'))
    emit('saved')
    emit('close')
  } catch (err) {
    error.value = apiErrorMessage(err, t('error'))
  } finally {
    busy.value = ''
  }
}
</script>

<template>
  <Sheet :open="props.open" :title="props.entry?.name || t('editEntry')" :subtitle="subtitle" @close="emit('close')">
    <div v-if="props.entry" class="space-y-5">
      <!-- Amount & placement -->
      <div class="glass-soft p-4">
        <div class="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3">
          <div class="min-w-0">
            <label class="label" for="ed-qty">{{ t('quantity') }}</label>
            <input id="ed-qty" v-model="qty" class="field num" type="number" inputmode="decimal" step="any" min="0.01">
          </div>
          <div class="min-w-0">
            <label class="label" for="ed-unit">{{ t('unit') }}</label>
            <select id="ed-unit" v-model="unit" class="field w-full min-w-0 max-w-full box-border appearance-none">
              <option v-for="u in units" :key="u" :value="u">{{ unitLabel(u, locale) }}</option>
            </select>
          </div>
          <div class="min-w-0">
            <label class="label" for="ed-meal">{{ t('meal') }}</label>
            <select id="ed-meal" v-model="meal" class="field w-full min-w-0 max-w-full box-border appearance-none">
              <option v-for="m in MEALS" :key="m" :value="m">{{ mealLabel(m) }}</option>
            </select>
          </div>
          <div class="min-w-0">
            <label class="label" for="ed-date">{{ t('date') }}</label>
            <input id="ed-date" v-model="date" class="field w-full min-w-0 max-w-full box-border appearance-none" type="date" :max="today">
          </div>
        </div>
        <p class="num mt-3 text-xs text-white/45">{{ t('entryAmountSummary', { amount: formatQuantity(Number(qty) || 0), unit: unitLabel(unit, locale), grams: formatNumber(grams, 1) }) }}</p>
      </div>

      <!-- Live macros -->
      <div class="grid grid-cols-4 gap-2">
        <div class="rounded-2xl border border-white/10 bg-black/20 px-3 py-2.5">
          <p class="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/45">{{ t('calories') }}</p>
          <p class="num mt-1 text-xl font-semibold text-white">{{ formatNumber(kcal) }}</p>
        </div>
        <div v-for="m in macroTiles" :key="m.label" class="rounded-2xl border border-white/10 bg-black/20 px-3 py-2.5">
          <p class="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-white/45">
            <span class="size-1.5 rounded-full" :style="{ background: m.color }" />{{ m.label }}
          </p>
          <p class="num mt-1 text-xl font-semibold text-white">{{ formatNumber(m.value, 1) }}<span class="ml-0.5 text-[11px] font-normal text-white/40">{{ t('gramsShort') }}</span></p>
        </div>
      </div>

      <!-- Actions -->
      <div class="grid gap-2 sm:grid-cols-2">
        <button type="button" class="btn btn-ghost" :disabled="!!busy" @click="duplicate">
          <CopyPlus class="size-4" />{{ t('duplicate') }}
        </button>
        <div class="flex min-w-0 gap-2">
          <input v-model="copyDate" class="field w-full min-w-0 max-w-full flex-1 appearance-none box-border !py-2 text-sm" type="date" :max="today" :aria-label="t('duplicateToDay')">
          <button type="button" class="btn btn-ghost shrink-0" :disabled="!!busy" @click="copyToDay">
            <CalendarClock class="size-4" /><span class="hidden sm:inline">{{ t('copy') }}</span>
          </button>
        </div>
      </div>
      <p class="-mt-2 text-[11px] text-white/35">{{ t('duplicateToDay') }}</p>

      <!-- Full nutrition -->
      <div>
        <h3 class="label !mb-3">{{ t('fullNutrition') }} <span class="ml-1 normal-case tracking-normal opacity-70">· {{ t('dailyValue') }}</span></h3>
        <div class="space-y-4">
          <div v-for="section in sections" :key="section.key">
            <p class="mb-1.5 text-xs font-medium text-white/55">{{ section.title }}</p>
            <div class="grid grid-cols-1 gap-x-5 sm:grid-cols-2">
              <div
                v-for="row in section.items"
                :key="row.key"
                class="flex items-baseline justify-between gap-2 border-b border-white/[0.06] py-1.5 text-[13px]"
              >
                <span class="truncate text-white/65">{{ row.label }}</span>
                <span class="num shrink-0 text-white/85">
                  {{ row.value }} <span class="text-[10px] text-white/40">{{ row.unit }}</span>
                  <span class="ml-2 inline-block w-11 text-right text-[11px]" :class="row.pct >= 100 ? 'text-[var(--accent)]' : 'text-white/40'">{{ row.pct }}%</span>
                </span>
              </div>
            </div>
          </div>
        </div>
        <p class="mt-3 text-[11px] leading-relaxed text-white/35">
          {{ t('dailyValue') }} — {{ locale === 'uk' ? 'відсоток денної норми для дорослих' : 'percent of the daily value for adults' }}
        </p>
      </div>

      <div v-if="error" class="rounded-xl border border-[rgba(255,138,122,0.3)] bg-[rgba(255,138,122,0.1)] px-3 py-2.5 text-sm text-[#ffc4b8]">
        {{ error }}
      </div>

      <!-- Footer actions -->
      <div class="flex gap-2 border-t border-white/10 pt-4">
        <button
          type="button"
          class="btn btn-danger"
          :class="confirmDelete ? '!bg-[rgba(255,138,122,0.25)]' : ''"
          :disabled="!!busy"
          @click="remove"
        >
          <Trash2 class="size-4" />
          {{ confirmDelete ? (locale === 'uk' ? 'Підтвердити?' : 'Confirm?') : t('delete') }}
        </button>
        <button type="button" class="btn btn-primary ml-auto flex-1 sm:flex-none sm:px-8" :disabled="!!busy" @click="save">
          <Save class="size-4" />{{ busy === 'save' ? t('saving') : t('save') }}
        </button>
      </div>
    </div>
  </Sheet>
</template>
