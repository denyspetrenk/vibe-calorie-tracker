<script setup lang="ts">
import { Sunrise, Sun, Sunset, Cookie, Pill, Copy, Plus, ChevronRight } from '@lucide/vue'
import type { Entry, MealKey } from '~~/shared/types'
import { scaleNutrients } from '~~/shared/nutrients'

const props = defineProps<{ meal: MealKey; entries: Entry[] }>()
const emit = defineEmits<{ add: []; copyYesterday: []; select: [entry: Entry] }>()

const { t, locale, formatNumber } = useI18n()

const config: Record<MealKey, { icon: any; color: string }> = {
  breakfast: { icon: Sunrise, color: '#ffd38a' },
  lunch: { icon: Sun, color: '#c9f77e' },
  dinner: { icon: Sunset, color: '#9fd8ff' },
  snacks: { icon: Cookie, color: '#ffb3a0' },
  supplements: { icon: Pill, color: '#c7b3ff' },
}

const meta = computed(() => config[props.meal])
const title = computed(() => t(props.meal))
const copyLabel = computed(() => t('copyYesterdayMeal', { meal: title.value }))

const rows = computed(() => props.entries.map((entry) => ({
  entry,
  n: scaleNutrients(entry.per100, entry.amountG),
})))

const totalKcal = computed(() => rows.value.reduce((a, r) => a + (r.n.calories || 0), 0))
</script>

<template>
  <section class="glass overflow-hidden">
    <div class="flex items-center gap-3 px-4 py-3.5 sm:px-5">
      <span
        class="flex size-9 shrink-0 items-center justify-center rounded-2xl"
        :style="{ background: `${meta.color}1f`, color: meta.color }"
      >
        <component :is="meta.icon" class="size-[18px]" />
      </span>
      <div class="min-w-0 flex-1">
        <h2 class="text-[15px] font-semibold">{{ title }}</h2>
        <p class="num text-xs text-white/45">
          <template v-if="entries.length">{{ formatNumber(totalKcal) }} {{ t('kcal') }}</template>
          <template v-else>{{ t('noEntries') }}</template>
        </p>
      </div>
      <button
        type="button"
        class="icon-btn size-9"
        :title="copyLabel"
        :aria-label="copyLabel"
        @click="emit('copyYesterday')"
      >
        <Copy class="size-4" />
      </button>
      <button
        type="button"
        class="flex size-9 items-center justify-center rounded-full bg-[var(--accent)] text-[#10170d] shadow-[0_6px_18px_-6px_rgba(201,247,126,0.7)] transition-transform active:scale-95"
        :aria-label="t('addToMeal', { meal: title })"
        @click="emit('add')"
      >
        <Plus class="size-[18px]" :stroke-width="2.4" />
      </button>
    </div>

    <div v-if="rows.length" class="px-2 pb-2 sm:px-3 sm:pb-3">
      <button
        v-for="row in rows"
        :key="row.entry.id"
        type="button"
        class="group flex w-full items-center gap-2 rounded-2xl px-2.5 py-2.5 text-left transition-colors hover:bg-white/[0.055] active:bg-white/[0.08] sm:px-3"
        @click="emit('select', row.entry)"
      >
        <div class="min-w-0 flex-1">
          <p class="truncate text-[15px] font-medium text-white/95">{{ row.entry.name }}</p>
          <p class="num mt-0.5 text-xs text-white/50">
            {{ formatQuantity(row.entry.quantity) }} {{ unitLabel(row.entry.unit, locale) }}
            <span class="mx-1 opacity-40">·</span>
            {{ formatNumber(row.n.calories || 0) }} {{ t('kcal') }}
          </p>
          <div class="num mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10.5px] text-white/45">
            <span><i class="mr-1 inline-block size-1.5 rounded-full bg-[#c9f77e] align-middle" />{{ t('proteinShort') }} {{ formatNumber(row.n.protein || 0, 1) }}{{ t('gramsShort') }}</span>
            <span><i class="mr-1 inline-block size-1.5 rounded-full bg-[#9fd8ff] align-middle" />{{ t('carbsShort') }} {{ formatNumber(row.n.carbs || 0, 1) }}{{ t('gramsShort') }}</span>
            <span><i class="mr-1 inline-block size-1.5 rounded-full bg-[#ff9f8a] align-middle" />{{ t('fatShort') }} {{ formatNumber(row.n.fat || 0, 1) }}{{ t('gramsShort') }}</span>
            <span><i class="mr-1 inline-block size-1.5 rounded-full bg-[#8fe3c4] align-middle" />{{ t('fiber') }} {{ formatNumber(row.n.fiber || 0, 1) }}{{ t('gramsShort') }}</span>
          </div>
        </div>
        <ChevronRight class="size-4 shrink-0 text-white/20 transition group-hover:text-white/55" />
      </button>
    </div>

    <div v-else class="px-4 pb-4 sm:px-5">
      <div class="flex flex-col items-start gap-2.5 rounded-2xl border border-dashed border-white/12 bg-black/10 px-4 py-3.5">
        <p class="text-sm text-white/45">{{ t('emptyMealHint') }}</p>
        <div class="flex flex-wrap gap-2">
          <button type="button" class="chip active" @click="emit('add')">
            <Plus class="size-3.5" />{{ t('addFirstFood') }}
          </button>
          <button type="button" class="chip" @click="emit('copyYesterday')">
            <Copy class="size-3.5" />{{ t('yesterday') }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
