<script setup lang="ts">
import {
  Sparkles, Camera, ImagePlus, X, Trash2, RefreshCw, LoaderCircle, ArrowLeft, ChevronDown,
  Plus, UtensilsCrossed,
} from '@lucide/vue'
import type {
  AiAnalysis, AiAnalyzeResponse, AiConfidence, AiNutrients, AiUsage, Food, MealKey,
} from '~~/shared/types'
import { MEALS } from '~~/shared/types'
import type { MessageKey } from '~/i18n/en'
import { compressImageFile, isAllowedImageType, type CompressedImage } from '~/utils/image'

const props = defineProps<{ open: boolean; date: string; meal: MealKey }>()
const emit = defineEmits<{ close: []; saved: [meal: MealKey] }>()

const { t, formatNumber, formatDate, mealLabel } = useI18n()
const toast = useToast()
const today = useTodayKey()
const timezone = useAppTimezone()

const MAX_DESCRIPTION = 500
const MAX_TAGS = 8
const MAX_TAG_LENGTH = 40

function emptyTotals(): AiNutrients {
  return { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sodium: 0 }
}

function emptyAnalysis(): AiAnalysis {
  return {
    name: '',
    totalAmountG: 0,
    totals: emptyTotals(),
    items: [],
    confidence: 'medium',
    assumptions: [],
    goalNote: '',
  }
}

function cloneAnalysis(a: AiAnalysis): AiAnalysis {
  return {
    name: a.name,
    totalAmountG: a.totalAmountG,
    totals: { ...a.totals },
    items: a.items.map((item) => ({ ...item })),
    confidence: a.confidence,
    assumptions: [...a.assumptions],
    goalNote: a.goalNote,
  }
}

function roundTo(n: number, digits = 1): number {
  const p = 10 ** digits
  return Math.round((Number.isFinite(n) ? n : 0) * p) / p
}

function scaleAiNutrients(n: AiNutrients, factor: number): AiNutrients {
  return {
    calories: roundTo(n.calories * factor, 0),
    protein: roundTo(n.protein * factor, 1),
    carbs: roundTo(n.carbs * factor, 1),
    fat: roundTo(n.fat * factor, 1),
    fiber: roundTo(n.fiber * factor, 1),
    sugar: roundTo(n.sugar * factor, 1),
    sodium: roundTo(n.sodium * factor, 0),
  }
}

function scaleAnalysis(base: AiAnalysis, factor: number): AiAnalysis {
  const out = cloneAnalysis(base)
  out.totalAmountG = roundTo(base.totalAmountG * factor, 0)
  out.totals = scaleAiNutrients(base.totals, factor)
  out.items = base.items.map((item) => ({
    ...item,
    quantity: roundTo(item.quantity * factor, 2),
    amountG: roundTo(item.amountG * factor, 1),
    ...scaleAiNutrients(item, factor),
  }))
  return out
}

const PRESET_TAGS: Array<{ value: string; key: MessageKey }> = [
  { value: 'Homemade', key: 'aiTagHomemade' },
  { value: 'Restaurant', key: 'aiTagRestaurant' },
  { value: 'Fast Food', key: 'aiTagFastFood' },
  { value: "McDonald's", key: 'aiTagMcdonalds' },
  { value: 'KFC', key: 'aiTagKfc' },
  { value: 'Lviv Croissants', key: 'aiTagLvivCroissants' },
  { value: 'Coffee shop', key: 'aiTagCoffeeShop' },
  { value: 'Bakery', key: 'aiTagBakery' },
  { value: 'Packaged', key: 'aiTagPackaged' },
  { value: 'Street food', key: 'aiTagStreetFood' },
]

const AI_ERROR_KEYS: Record<string, MessageKey> = {
  unauthorized: 'aiErrorUnauthorized',
  missing_api_key: 'aiErrorMissingKey',
  invalid_api_key: 'aiErrorInvalidKey',
  daily_limit: 'aiErrorDailyLimit',
  rate_limited: 'aiErrorRateLimited',
  overloaded: 'aiErrorOverloaded',
  timeout: 'aiErrorTimeout',
  blocked: 'aiErrorBlocked',
  empty_input: 'aiEmptyError',
  future_date: 'aiFutureDateError',
  invalid_input: 'aiErrorInvalidInput',
  invalid_image_type: 'aiImageTypeError',
  image_too_large: 'aiImageTooLarge',
  malformed_response: 'aiErrorMalformed',
  network: 'aiErrorNetwork',
  unknown: 'aiErrorUnknown',
}

const phase = ref<'input' | 'review'>('input')
const meal = ref<MealKey>('breakfast')
const date = ref(today.value)
const description = ref('')
const tags = ref<string[]>([])
const customTag = ref('')
const image = ref<CompressedImage | null>(null)
const imageBusy = ref(false)
const analyzing = ref(false)
const saving = ref(false)
const error = ref('')
const errorCode = ref('')
const usage = ref<AiUsage | null>(null)
const usageLoading = ref(false)
const baseAnalysis = ref<AiAnalysis | null>(null)
const draft = ref<AiAnalysis>(emptyAnalysis())
const multiplier = ref(1)
const showItems = ref(false)
const saveToMyFoods = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)
const cameraInput = ref<HTMLInputElement | null>(null)

const nutrientFields: Array<{ key: keyof AiNutrients; label: string; unit: string }> = [
  { key: 'calories', label: 'calories', unit: 'kcal' },
  { key: 'protein', label: 'protein', unit: 'g' },
  { key: 'carbs', label: 'carbs', unit: 'g' },
  { key: 'fat', label: 'fat', unit: 'g' },
  { key: 'fiber', label: 'fiber', unit: 'g' },
  { key: 'sugar', label: 'sugar', unit: 'g' },
  { key: 'sodium', label: 'sodium', unit: 'mg' },
]

const nutrientRows = computed(() => nutrientFields.map((field) => ({
  ...field,
  label: field.key === 'calories' ? t('calories')
    : field.key === 'protein' ? t('protein')
      : field.key === 'carbs' ? t('carbs')
        : field.key === 'fat' ? t('fat')
          : field.key === 'fiber' ? t('fiber')
            : field.key === 'sugar' ? t('sugar')
              : t('sodium'),
  unit: field.key === 'calories' ? t('kcal') : field.key === 'sodium' ? t('mg') : t('gramsShort'),
})))

const hasInput = computed(() => Boolean(image.value) || description.value.trim().length > 0)
const canAnalyze = computed(() =>
  hasInput.value
  && !analyzing.value
  && !imageBusy.value
  && description.value.length <= MAX_DESCRIPTION
  && tags.value.length <= MAX_TAGS,
)

const customSelectedTags = computed(() => tags.value.filter(
  (tag) => !PRESET_TAGS.some((preset) => preset.value.toLowerCase() === tag.toLowerCase()),
))

const sheetTitle = computed(() => phase.value === 'review' ? t('aiReviewTitle') : t('aiAnalyzerTitle'))
const sheetSubtitle = computed(() => phase.value === 'review' ? t('aiReviewSubtitle') : t('aiAnalyzerSubtitle'))

const confidenceLabel = computed(() => {
  const c = draft.value.confidence
  return c === 'high' ? t('aiConfidenceHigh') : c === 'low' ? t('aiConfidenceLow') : t('aiConfidenceMedium')
})

const confidenceClass = computed(() => {
  const c: AiConfidence = draft.value.confidence
  if (c === 'high') return '!border-[rgba(201,247,126,0.5)] !bg-[rgba(201,247,126,0.14)] !text-[var(--accent)]'
  if (c === 'low') return '!border-[rgba(255,159,138,0.5)] !bg-[rgba(255,159,138,0.12)] !text-[#ffb4a6]'
  return '!border-[rgba(255,211,138,0.5)] !bg-[rgba(255,211,138,0.12)] !text-[#ffd38a]'
})

const usageText = computed(() => {
  const u = usage.value
  if (!u) return ''
  return u.limit > 0
    ? t('aiUsageLabel', { used: u.used, limit: u.limit })
    : t('aiUsageUnlimited', { used: u.used })
})

function revokePreview() {
  if (image.value?.previewUrl) URL.revokeObjectURL(image.value.previewUrl)
}

function resetAll() {
  revokePreview()
  phase.value = 'input'
  description.value = ''
  tags.value = []
  customTag.value = ''
  image.value = null
  imageBusy.value = false
  analyzing.value = false
  saving.value = false
  error.value = ''
  errorCode.value = ''
  usage.value = null
  usageLoading.value = false
  baseAnalysis.value = null
  draft.value = emptyAnalysis()
  multiplier.value = 1
  showItems.value = false
  saveToMyFoods.value = false
}

async function loadUsage() {
  usageLoading.value = true
  try {
    const res = await $fetch<{ usage: AiUsage }>('/api/ai/usage')
    usage.value = res.usage
  } catch {
    usage.value = null
  } finally {
    usageLoading.value = false
  }
}

watch(() => props.open, (open) => {
  if (open) {
    resetAll()
    meal.value = props.meal
    date.value = clampDateToToday(props.date, new Date(), timezone)
    loadUsage()
  } else {
    revokePreview()
  }
}, { immediate: true })

onBeforeUnmount(revokePreview)

function isPresetActive(value: string): boolean {
  return tags.value.some((tag) => tag.toLowerCase() === value.toLowerCase())
}

function togglePreset(value: string) {
  error.value = ''
  const index = tags.value.findIndex((tag) => tag.toLowerCase() === value.toLowerCase())
  if (index >= 0) {
    tags.value.splice(index, 1)
    return
  }
  if (tags.value.length >= MAX_TAGS) {
    error.value = t('aiTooManyTags', { max: MAX_TAGS })
    return
  }
  tags.value.push(value)
}

function addCustomTag() {
  error.value = ''
  const value = customTag.value.trim().replace(/^#/, '').slice(0, MAX_TAG_LENGTH + 1)
  if (!value) return
  if (value.length > MAX_TAG_LENGTH) {
    error.value = t('aiTagTooLong', { max: MAX_TAG_LENGTH })
    return
  }
  if (tags.value.some((tag) => tag.toLowerCase() === value.toLowerCase())) {
    customTag.value = ''
    return
  }
  if (tags.value.length >= MAX_TAGS) {
    error.value = t('aiTooManyTags', { max: MAX_TAGS })
    return
  }
  tags.value.push(value)
  customTag.value = ''
}

function onTagKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' || e.key === ',') {
    e.preventDefault()
    addCustomTag()
  }
}

function removeTag(value: string) {
  tags.value = tags.value.filter((tag) => tag !== value)
}

async function onFileChange(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || imageBusy.value) return
  error.value = ''
  if (!isAllowedImageType(file.type)) {
    error.value = t('aiImageTypeError')
    return
  }
  imageBusy.value = true
  try {
    const compressed = await compressImageFile(file)
    revokePreview()
    image.value = compressed
  } catch (err) {
    const message = err instanceof Error ? err.message : ''
    if (message === 'image-too-large') error.value = t('aiImageTooLarge')
    else if (message === 'unsupported-type') error.value = t('aiImageTypeError')
    else error.value = t('aiImageReadError')
  } finally {
    imageBusy.value = false
  }
}

function removeImage() {
  revokePreview()
  image.value = null
  error.value = ''
}

function errorMessageFor(code: string, err: unknown): string {
  const key = AI_ERROR_KEYS[code]
  if (key) return t(key, { limit: usage.value?.limit ?? 0, max: MAX_TAGS })
  return apiErrorMessage(err, t('aiErrorUnknown'))
}

function extractErrorCode(err: unknown): string {
  const e = err as any
  return String(e?.data?.data?.code || e?.data?.code || '')
}

async function analyze() {
  if (analyzing.value || imageBusy.value) return
  error.value = ''
  errorCode.value = ''
  if (!hasInput.value) {
    error.value = t('aiEmptyError')
    return
  }
  if (description.value.length > MAX_DESCRIPTION) {
    error.value = t('aiDescriptionTooLong', { max: MAX_DESCRIPTION })
    return
  }
  if (tags.value.length > MAX_TAGS) {
    error.value = t('aiTooManyTags', { max: MAX_TAGS })
    return
  }
  if (!isValidISO(date.value) || isFutureISO(date.value, new Date(), timezone)) {
    error.value = t('aiFutureDateError')
    return
  }

  analyzing.value = true
  try {
    const body: Record<string, unknown> = {
      date: date.value,
      meal: meal.value,
      description: description.value.trim(),
      tags: [...tags.value],
    }
    if (image.value) {
      body.image = { mimeType: image.value.mimeType, data: image.value.dataBase64 }
    }
    const res = await $fetch<AiAnalyzeResponse>('/api/ai/analyze', { method: 'POST', body })
    usage.value = res.usage
    baseAnalysis.value = cloneAnalysis(res.analysis)
    draft.value = cloneAnalysis(res.analysis)
    multiplier.value = 1
    showItems.value = res.analysis.items.length > 1
    phase.value = 'review'
  } catch (err) {
    const code = extractErrorCode(err)
    errorCode.value = code
    error.value = errorMessageFor(code, err)
    if (code === 'daily_limit') loadUsage()
  } finally {
    analyzing.value = false
  }
}

function applyMultiplier(value: number) {
  if (!baseAnalysis.value) return
  multiplier.value = value
  draft.value = scaleAnalysis(baseAnalysis.value, value)
  error.value = ''
}

function resetMultiplier() {
  applyMultiplier(1)
}

function editInputs() {
  error.value = ''
  errorCode.value = ''
  phase.value = 'input'
}

function discard() {
  error.value = ''
  revokePreview()
  image.value = null
  emit('close')
}

function onDateChange() {
  if (!isValidISO(date.value) || isFutureISO(date.value, new Date(), timezone)) {
    date.value = clampDateToToday(date.value, new Date(), timezone)
  }
}

function sanitizeSaveTotals(): AiNutrients {
  const raw = draft.value.totals
  const num = (v: unknown) => {
    const n = Number(v)
    return Number.isFinite(n) ? Math.max(0, n) : 0
  }
  return {
    calories: roundTo(num(raw.calories), 0),
    protein: roundTo(num(raw.protein), 1),
    carbs: roundTo(num(raw.carbs), 1),
    fat: roundTo(num(raw.fat), 1),
    fiber: roundTo(num(raw.fiber), 1),
    sugar: roundTo(num(raw.sugar), 1),
    sodium: roundTo(num(raw.sodium), 0),
  }
}

async function saveToDiary() {
  if (saving.value) return
  error.value = ''
  errorCode.value = ''
  if (!isValidISO(date.value) || isFutureISO(date.value, new Date(), timezone)) {
    error.value = t('aiFutureDateError')
    return
  }
  const name = draft.value.name.trim().slice(0, 120) || t('aiResultTitle')
  const amountG = Number(draft.value.totalAmountG)
  if (!Number.isFinite(amountG) || amountG <= 0 || amountG > 20000) {
    error.value = t('aiInvalidAmount')
    return
  }
  const totals = sanitizeSaveTotals()
  if (totals.calories <= 0) {
    error.value = t('aiInvalidCalories')
    return
  }

  saving.value = true
  try {
    if (saveToMyFoods.value) {
      const factor = 100 / amountG
      const per100 = {
        calories: roundTo(totals.calories * factor, 0),
        protein: roundTo(totals.protein * factor, 2),
        carbs: roundTo(totals.carbs * factor, 2),
        fat: roundTo(totals.fat * factor, 2),
        fiber: roundTo(totals.fiber * factor, 2),
        sugar: roundTo(totals.sugar * factor, 2),
        sodium: roundTo(totals.sodium * factor, 0),
      }
      const created = await $fetch<{ food: Food }>('/api/foods', {
        method: 'POST',
        body: { name, per100, servingG: roundTo(amountG, 0) },
      })
      await $fetch('/api/entries', {
        method: 'POST',
        body: {
          date: date.value,
          meal: meal.value,
          foodId: created.food.id,
          quantity: amountG,
          unit: 'g',
          amountG,
        },
      })
    } else {
      await $fetch('/api/entries', {
        method: 'POST',
        body: {
          date: date.value,
          meal: meal.value,
          quick: { name, amountG, ...totals },
        },
      })
    }
    toast.success(t('aiSaved', { meal: mealLabel(meal.value) }))
    emit('saved', meal.value)
    emit('close')
  } catch (err) {
    error.value = apiErrorMessage(err, t('error'))
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Sheet :open="open" :title="sheetTitle" :subtitle="sheetSubtitle" wide @close="emit('close')">
    <!-- INPUT STEP -->
    <div v-if="phase === 'input'" class="space-y-4">
      <!-- Photo -->
      <section class="glass-soft p-4">
        <div class="mb-2 flex items-center justify-between gap-2">
          <p class="label !mb-0">{{ t('aiPhotoSection') }} <span class="normal-case tracking-normal text-white/35">({{ t('optional') }})</span></p>
          <span v-if="imageBusy" class="num flex items-center gap-1.5 text-[11px] text-white/45">
            <LoaderCircle class="size-3 animate-spin" />{{ t('loading') }}
          </span>
        </div>

        <input
          ref="fileInput"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          class="sr-only"
          @change="onFileChange"
        >
        <input
          ref="cameraInput"
          type="file"
          accept="image/*"
          capture="environment"
          class="sr-only"
          @change="onFileChange"
        >

        <div v-if="image" class="flex items-center gap-3">
          <img
            :src="image.previewUrl"
            alt=""
            class="size-20 shrink-0 rounded-2xl border border-white/10 object-cover"
          >
          <div class="min-w-0 flex-1">
            <p class="num text-sm font-medium">{{ t('aiCompressedSize', { size: formatNumber(image.bytes / 1024, 1) }) }}</p>
            <p class="num mt-0.5 text-[11px] text-white/40">{{ image.width }} × {{ image.height }} px</p>
            <div class="mt-2 flex flex-wrap gap-1.5">
              <button type="button" class="chip" :disabled="imageBusy" @click="fileInput?.click()">
                <RefreshCw class="size-3" />{{ t('aiReplacePhoto') }}
              </button>
              <button type="button" class="chip" :disabled="imageBusy" @click="removeImage">
                <Trash2 class="size-3" />{{ t('aiRemovePhoto') }}
              </button>
            </div>
          </div>
        </div>

        <div v-else class="grid grid-cols-2 gap-2">
          <button type="button" class="btn btn-ghost !py-2.5 text-xs" :disabled="imageBusy" @click="fileInput?.click()">
            <ImagePlus class="size-4" />{{ t('aiUploadPhoto') }}
          </button>
          <button type="button" class="btn btn-ghost !py-2.5 text-xs" :disabled="imageBusy" @click="cameraInput?.click()">
            <Camera class="size-4" />{{ t('aiTakePhoto') }}
          </button>
        </div>
        <p class="mt-2 text-[11px] leading-relaxed text-white/40">{{ t('aiPhotoHint') }}</p>
      </section>

      <!-- Description -->
      <section>
        <label class="label" for="ai-description">{{ t('aiDescriptionLabel') }}</label>
        <textarea
          id="ai-description"
          v-model="description"
          class="field min-h-[88px] resize-y leading-relaxed"
          rows="3"
          :maxlength="MAX_DESCRIPTION"
          :placeholder="t('aiDescriptionPlaceholder')"
        />
        <p class="num mt-1 text-right text-[10px] text-white/35">{{ description.length }} / {{ MAX_DESCRIPTION }}</p>
      </section>

      <!-- Tags -->
      <section>
        <div class="mb-2 flex items-center justify-between gap-2">
          <p class="label !mb-0">{{ t('aiTagsLabel') }}</p>
          <span v-if="tags.length" class="num text-[11px] text-white/40">{{ t('aiTagsSelected', { n: tags.length }) }}</span>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="preset in PRESET_TAGS"
            :key="preset.value"
            type="button"
            class="chip"
            :class="isPresetActive(preset.value) ? 'chip-on' : ''"
            :aria-pressed="isPresetActive(preset.value)"
            @click="togglePreset(preset.value)"
          >
            {{ t(preset.key) }}
            <X v-if="isPresetActive(preset.value)" class="size-3" />
          </button>
        </div>
        <div v-if="customSelectedTags.length" class="mt-2 flex flex-wrap gap-1.5">
          <button
            v-for="tag in customSelectedTags"
            :key="tag"
            type="button"
            class="chip chip-on"
            :aria-label="t('aiTagRemove', { tag })"
            @click="removeTag(tag)"
          >
            {{ tag }}<X class="size-3" />
          </button>
        </div>
        <div class="mt-2 flex gap-2">
          <input
            v-model="customTag"
            class="field min-w-0 flex-1 !py-2 text-sm"
            type="text"
            maxlength="40"
            :placeholder="t('aiTagInputPlaceholder')"
            enterkeyhint="done"
            @keydown="onTagKeydown"
          >
          <button type="button" class="btn btn-ghost !px-3 !py-2 text-xs" :disabled="!customTag.trim() || tags.length >= MAX_TAGS" @click="addCustomTag">
            <Plus class="size-3.5" />{{ t('aiTagAdd') }}
          </button>
        </div>
        <p class="mt-1.5 text-[11px] leading-relaxed text-white/40">{{ t('aiTagsHint') }}</p>
      </section>

      <!-- Meal/date -->
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div class="min-w-0">
          <label class="label" for="ai-meal">{{ t('meal') }}</label>
          <select id="ai-meal" v-model="meal" class="field w-full min-w-0 max-w-full box-border appearance-none">
            <option v-for="m in MEALS" :key="m" :value="m">{{ mealLabel(m) }}</option>
          </select>
        </div>
        <div class="min-w-0">
          <label class="label" for="ai-date">{{ t('date') }}</label>
          <input
            id="ai-date"
            v-model="date"
            class="field w-full min-w-0 max-w-full appearance-none box-border"
            type="date"
            :max="today"
            @change="onDateChange"
          >
        </div>
      </div>

      <div class="flex items-center justify-between gap-2">
        <p class="num text-[11px] text-white/45" data-testid="ai-usage">
          <template v-if="usageLoading">{{ t('aiUsageLoading') }}</template>
          <template v-else-if="usage">{{ usageText }}</template>
        </p>
      </div>

      <div
        v-if="error"
        class="flex items-start gap-2 rounded-xl border border-[rgba(255,138,122,0.3)] bg-[rgba(255,138,122,0.1)] px-3 py-2.5 text-sm text-[#ffc4b8]"
        role="alert"
      >
        <span class="min-w-0">{{ error }}</span>
      </div>

      <div>
        <button
          type="button"
          class="btn btn-primary w-full py-3"
          :disabled="!canAnalyze"
          :aria-busy="analyzing"
          @click="analyze"
        >
          <LoaderCircle v-if="analyzing" class="size-4 animate-spin" />
          <Sparkles v-else class="size-4" />
          {{ analyzing ? t('aiAnalyzingButton') : t('aiAnalyzeButton') }}
        </button>
        <p class="mt-2 min-h-[16px] text-center text-[11px] leading-relaxed text-white/40" role="status">
          {{ analyzing ? t('aiLoadingHint') : '' }}
        </p>
      </div>
    </div>

    <!-- REVIEW STEP -->
    <div v-else class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="chip !cursor-default" :class="confidenceClass">
          {{ t('aiConfidenceLabel') }}: {{ confidenceLabel }}
        </span>
        <span class="num text-xs text-white/45">{{ mealLabel(meal) }} · {{ formatDate(date) }}</span>
      </div>

      <section class="glass-soft space-y-3 p-4">
        <div>
          <label class="label" for="ai-name">{{ t('aiDishName') }}</label>
          <input
            id="ai-name"
            v-model="draft.name"
            class="field font-medium"
            type="text"
            maxlength="120"
            :placeholder="t('aiEditNamePlaceholder')"
          >
        </div>

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div class="min-w-0">
            <label class="label" for="ai-review-meal">{{ t('meal') }}</label>
            <select id="ai-review-meal" v-model="meal" class="field w-full min-w-0 max-w-full box-border appearance-none">
              <option v-for="m in MEALS" :key="m" :value="m">{{ mealLabel(m) }}</option>
            </select>
          </div>
          <div class="min-w-0">
            <label class="label" for="ai-review-date">{{ t('date') }}</label>
            <input
              id="ai-review-date"
              v-model="date"
              class="field w-full min-w-0 max-w-full appearance-none box-border"
              type="date"
              :max="today"
              @change="onDateChange"
            >
          </div>
        </div>

        <div>
          <label class="label" for="ai-grams">{{ t('aiTotalGrams') }}</label>
          <input
            id="ai-grams"
            v-model.number="draft.totalAmountG"
            class="field num"
            type="number"
            inputmode="decimal"
            min="0"
            step="1"
          >
        </div>

        <div class="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <div v-for="field in nutrientRows" :key="field.key">
            <label class="label" :for="`ai-nutrient-${field.key}`">
              {{ field.label }} <span class="normal-case tracking-normal text-white/35">({{ field.unit }})</span>
            </label>
            <input
              :id="`ai-nutrient-${field.key}`"
              v-model.number="draft.totals[field.key]"
              class="field num !py-2 text-sm"
              type="number"
              inputmode="decimal"
              min="0"
              step="any"
            >
          </div>
        </div>
      </section>

      <!-- Portion multiplier -->
      <section class="glass-soft p-3.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="label !mb-0">{{ t('aiPortionMultiplier') }}</span>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="m in [0.5, 1, 1.5, 2]"
              :key="m"
              type="button"
              class="chip num"
              :class="multiplier === m ? 'chip-on' : ''"
              :aria-pressed="multiplier === m"
              @click="applyMultiplier(m)"
            >{{ m }}×</button>
            <button
              v-if="multiplier !== 1"
              type="button"
              class="chip"
              @click="resetMultiplier"
            >{{ t('aiPortionReset') }}</button>
          </div>
        </div>
      </section>

      <!-- Item breakdown -->
      <section v-if="draft.items.length" class="glass-soft overflow-hidden">
        <button
          type="button"
          class="flex w-full items-center justify-between gap-2 px-4 py-3 text-left"
          :aria-expanded="showItems"
          @click="showItems = !showItems"
        >
          <span class="flex items-center gap-2 text-sm font-medium">
            <UtensilsCrossed class="size-4 text-[var(--accent)]" />
            {{ t('aiItemBreakdown') }}
            <span class="num text-xs text-white/40">({{ draft.items.length }})</span>
          </span>
          <span class="num flex items-center gap-1.5 text-[11px] text-white/45">
            {{ showItems ? t('aiHideItems') : t('aiShowItems') }}
            <ChevronDown class="size-4 transition-transform" :class="showItems ? 'rotate-180' : ''" />
          </span>
        </button>
        <div v-if="showItems" class="space-y-3 border-t border-white/10 px-4 py-3">
          <div v-for="(item, index) in draft.items" :key="index">
            <div class="flex items-baseline justify-between gap-2">
              <p class="min-w-0 truncate text-sm font-medium">{{ item.name }}</p>
              <p class="num shrink-0 text-xs font-semibold">{{ formatNumber(item.calories) }} {{ t('kcal') }}</p>
            </div>
            <p class="num mt-0.5 text-[11px] text-white/45">
              {{ t('aiItemQuantity', { qty: formatNumber(item.quantity, 2), unit: item.unit, g: formatNumber(item.amountG, 1) }) }}
            </p>
            <p class="num mt-0.5 text-[10.5px] text-white/35">
              {{ t('proteinShort') }} {{ formatNumber(item.protein, 1) }} g ·
              {{ t('carbsShort') }} {{ formatNumber(item.carbs, 1) }} g ·
              {{ t('fatShort') }} {{ formatNumber(item.fat, 1) }} g ·
              {{ t('sugar') }} {{ formatNumber(item.sugar, 1) }} g ·
              {{ t('sodium') }} {{ formatNumber(item.sodium) }} {{ t('mg') }}
            </p>
          </div>
        </div>
      </section>

      <!-- Assumptions -->
      <section v-if="draft.assumptions.length" class="glass-soft p-4">
        <p class="label">{{ t('aiAssumptions') }}</p>
        <ul class="list-disc space-y-1 pl-4 text-xs leading-relaxed text-white/60">
          <li v-for="(assumption, index) in draft.assumptions" :key="index">{{ assumption }}</li>
        </ul>
      </section>

      <!-- Goal note -->
      <section
        v-if="draft.goalNote"
        class="rounded-2xl border border-[rgba(201,247,126,0.25)] bg-[rgba(201,247,126,0.08)] px-4 py-3"
      >
        <p class="label !mb-1">{{ t('aiGoalNote') }}</p>
        <p class="text-xs leading-relaxed text-white/70">{{ draft.goalNote }}</p>
      </section>

      <!-- Save to My Foods -->
      <label class="glass-soft flex cursor-pointer items-start gap-3 p-3.5">
        <input v-model="saveToMyFoods" type="checkbox" class="mt-0.5 size-4 shrink-0 accent-[var(--accent)]">
        <span class="min-w-0">
          <span class="block text-sm font-medium">{{ t('aiSaveToMyFoods') }}</span>
          <span class="mt-0.5 block text-[11px] leading-relaxed text-white/45">{{ t('aiSaveToMyFoodsHint') }}</span>
        </span>
      </label>

      <div
        v-if="error"
        class="flex items-start gap-2 rounded-xl border border-[rgba(255,138,122,0.3)] bg-[rgba(255,138,122,0.1)] px-3 py-2.5 text-sm text-[#ffc4b8]"
        role="alert"
      >
        <span class="min-w-0">{{ error }}</span>
      </div>

      <div class="space-y-2">
        <button type="button" class="btn btn-primary w-full py-3" :disabled="saving" @click="saveToDiary">
          <LoaderCircle v-if="saving" class="size-4 animate-spin" />
          <Plus v-else class="size-4" />
          {{ saving ? t('aiSaving') : t('aiSaveToDiary') }}
        </button>
        <div class="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
          <button type="button" class="btn btn-ghost min-w-0 px-3 !py-2.5 text-xs" :disabled="saving" @click="editInputs">
            <ArrowLeft class="size-3.5 shrink-0" /><span class="min-w-0 truncate">{{ t('aiEditInputs') }}</span>
          </button>
          <button type="button" class="btn btn-ghost min-w-0 px-3 !py-2.5 text-xs" :disabled="saving" @click="discard">
            <Trash2 class="size-3.5 shrink-0" /><span class="min-w-0 truncate">{{ t('aiDiscard') }}</span>
          </button>
        </div>
      </div>
    </div>
  </Sheet>
</template>
