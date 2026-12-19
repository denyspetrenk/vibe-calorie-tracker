<script setup lang="ts">
import { Sunrise, Sun, Sunset, Cookie, Pill, Copy, Plus, ChevronRight, Sparkles } from '@lucide/vue'
import type { Entry, MealKey } from '~~/shared/types'
import { scaleNutrients, KEY_NUTRIENT_LIMITS } from '~~/shared/nutrients'

const props = defineProps<{
  meal: MealKey
  entries: Entry[]
  highlight?: 'sugar' | 'sodium' | null
}>()
const emit = defineEmits<{ add: []; copyYesterday: []; select: [entry: Entry]; ai: [] }>()

const { t, locale, formatNumber } = useI18n()

const config: Record<MealKey, { icon: any; color: string }> = {
  breakfast: { icon: Sunrise, color: '#c9f77e' },
  lunch: { icon: Sun, color: '#8fe3c4' },
  dinner: { icon: Sunset, color: '#a9c9a0' },
  snacks: { icon: Cookie, color: '#b9e3d0' },
  supplements: { icon: Pill, color: '#c7b3ff' },
}

const meta = computed(() => config[props.meal])
const title = computed(() => t(props.meal))
const copyLabel = computed(() => t('copyYesterdayMeal', { meal: title.value }))
const addLabel = computed(() => (props.meal === 'supplements' ? t('addSupplement') : t('addFirstFood')))

const rows = computed(() => props.entries.map((entry) => {
  const n = scaleNutrients(entry.per100, entry.amountG)
  const sugarPct = Math.round(((n.sugar || 0) / KEY_NUTRIENT_LIMITS.sugar) * 100)
  const sodiumPct = Math.round(((n.sodium || 0) / KEY_NUTRIENT_LIMITS.sodium) * 100)
  const badges: Array<{ key: 'sugar' | 'sodium'; label: string; cls: string }> = []
  if (sugarPct >= 25) {
    badges.push({
      key: 'sugar',
      label: `${t('sugar')} ${sugarPct}%`,
      cls: 'border-[rgba(255,211,138,0.4)] bg-[rgba(255,211,138,0.12)] text-[#ffd38a]',
    })
  }
  if (sodiumPct >= 25) {
    badges.push({
      key: 'sodium',
      label: `${t('sodium')} ${sodiumPct}%`,
      cls: 'border-[rgba(255,159,138,0.4)] bg-[rgba(255,159,138,0.12)] text-[#ffb4a6]',
    })
  }
  return { entry, n, sugarPct, sodiumPct, badges }
}))

const totalKcal = computed(() => rows.value.reduce((a, r) => a + (r.n.calories || 0), 0))
const totalProtein = computed(() => rows.value.reduce((a, r) => a + (r.n.protein || 0), 0))
const totalCarbs = computed(() => rows.value.reduce((a, r) => a + (r.n.carbs || 0), 0))
const totalFat = computed(() => rows.value.reduce((a, r) => a + (r.n.fat || 0), 0))

function rowHighlight(row: { sugarPct: number; sodiumPct: number }) {
  if (props.highlight === 'sugar' && row.sugarPct >= 25) {
    return 'bg-[rgba(255,211,138,0.08)] ring-1 ring-[rgba(255,211,138,0.35)]'
  }
  if (props.highlight === 'sodium' && row.sodiumPct >= 25) {
    return 'bg-[rgba(255,159,138,0.08)] ring-1 ring-[rgba(255,159,138,0.35)]'
  }
  return ''
}
</script>

<template>
  <section class="glass min-w-0 overflow-hidden">
    <div class="flex min-w-0 items-center gap-3 px-4 py-3.5 sm:px-5">
      <span
        class="flex size-9 shrink-0 items-center justify-center rounded-2xl"
        :style="{ background: `${meta.color}1f`, color: meta.color }"
      >
        <component :is="meta.icon" class="size-[18px]" />
      </span>
      <div class="min-w-0 flex-1">
        <h2 class="text-[15px] font-semibold">{{ title }}</h2>
        <p class="num text-xs text-white/50">
          <template v-if="entries.length">
            {{ formatNumber(totalKcal) }} {{ t('kcal') }}
            <span class="mx-1 opacity-40">·</span>
            {{ t('proteinShort') }} {{ formatNumber(totalProtein) }}
            <span class="mx-1 opacity-30">/</span>
            {{ t('carbsShort') }} {{ formatNumber(totalCarbs) }}
            <span class="mx-1 opacity-30">/</span>
            {{ t('fatShort') }} {{ formatNumber(totalFat) }}
          </template>
          <template v-else>{{ t('noEntries') }}</template>
        </p>
      </div>

      <!-- Compact pair on non-empty meals: AI first, then Add. -->
      <div v-if="entries.length" class="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          class="flex size-9 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--on-accent)]"
          :aria-label="t('aiOpen')"
          :title="t('aiOpen')"
          @click="emit('ai')"
        >
          <Sparkles class="size-[17px]" :stroke-width="2.2" />
        </button>
        <button
          type="button"
          class="flex size-9 items-center justify-center rounded-full border border-white/12 bg-white/[0.06] text-white/80 transition-colors hover:bg-white/[0.11]"
          :aria-label="t('addToMeal', { meal: title })"
          :title="t('addToMeal', { meal: title })"
          @click="emit('add')"
        >
          <Plus class="size-[18px]" :stroke-width="2.4" />
        </button>
      </div>
    </div>

    <div v-if="rows.length" class="px-2 pb-2 sm:px-3 sm:pb-3">
      <button
        v-for="row in rows"
        :key="row.entry.id"
        type="button"
        class="group flex w-full min-w-0 items-center gap-2 rounded-2xl px-2.5 py-2.5 text-left transition-colors hover:bg-white/[0.055] active:bg-white/[0.08] sm:px-3"
        :class="rowHighlight(row)"
        @click="emit('select', row.entry)"
      >
        <div class="min-w-0 flex-1">
          <p class="line-clamp-2 break-words text-[15px] font-medium leading-snug text-white/95">{{ row.entry.name }}</p>
          <p class="num mt-0.5 text-xs text-white/55">
            {{ formatQuantity(row.entry.quantity) }} {{ unitLabel(row.entry.unit, locale) }}
            <span class="mx-1 opacity-40">·</span>
            {{ formatNumber(row.n.calories || 0) }} {{ t('kcal') }}
          </p>
          <div v-if="row.badges.length" class="mt-1.5 flex flex-wrap gap-1">
            <span
              v-for="badge in row.badges"
              :key="badge.key"
              class="rounded-full border px-1.5 py-0.5 text-[10px] font-semibold leading-none"
              :class="badge.cls"
            >{{ badge.label }}</span>
          </div>
          <div class="num mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10.5px] text-white/60">
            <span><i class="mr-1 inline-block size-1.5 rounded-full bg-[#c9f77e] align-middle" />{{ t('proteinShort') }} {{ formatNumber(row.n.protein || 0, 1) }} {{ t('gramsShort') }}</span>
            <span><i class="mr-1 inline-block size-1.5 rounded-full bg-[#8fe3c4] align-middle" />{{ t('carbsShort') }} {{ formatNumber(row.n.carbs || 0, 1) }} {{ t('gramsShort') }}</span>
            <span><i class="mr-1 inline-block size-1.5 rounded-full bg-[#a9c9a0] align-middle" />{{ t('fatShort') }} {{ formatNumber(row.n.fat || 0, 1) }} {{ t('gramsShort') }}</span>
            <span><i class="mr-1 inline-block size-1.5 rounded-full bg-[#b8d4c2] align-middle" />{{ t('fiber') }} {{ formatNumber(row.n.fiber || 0, 1) }} {{ t('gramsShort') }}</span>
          </div>
        </div>
        <ChevronRight class="size-4 shrink-0 text-white/45 transition group-hover:text-white/70" />
      </button>
    </div>

    <div v-else class="px-4 pb-4 sm:px-5">
      <div class="rounded-2xl border border-dashed border-white/12 bg-black/10 px-3.5 py-3">
        <p class="text-xs leading-relaxed text-white/50">{{ t('emptyMealHint') }}</p>
        <div class="mt-2.5 flex flex-wrap items-center gap-2">
          <button type="button" class="chip chip-on" @click="emit('ai')">
            <Sparkles class="size-3.5" />{{ t('aiBadge') }}
          </button>
          <button type="button" class="chip" @click="emit('add')">
            <Plus class="size-3.5" />{{ addLabel }}
          </button>
          <button
            type="button"
            class="inline-flex min-w-0 items-center gap-1 text-[11px] font-medium text-white/45 transition-colors hover:text-white/75"
            @click="emit('copyYesterday')"
          >
            <Copy class="size-3 shrink-0" />
            <span class="break-words text-left">{{ copyLabel }}</span>
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
