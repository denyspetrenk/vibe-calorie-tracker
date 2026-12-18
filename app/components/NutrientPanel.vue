<script setup lang="ts">
import { Leaf, ChevronDown } from '@lucide/vue'
import { VITAMINS, MINERALS, NUTRIENT_MAP, formatNutrientValue, nutrientLabel } from '~~/shared/nutrients'
import type { NutrientDef } from '~~/shared/nutrients'

const props = defineProps<{ totals: Record<string, number> }>()

const { t, locale } = useI18n()
const expanded = ref(true)
const initialized = ref(false)

const LIMIT_KEYS = new Set(['sodium', 'cholesterol', 'sugar', 'saturatedFat'])

const others = computed(() => ['fiber', 'sugar', 'saturatedFat', 'cholesterol', 'choline']
  .map((k) => NUTRIENT_MAP[k]).filter(Boolean) as NutrientDef[])

function cell(def: NutrientDef) {
  const value = props.totals[def.key] || 0
  const pctRaw = def.dv > 0 ? (value / def.dv) * 100 : 0
  const pct = Math.round(pctRaw)
  const limit = LIMIT_KEYS.has(def.key)
  let color = 'rgba(255,255,255,0.25)'
  if (value > 0) {
    if (limit) color = pctRaw >= 100 ? '#ff9f8a' : pctRaw >= 70 ? '#ffd38a' : '#9fd8ff'
    else color = pctRaw >= 100 ? '#c9f77e' : pctRaw >= 50 ? '#8fe3c4' : '#9fd8ff'
  }
  return {
    key: def.key,
    label: nutrientLabel(def, locale.value),
    value: formatNutrientValue(def, value),
    unit: def.unit === 'kcal' ? 'kcal' : def.unit,
    pct,
    width: `${Math.min(100, Math.max(0, pctRaw))}%`,
    color,
    hasValue: value > 0,
  }
}

const vitaminCells = computed(() => VITAMINS.map(cell))
const mineralCells = computed(() => MINERALS.map(cell))
const otherCells = computed(() => others.value.map(cell))
</script>

<template>
  <section class="glass p-5 sm:p-6">
    <div class="flex items-start justify-between gap-3">
      <div class="flex items-center gap-2.5">
        <span class="flex size-9 items-center justify-center rounded-2xl bg-[rgba(143,227,196,0.14)] text-[#8fe3c4]">
          <Leaf class="size-[18px]" />
        </span>
        <div>
          <h2 class="text-[15px] font-semibold">{{ t('nutrients') }}</h2>
          <p class="text-xs text-white/45">{{ t('nutrientsSubtitle') }}</p>
        </div>
      </div>
      <button
        type="button"
        class="icon-btn size-8 shrink-0"
        :aria-label="expanded ? t('showFewerNutrients') : t('showAllNutrients')"
        @click="expanded = !expanded"
      >
        <ChevronDown class="size-4 transition-transform" :class="expanded ? 'rotate-180' : ''" />
      </button>
    </div>

    <div v-if="expanded" class="mt-5 space-y-5">
      <div>
        <h3 class="label !mb-2">{{ t('vitamins') }}</h3>
        <div class="grid grid-cols-2 gap-2">
          <div v-for="c in vitaminCells" :key="c.key" class="rounded-xl border border-white/[0.07] bg-white/[0.03] px-2.5 py-2">
            <div class="flex items-baseline justify-between gap-1.5">
              <span class="truncate text-[11px] leading-tight text-white/65">{{ c.label }}</span>
              <span class="num shrink-0 text-[11px] font-semibold" :style="{ color: c.hasValue ? c.color : 'rgba(255,255,255,0.3)' }">{{ c.pct }}%</span>
            </div>
            <p class="num mt-0.5 text-[10px] text-white/40">{{ c.value }} {{ c.unit }}</p>
            <div class="mt-1.5 h-1 overflow-hidden rounded-full bg-white/[0.07]">
              <div class="h-full rounded-full transition-[width] duration-500" :style="{ width: c.width, background: c.color }" />
            </div>
          </div>
        </div>
      </div>

      <div>
        <h3 class="label !mb-2">{{ t('minerals') }}</h3>
        <div class="grid grid-cols-2 gap-2">
          <div v-for="c in mineralCells" :key="c.key" class="rounded-xl border border-white/[0.07] bg-white/[0.03] px-2.5 py-2">
            <div class="flex items-baseline justify-between gap-1.5">
              <span class="truncate text-[11px] leading-tight text-white/65">{{ c.label }}</span>
              <span class="num shrink-0 text-[11px] font-semibold" :style="{ color: c.hasValue ? c.color : 'rgba(255,255,255,0.3)' }">{{ c.pct }}%</span>
            </div>
            <p class="num mt-0.5 text-[10px] text-white/40">{{ c.value }} {{ c.unit }}</p>
            <div class="mt-1.5 h-1 overflow-hidden rounded-full bg-white/[0.07]">
              <div class="h-full rounded-full transition-[width] duration-500" :style="{ width: c.width, background: c.color }" />
            </div>
          </div>
        </div>
      </div>

      <div>
        <h3 class="label !mb-2">{{ t('otherNutrients') }}</h3>
        <div class="grid grid-cols-2 gap-2">
          <div v-for="c in otherCells" :key="c.key" class="rounded-xl border border-white/[0.07] bg-white/[0.03] px-2.5 py-2">
            <div class="flex items-baseline justify-between gap-1.5">
              <span class="truncate text-[11px] leading-tight text-white/65">{{ c.label }}</span>
              <span class="num shrink-0 text-[11px] font-semibold" :style="{ color: c.hasValue ? c.color : 'rgba(255,255,255,0.3)' }">{{ c.pct }}%</span>
            </div>
            <p class="num mt-0.5 text-[10px] text-white/40">{{ c.value }} {{ c.unit }}</p>
            <div class="mt-1.5 h-1 overflow-hidden rounded-full bg-white/[0.07]">
              <div class="h-full rounded-full transition-[width] duration-500" :style="{ width: c.width, background: c.color }" />
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
