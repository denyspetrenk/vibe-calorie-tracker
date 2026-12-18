<script setup lang="ts">
import { Plus, Copy, Info } from '@lucide/vue'
import type { Targets } from '~~/shared/types'

const props = defineProps<{
  totals: Record<string, number>
  targets: Targets
  burned: number
  usingImported: boolean
  isToday: boolean
}>()

defineEmits<{ add: []; copyYesterday: [] }>()

const { t, formatNumber } = useI18n()

const eaten = computed(() => Math.round(props.totals.calories || 0))
const remaining = computed(() => props.targets.calories + props.burned - eaten.value)
const pct = computed(() => (props.targets.calories > 0 ? Math.round((eaten.value / props.targets.calories) * 100) : 0))
const over = computed(() => remaining.value < 0)
const ringColor = computed(() => (over.value ? '#ff9f8a' : '#c9f77e'))

const macros = computed(() => [
  { key: 'protein', label: t('protein'), value: props.totals.protein || 0, target: props.targets.protein, color: '#c9f77e' },
  { key: 'carbs', label: t('carbs'), value: props.totals.carbs || 0, target: props.targets.carbs, color: '#9fd8ff' },
  { key: 'fat', label: t('fat'), value: props.totals.fat || 0, target: props.targets.fat, color: '#ff9f8a' },
])

function macroPct(value: number, target: number) {
  return target > 0 ? Math.round((value / target) * 100) : 0
}
</script>

<template>
  <section class="glass p-5 sm:p-6">
    <div class="flex items-start justify-between gap-3">
      <div>
        <p class="label mb-1">{{ props.isToday ? t('summaryTitle') : t('summaryTitleOther') }}</p>
        <p class="num text-sm text-white/55">
          {{ formatNumber(eaten) }} / {{ formatNumber(props.targets.calories) }} {{ t('kcal') }}
        </p>
      </div>
      <span
        class="chip num shrink-0"
        :class="over ? '!border-[rgba(255,159,138,0.45)] !text-[#ffb4a6]' : 'active'"
      >{{ pct }}%</span>
    </div>

    <div class="mt-5 flex items-center gap-5">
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
            <span class="size-2 rounded-full bg-[#ff9f8a]" />{{ t('burned') }}
          </span>
          <span class="num text-right text-[15px] font-semibold">{{ formatNumber(props.burned) }} <span class="text-[11px] font-normal text-white/45">{{ t('kcal') }}</span></span>
        </div>
        <div class="flex items-baseline justify-between gap-2">
          <span class="flex items-center gap-2 text-sm text-white/65">
            <span class="size-2 rounded-full bg-[#9fd8ff]" />{{ t('baseTarget') }}
          </span>
          <span class="num text-right text-[15px] font-semibold">{{ formatNumber(props.targets.calories) }} <span class="text-[11px] font-normal text-white/45">{{ t('kcal') }}</span></span>
        </div>
      </div>
    </div>

    <div class="mt-6 space-y-3.5">
      <div v-for="m in macros" :key="m.key">
        <div class="mb-1.5 flex items-baseline justify-between gap-2 text-[13px]">
          <span class="font-medium text-white/80">{{ m.label }}</span>
          <span class="num text-white/50">
            <span class="font-semibold text-white/85">{{ formatNumber(m.value, 1) }}</span> / {{ formatNumber(m.target) }} {{ t('gramsShort') }}
            <span class="ml-1.5 text-[11px]" :class="macroPct(m.value, m.target) > 100 ? 'text-[#ffb4a6]' : 'text-white/40'">{{ macroPct(m.value, m.target) }}%</span>
          </span>
        </div>
        <div class="h-2 overflow-hidden rounded-full bg-white/[0.08]">
          <div
            class="h-full rounded-full transition-[width] duration-500 ease-out"
            :style="{ width: `${Math.min(100, macroPct(m.value, m.target))}%`, background: `linear-gradient(90deg, ${m.color}aa, ${m.color})`, boxShadow: `0 0 12px ${m.color}55` }"
          />
        </div>
      </div>
    </div>

    <p v-if="props.usingImported" class="mt-4 flex items-start gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-3 py-2.5 text-xs leading-relaxed text-white/55">
      <Info class="mt-0.5 size-3.5 shrink-0" />
      <span>{{ t('usingImported') }}</span>
    </p>

    <div class="mt-5 flex flex-wrap gap-2">
      <button type="button" class="btn btn-primary flex-1" @click="$emit('add')">
        <Plus class="size-4" />{{ t('addFood') }}
      </button>
      <button type="button" class="btn btn-ghost flex-1" @click="$emit('copyYesterday')">
        <Copy class="size-4" />{{ t('copyYesterday') }}
      </button>
    </div>
  </section>
</template>
