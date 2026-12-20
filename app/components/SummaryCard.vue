<script setup lang="ts">
import { Plus, Copy, Info, Sparkles, Bot, ChevronDown, Lightbulb } from '@lucide/vue'
import type { AiAdviceMode, CoachMeal, Targets } from '~~/shared/types'
import { COACH_MEALS } from '~~/shared/types'

const props = defineProps<{
  totals: Record<string, number>
  targets: Targets
  burned: number
  usingImported: boolean
  isToday: boolean
  isYesterday?: boolean
  hasEntries: boolean
}>()

const emit = defineEmits<{
  add: []
  copyYesterday: []
  ai: []
  coach: [payload: { mode: AiAdviceMode; meal: CoachMeal | null }]
}>()

const { t, formatNumber, mealLabel } = useI18n()

const coachOpen = ref(false)

const summaryLabel = computed(() => {
  if (props.isToday) return t('coachSummarizeToday')
  if (props.isYesterday) return t('coachSummarizeYesterday')
  return t('coachSummarizeDay')
})

function pickCoach(nextMode: AiAdviceMode, nextMeal: CoachMeal | null) {
  coachOpen.value = false
  emit('coach', { mode: nextMode, meal: nextMeal })
}

const eaten = computed(() => Math.round(props.totals.calories || 0))
const remaining = computed(() => props.targets.calories + props.burned - eaten.value)
const pct = computed(() => (props.targets.calories > 0 ? Math.round((eaten.value / props.targets.calories) * 100) : 0))
const over = computed(() => remaining.value < 0)
const ringColor = computed(() => (over.value ? '#a9c9a0' : '#c9f77e'))

const macros = computed(() => [
  { key: 'protein', label: t('protein'), value: props.totals.protein || 0, target: props.targets.protein, color: '#c9f77e' },
  { key: 'carbs', label: t('carbs'), value: props.totals.carbs || 0, target: props.targets.carbs, color: '#8fe3c4' },
  { key: 'fat', label: t('fat'), value: props.totals.fat || 0, target: props.targets.fat, color: '#a9c9a0' },
])

function macroPct(value: number, target: number) {
  return target > 0 ? Math.round((value / target) * 100) : 0
}
</script>

<template>
  <section class="glass min-w-0 p-5 sm:p-6">
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <p class="label mb-1">{{ props.isToday ? t('summaryTitle') : t('summaryTitleOther') }}</p>
        <p class="num text-sm text-white/55">
          {{ formatNumber(eaten) }} / {{ formatNumber(props.targets.calories) }} {{ t('kcal') }}
        </p>
      </div>
      <span
        class="chip num shrink-0"
        :class="over ? '!border-white/20 !text-white/70' : 'active'"
      >{{ pct }}%</span>
    </div>

    <div class="mt-5 flex min-w-0 items-center gap-4 sm:gap-5">
      <ProgressRing :value="eaten" :max="props.targets.calories" :size="148" :stroke="11" :color="ringColor">
        <span class="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/50">
          {{ over ? t('overTarget', { n: '' }).trim() : t('remaining') }}
        </span>
        <span class="num mt-1 font-serif text-[34px] leading-none text-white">{{ formatNumber(Math.abs(remaining)) }}</span>
        <span class="mt-0.5 text-[11px] text-white/45">{{ t('kcal') }}</span>
      </ProgressRing>

      <div class="min-w-0 flex-1 space-y-3">
        <div class="flex items-baseline justify-between gap-2">
          <span class="flex items-center gap-2 text-sm text-white/65">
            <span class="size-2 rounded-full bg-[var(--accent)]" />{{ t('eaten') }}
          </span>
          <span class="num text-right text-[15px] font-semibold">{{ formatNumber(eaten) }} <span class="text-[11px] font-normal text-white/45">{{ t('kcal') }}</span></span>
        </div>
        <div class="flex items-baseline justify-between gap-2">
          <span class="flex items-center gap-2 text-sm text-white/65">
            <span class="size-2 rounded-full bg-[#8fe3c4]" />{{ t('burned') }}
          </span>
          <span class="num text-right text-[15px] font-semibold">{{ formatNumber(props.burned) }} <span class="text-[11px] font-normal text-white/45">{{ t('kcal') }}</span></span>
        </div>
        <div class="flex items-baseline justify-between gap-2">
          <span class="flex items-center gap-2 text-sm text-white/65">
            <span class="size-2 rounded-full bg-[#a7b3aa]" />{{ t('baseTarget') }}
          </span>
          <span class="num text-right text-[15px] font-semibold">{{ formatNumber(props.targets.calories) }} <span class="text-[11px] font-normal text-white/45">{{ t('kcal') }}</span></span>
        </div>
      </div>
    </div>

    <div class="mt-6 space-y-3.5">
      <div v-for="m in macros" :key="m.key">
        <div class="mb-1.5 flex items-baseline justify-between gap-2 text-[13px]">
          <span class="font-medium text-white/80">{{ m.label }}</span>
          <span class="num text-white/55">
            <span class="font-semibold text-white/85">{{ formatNumber(m.value, 1) }}</span> / {{ formatNumber(m.target) }} {{ t('gramsShort') }}
            <span class="ml-1.5 text-[11px] text-white/55">{{ macroPct(m.value, m.target) }}%</span>
          </span>
        </div>
        <div class="h-2 overflow-hidden rounded-full bg-white/[0.08]">
          <div
            class="h-full rounded-full transition-[width] duration-500 ease-out"
            :style="{ width: `${Math.min(100, macroPct(m.value, m.target))}%`, background: `linear-gradient(90deg, ${m.color}aa, ${m.color})` }"
          />
        </div>
      </div>
    </div>

    <p v-if="props.usingImported" class="mt-4 flex items-start gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-3 py-2.5 text-xs leading-relaxed text-white/55">
      <Info class="mt-0.5 size-3.5 shrink-0" />
      <span>{{ t('usingImported') }}</span>
    </p>

    <!-- Desktop: AI sits directly next to Add food; standard Add stays subtle. -->
    <div class="mt-5 flex flex-wrap gap-2">
      <button type="button" class="btn btn-primary flex-1" @click="emit('ai')">
        <Sparkles class="size-4" />{{ t('aiBadge') }}
      </button>
      <button type="button" class="btn btn-ghost flex-1" @click="emit('add')">
        <Plus class="size-4" />{{ t('addFood') }}
      </button>
    </div>

    <!-- Copy is secondary, and even more demoted once the day already has entries. -->
    <button
      v-if="props.hasEntries"
      type="button"
      class="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-white/45 transition-colors hover:text-white/75"
      @click="emit('copyYesterday')"
    >
      <Copy class="size-3.5" />{{ t('copyYesterday') }}
    </button>
    <button v-else type="button" class="btn btn-ghost mt-2 w-full" @click="emit('copyYesterday')">
      <Copy class="size-4" />{{ t('copyYesterday') }}
    </button>

    <!-- Compact AI Coach submenu: meal ideas or an objective day summary. -->
    <div class="relative mt-3">
      <button
        type="button"
        class="btn btn-ghost w-full !py-2.5 text-sm"
        :aria-expanded="coachOpen"
        aria-haspopup="menu"
        data-testid="coach-trigger"
        @click="coachOpen = !coachOpen"
      >
        <Bot class="size-4 shrink-0" />
        <span class="min-w-0 truncate">{{ t('coachButton') }}</span>
        <ChevronDown class="ml-auto size-3.5 shrink-0 transition-transform" :class="coachOpen ? 'rotate-180' : ''" />
      </button>

      <div
        v-if="coachOpen"
        class="fixed inset-0 z-30 cursor-default"
        aria-hidden="true"
        @click="coachOpen = false"
      />

      <Transition name="sheet-fade">
        <div
          v-if="coachOpen"
          class="absolute inset-x-0 top-full z-40 mt-2 min-w-0 rounded-2xl border border-[rgba(148,180,161,0.24)] bg-[var(--slate-surface)] p-3 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.9)]"
          role="menu"
          data-testid="coach-menu"
        >
          <p class="label !mb-2">{{ t('coachSuggestMeal') }}</p>
          <div class="grid grid-cols-2 gap-1.5">
            <button
              v-for="m in COACH_MEALS"
              :key="m"
              type="button"
              role="menuitem"
              class="chip min-w-0 justify-center !py-2"
              :data-testid="`coach-meal-${m}`"
              @click="pickCoach('meal_suggestion', m)"
            >{{ mealLabel(m) }}</button>
          </div>
          <div class="my-2.5 h-px bg-white/10" />
          <button
            type="button"
            role="menuitem"
            class="chip w-full min-w-0 justify-center !py-2"
            data-testid="coach-summary"
            @click="pickCoach('day_summary', null)"
          >
            <Lightbulb class="size-3.5 shrink-0" />
            <span class="min-w-0 truncate">{{ summaryLabel }}</span>
          </button>
        </div>
      </Transition>
    </div>
  </section>
</template>
