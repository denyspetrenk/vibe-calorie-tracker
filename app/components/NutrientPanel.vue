<script setup lang="ts">
import { Leaf } from '@lucide/vue'
import {
  NUTRIENT_MAP, KEY_NUTRIENT_LIMITS, nutrientLimitProgress,
} from '~~/shared/nutrients'

const props = defineProps<{
  totals: Record<string, number>
  fiberTarget?: number
  highlight?: 'sugar' | 'sodium' | null
}>()

const emit = defineEmits<{ highlight: [key: 'sugar' | 'sodium'] }>()

const { t, formatNumber } = useI18n()

const sugarLimit = KEY_NUTRIENT_LIMITS.sugar
const sodiumLimit = KEY_NUTRIENT_LIMITS.sodium
const fiberGoal = computed(() => (props.fiberTarget && props.fiberTarget > 0 ? props.fiberTarget : NUTRIENT_MAP.fiber!.dv))

const LIMIT_STYLES = {
  normal: {
    container: 'border-white/[0.07] bg-white/[0.03]',
    color: '#b8d4c2',
  },
  warning: {
    container: 'border-[rgba(255,211,138,0.45)] bg-[rgba(255,211,138,0.1)]',
    color: '#ffd38a',
  },
  exceeded: {
    container: 'border-[rgba(255,159,138,0.5)] bg-[rgba(255,159,138,0.12)]',
    color: '#ff9f8a',
  },
} as const

function limitRow(key: 'sugar' | 'sodium') {
  const value = Number(props.totals[key]) || 0
  const limit = key === 'sugar' ? sugarLimit : sodiumLimit
  const { pct, status } = nutrientLimitProgress(value, limit)
  const style = LIMIT_STYLES[status]
  const label = key === 'sugar' ? t('sugar') : t('sodiumSalt')
  const valueText = key === 'sugar'
    ? `${formatNumber(value, 1)} ${t('gramsShort')}`
    : `${formatNumber(value)} ${t('mg')}${value > 0 ? ` · ${t('saltApprox', { n: formatNumber((value * 2.5) / 1000, 1) })}` : ''}`
  const goalText = key === 'sugar'
    ? `${t('dailyLimit')}: ${formatNumber(limit)} ${t('gramsShort')}`
    : `${t('dailyLimit')}: ${formatNumber(limit)} ${t('mg')}`
  const alertKey = key === 'sugar'
    ? (status === 'exceeded' ? 'sugarLimitExceeded' : 'sugarLimitApproaching')
    : (status === 'exceeded' ? 'sodiumLimitExceeded' : 'sodiumLimitApproaching')
  return {
    key,
    label,
    pct,
    width: `${Math.min(100, Math.max(0, pct))}%`,
    color: style.color,
    container: style.container,
    valueText,
    goalText,
    status,
    clickable: true,
    alertText: status === 'normal' ? '' : t(alertKey, { pct }),
  }
}

const fiberRow = computed(() => {
  const value = Number(props.totals.fiber) || 0
  const goal = fiberGoal.value
  const pctRaw = goal > 0 ? (value / goal) * 100 : 0
  const pct = Math.round(pctRaw)
  const color = pctRaw >= 100 ? '#c9f77e' : pctRaw >= 50 ? '#8fe3c4' : '#b8d4c2'
  return {
    key: 'fiber' as const,
    label: t('fiber'),
    pct,
    width: `${Math.min(100, Math.max(0, pct))}%`,
    color,
    container: pctRaw >= 100
      ? 'border-[rgba(201,247,126,0.4)] bg-[rgba(201,247,126,0.08)]'
      : 'border-white/[0.07] bg-white/[0.03]',
    valueText: `${formatNumber(value, 1)} ${t('gramsShort')}`,
    goalText: `${t('dailyTarget')}: ${formatNumber(goal)} ${t('gramsShort')}`,
    status: 'normal' as const,
    clickable: false,
    alertText: '',
  }
})

const rows = computed(() => [limitRow('sugar'), limitRow('sodium'), fiberRow.value])

function onRowClick(row: { key: string }) {
  if (row.key === 'sugar' || row.key === 'sodium') emit('highlight', row.key)
}
</script>

<template>
  <section class="glass min-w-0 p-5 sm:p-6">
    <div class="flex items-start gap-2.5">
      <span class="flex size-9 shrink-0 items-center justify-center rounded-2xl bg-[rgba(143,227,196,0.14)] text-[#8fe3c4]">
        <Leaf class="size-[18px]" />
      </span>
      <div class="min-w-0 flex-1">
        <h2 class="text-[15px] font-semibold">{{ t('nutrients') }}</h2>
        <p class="text-xs text-white/50">{{ t('nutrientsSubtitle') }}</p>
      </div>
    </div>

    <div class="mt-4 space-y-2.5">
      <button
        v-for="row in rows"
        :key="row.key"
        type="button"
        class="w-full rounded-xl border px-3.5 py-2.5 text-left transition-colors"
        :class="[
          row.container,
          row.clickable ? 'cursor-pointer hover:border-white/20' : 'cursor-default',
          props.highlight === row.key ? 'ring-1 ring-[rgba(255,211,138,0.5)]' : '',
        ]"
        :aria-pressed="row.clickable ? props.highlight === row.key : undefined"
        @click="onRowClick(row)"
      >
        <div class="flex items-center justify-between gap-2">
          <div class="flex min-w-0 items-center gap-2">
            <span class="size-1.5 shrink-0 rounded-full" :style="{ background: row.color }" />
            <span class="truncate text-[13px] font-medium text-white/85">{{ row.label }}</span>
          </div>
          <span class="num shrink-0 text-xs font-semibold" :style="{ color: row.color }">{{ row.pct }}%</span>
        </div>
        <div class="mt-1 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-[11px] text-white/50">
          <span class="num">{{ row.valueText }}</span>
          <span class="num">{{ row.goalText }}</span>
        </div>
        <div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
          <div class="h-full rounded-full" :style="{ width: row.width, background: row.color }" />
        </div>
        <!-- Warning text is desktop-only; phones get the single top banner. -->
        <p v-if="row.alertText" class="mt-1.5 hidden text-[11px] font-medium lg:block" :style="{ color: row.color }">
          {{ row.alertText }}
        </p>
        <p
          v-if="row.key === 'sugar' && row.status !== 'normal'"
          class="mt-1 hidden text-[10.5px] leading-relaxed text-white/45 lg:block"
        >{{ t('sugarNaturalNote') }}</p>
      </button>
    </div>
  </section>
</template>
