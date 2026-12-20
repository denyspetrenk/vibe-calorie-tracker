<script setup lang="ts">
import {
  Sparkles, RefreshCw, Save, Copy, X, LoaderCircle, Check, Bot, Lightbulb,
} from '@lucide/vue'
import type {
  AiAdviceMode, AiAdviceResponse, AiUsage, CoachMeal, DayNote,
} from '~~/shared/types'
import { COACH_MEALS } from '~~/shared/types'
import type { MessageKey } from '~/i18n/en'

const props = defineProps<{
  open: boolean
  date: string
  mode: AiAdviceMode
  meal: CoachMeal | null
}>()
const emit = defineEmits<{ close: []; saved: [] }>()

const { t, locale, formatDate, mealLabel } = useI18n()
const toast = useToast()
const today = useTodayKey()
const timezone = useAppTimezone()

const MAX_HINT = 300

const AI_ERROR_KEYS: Record<string, MessageKey> = {
  unauthorized: 'aiErrorUnauthorized',
  missing_api_key: 'aiErrorMissingKey',
  invalid_api_key: 'aiErrorInvalidKey',
  daily_limit: 'aiErrorDailyLimit',
  rate_limited: 'aiErrorRateLimited',
  overloaded: 'aiErrorOverloaded',
  timeout: 'coachErrorTimeout',
  blocked: 'coachErrorBlocked',
  future_date: 'aiFutureDateError',
  invalid_input: 'coachErrorInvalid',
  malformed_response: 'aiErrorMalformed',
  network: 'aiErrorNetwork',
  unknown: 'aiErrorUnknown',
}

const mode = ref<AiAdviceMode>('meal_suggestion')
const meal = ref<CoachMeal>('breakfast')
const hint = ref('')
const generating = ref(false)
const saving = ref(false)
const error = ref('')
const advice = ref<AiAdviceResponse | null>(null)
const usage = ref<AiUsage | null>(null)
const usageLoading = ref(false)
const savedNoteId = ref<number | null>(null)
const copied = ref(false)

const dateLabel = computed(() => formatDate(props.date, { weekday: 'long', month: 'long', day: 'numeric' }))

const usageText = computed(() => {
  const u = usage.value
  if (!u) return ''
  return u.limit > 0
    ? t('aiUsageLabel', { used: u.used, limit: u.limit })
    : t('aiUsageUnlimited', { used: u.used })
})

const canGenerate = computed(() =>
  !generating.value
  && !saving.value
  && hint.value.length <= MAX_HINT
  && isValidISO(props.date)
  && !isFutureISO(props.date, new Date(), timezone),
)

function defaultMeal(): CoachMeal {
  const h = getCurrentHour(timezone)
  if (h < 11) return 'breakfast'
  if (h < 16) return 'lunch'
  if (h < 21) return 'dinner'
  return 'snacks'
}

function resetResult() {
  advice.value = null
  error.value = ''
  savedNoteId.value = null
  copied.value = false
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
  if (!open) return
  mode.value = props.mode
  meal.value = props.meal ?? defaultMeal()
  hint.value = ''
  generating.value = false
  saving.value = false
  resetResult()
  loadUsage()
}, { immediate: true })

function setMode(next: AiAdviceMode) {
  if (mode.value === next) return
  mode.value = next
  resetResult()
}

function setMeal(next: CoachMeal) {
  if (meal.value === next) return
  meal.value = next
  resetResult()
}

function extractErrorCode(err: unknown): string {
  const e = err as any
  return String(e?.data?.data?.code || e?.data?.code || '')
}

function errorMessageFor(code: string, err: unknown): string {
  const key = AI_ERROR_KEYS[code]
  if (key) return t(key, { limit: usage.value?.limit ?? 0 })
  return apiErrorMessage(err, t('aiErrorUnknown'))
}

async function generate() {
  if (!canGenerate.value) return
  error.value = ''
  copied.value = false
  if (!isValidISO(props.date) || isFutureISO(props.date, new Date(), timezone)) {
    error.value = t('aiFutureDateError')
    return
  }
  generating.value = true
  try {
    const body: Record<string, unknown> = {
      date: props.date,
      mode: mode.value,
    }
    if (mode.value === 'meal_suggestion') body.meal = meal.value
    const trimmedHint = hint.value.trim()
    if (trimmedHint) body.hint = trimmedHint

    const res = await $fetch<AiAdviceResponse>('/api/ai/advice', { method: 'POST', body })
    advice.value = res
    usage.value = res.quota
    savedNoteId.value = null
  } catch (err) {
    const code = extractErrorCode(err)
    error.value = errorMessageFor(code, err)
    if (code === 'daily_limit') loadUsage()
  } finally {
    generating.value = false
  }
}

async function saveNote() {
  if (saving.value || !advice.value || savedNoteId.value) return
  error.value = ''
  saving.value = true
  try {
    const res = await $fetch<{ note: DayNote }>('/api/notes', {
      method: 'POST',
      body: {
        date: advice.value.date,
        kind: advice.value.mode,
        meal: advice.value.mode === 'meal_suggestion' ? advice.value.meal : null,
        title: advice.value.suggestedTitle,
        content: advice.value.advice,
      },
    })
    savedNoteId.value = res.note.id
    toast.success(t('coachSavedNote'))
    emit('saved')
  } catch (err) {
    error.value = apiErrorMessage(err, t('coachNoteSaveFailed'))
  } finally {
    saving.value = false
  }
}

async function copyAdvice() {
  const text = advice.value?.advice || ''
  if (!text) return
  error.value = ''
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
    } else {
      const el = document.createElement('textarea')
      el.value = text
      el.setAttribute('readonly', '')
      el.style.position = 'fixed'
      el.style.opacity = '0'
      document.body.appendChild(el)
      el.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(el)
      if (!ok) throw new Error('copy-failed')
    }
    copied.value = true
    toast.success(t('coachCopied'))
  } catch {
    error.value = t('coachCopyFailed')
  }
}
</script>

<template>
  <Sheet :open="open" :title="t('coachTitle')" :subtitle="t('coachSubtitle')" wide @close="emit('close')">
    <div class="space-y-4">
      <!-- Context: date & mode -->
      <section class="glass-soft min-w-0 p-4">
        <div class="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <p class="flex min-w-0 items-center gap-2 text-sm font-medium text-white/85">
            <Bot class="size-4 shrink-0 text-[var(--accent)]" />
            <span class="min-w-0 truncate">{{ dateLabel }}</span>
          </p>
          <span class="num text-[11px] text-white/40">{{ today === date ? t('today') : '' }}</span>
        </div>

        <div class="mt-3">
          <p class="label">{{ t('coachModeLabel') }}</p>
          <div class="flex flex-wrap gap-1.5">
            <button
              type="button"
              class="chip min-w-0"
              :class="mode === 'meal_suggestion' ? 'chip-on' : ''"
              :aria-pressed="mode === 'meal_suggestion'"
              @click="setMode('meal_suggestion')"
            >
              <Sparkles class="size-3.5 shrink-0" />{{ t('coachSuggestMeal') }}
            </button>
            <button
              type="button"
              class="chip min-w-0"
              :class="mode === 'day_summary' ? 'chip-on' : ''"
              :aria-pressed="mode === 'day_summary'"
              @click="setMode('day_summary')"
            >
              <Lightbulb class="size-3.5 shrink-0" />{{ t('coachModeSummary') }}
            </button>
          </div>
        </div>

        <div v-if="mode === 'meal_suggestion'" class="mt-3">
          <p class="label">{{ t('coachMealLabel') }}</p>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="m in COACH_MEALS"
              :key="m"
              type="button"
              class="chip min-w-0"
              :class="meal === m ? 'chip-on' : ''"
              :aria-pressed="meal === m"
              @click="setMeal(m)"
            >{{ mealLabel(m) }}</button>
          </div>
        </div>
      </section>

      <!-- Hint -->
      <section class="min-w-0">
        <label class="label" for="coach-hint">{{ t('coachHintLabel') }} <span class="normal-case tracking-normal text-white/35">({{ t('optional') }})</span></label>
        <textarea
          id="coach-hint"
          v-model="hint"
          class="field min-h-[76px] resize-y leading-relaxed"
          rows="2"
          :maxlength="MAX_HINT"
          :placeholder="t('coachHintPlaceholder')"
        />
        <div class="mt-1 flex items-center justify-between gap-2">
          <p class="min-w-0 text-[11px] leading-relaxed text-white/40">{{ t('coachHintHint', { max: MAX_HINT }) }}</p>
          <p class="num shrink-0 text-[10px] text-white/35">{{ hint.length }} / {{ MAX_HINT }}</p>
        </div>
      </section>

      <!-- Quota -->
      <p class="num flex min-w-0 items-center gap-1.5 text-[11px] text-white/45" data-testid="coach-usage">
        <span v-if="usageLoading">{{ t('aiUsageLoading') }}</span>
        <span v-else-if="usage">{{ usageText }}</span>
      </p>

      <!-- Error -->
      <div
        v-if="error"
        class="flex items-start gap-2 rounded-xl border border-[rgba(255,138,122,0.3)] bg-[rgba(255,138,122,0.1)] px-3 py-2.5 text-sm text-[#ffc4b8]"
        role="alert"
      >
        <span class="min-w-0 break-words">{{ error }}</span>
      </div>

      <!-- Generate (before a result exists) -->
      <div v-if="!advice">
        <button
          type="button"
          class="btn btn-primary w-full py-3"
          :disabled="!canGenerate"
          :aria-busy="generating"
          data-testid="coach-generate"
          @click="generate"
        >
          <LoaderCircle v-if="generating" class="size-4 animate-spin" />
          <Sparkles v-else class="size-4" />
          {{ generating ? t('coachGenerating') : t('coachGenerate') }}
        </button>
        <p class="mt-2 min-h-[16px] text-center text-[11px] leading-relaxed text-white/40" role="status">
          {{ generating ? t('coachGenerateHint') : '' }}
        </p>
      </div>

      <!-- Result -->
      <section v-else class="glass-soft min-w-0 space-y-3 p-4" data-testid="coach-result">
        <div class="flex min-w-0 items-start justify-between gap-2">
          <p class="label !mb-0">{{ t('coachResultLabel') }}</p>
          <span class="num min-w-0 text-right text-[11px] text-white/40">
            {{ t(advice.mode === 'meal_suggestion' ? 'coachModeMeal' : 'coachModeSummary') }}<template v-if="advice.meal"> · {{ mealLabel(advice.meal) }}</template>
          </span>
        </div>
        <p class="whitespace-pre-line break-words text-sm leading-relaxed text-white/85">{{ advice.advice }}</p>
        <p class="break-words text-[11px] leading-relaxed text-white/40">
          {{ t('coachNoteTitlePreview', { title: advice.suggestedTitle }) }}
        </p>
        <p
          v-if="savedNoteId"
          class="flex items-center gap-1.5 rounded-xl border border-[rgba(201,247,126,0.35)] bg-[rgba(201,247,126,0.1)] px-3 py-2 text-xs font-medium text-[var(--accent)]"
          role="status"
        >
          <Check class="size-3.5 shrink-0" />{{ t('coachSavedNote') }}
        </p>
      </section>
    </div>

    <template #footer>
      <div v-if="advice" class="space-y-2">
        <div class="grid min-w-0 grid-cols-1 gap-2 min-[440px]:grid-cols-2">
          <button
            type="button"
            class="btn btn-primary min-w-0 py-2.5 text-sm"
            :disabled="saving || generating || !!savedNoteId"
            data-testid="coach-save-note"
            @click="saveNote"
          >
            <LoaderCircle v-if="saving" class="size-4 shrink-0 animate-spin" />
            <Check v-else-if="savedNoteId" class="size-4 shrink-0" />
            <Save v-else class="size-4 shrink-0" />
            <span class="min-w-0 truncate">{{ savedNoteId ? t('coachSavedNote') : saving ? t('saving') : t('coachSaveNote') }}</span>
          </button>
          <button
            type="button"
            class="btn btn-ghost min-w-0 py-2.5 text-sm"
            :disabled="generating || saving"
            data-testid="coach-regenerate"
            @click="generate"
          >
            <LoaderCircle v-if="generating" class="size-4 shrink-0 animate-spin" />
            <RefreshCw v-else class="size-4 shrink-0" />
            <span class="min-w-0 truncate">{{ generating ? t('coachGenerating') : t('coachRegenerate') }}</span>
          </button>
        </div>
        <div class="grid min-w-0 grid-cols-2 gap-2">
          <button
            type="button"
            class="btn btn-ghost min-w-0 py-2.5 text-sm"
            :disabled="generating || saving"
            @click="copyAdvice"
          >
            <Check v-if="copied" class="size-4 shrink-0" />
            <Copy v-else class="size-4 shrink-0" />
            <span class="min-w-0 truncate">{{ copied ? t('coachCopied') : t('coachCopy') }}</span>
          </button>
          <button
            type="button"
            class="btn btn-ghost min-w-0 py-2.5 text-sm"
            :disabled="saving"
            @click="emit('close')"
          >
            <X class="size-4 shrink-0" />
            <span class="min-w-0 truncate">{{ t('close') }}</span>
          </button>
        </div>
      </div>
      <button
        v-else
        type="button"
        class="btn btn-ghost w-full py-2.5 text-sm"
        @click="emit('close')"
      >
        <X class="size-4 shrink-0" />{{ t('close') }}
      </button>
    </template>
  </Sheet>
</template>
