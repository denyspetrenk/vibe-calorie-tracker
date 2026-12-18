<script setup lang="ts">
const props = defineProps<{
  series: Array<{ date: string; protein: number; carbs: number; fat: number; logged: boolean }>
}>()

const { t, formatDate, formatNumber } = useI18n()

const maxTotal = computed(() => {
  const peak = Math.max(...props.series.map((d) => d.protein + d.carbs + d.fat), 1)
  return Math.ceil((peak * 1.1) / 10) * 10
})

const labelEvery = computed(() => {
  const n = props.series.length
  if (n <= 7) return 1
  if (n <= 30) return 5
  return 15
})

function segs(d: { protein: number; carbs: number; fat: number }) {
  const total = d.protein + d.carbs + d.fat
  const h = (v: number) => (total > 0 ? `${(v / total) * 100}%` : '0%')
  return { total, protein: h(d.protein), carbs: h(d.carbs), fat: h(d.fat) }
}

function title(d: { date: string; protein: number; carbs: number; fat: number }) {
  return `${formatDate(d.date, { weekday: 'short', month: 'short', day: 'numeric' })} · ${t('macroSummary', {
    p: formatNumber(d.protein), c: formatNumber(d.carbs), f: formatNumber(d.fat),
  })}`
}
</script>

<template>
  <div>
    <div class="relative h-48 sm:h-56">
      <div class="pointer-events-none absolute inset-0 flex flex-col justify-between">
        <div v-for="i in 4" :key="i" class="border-t border-white/[0.06]" />
        <div class="border-t border-white/[0.06]" />
      </div>
      <div class="absolute inset-0 flex items-end gap-[2px] sm:gap-1" :class="series.length > 30 ? 'gap-px sm:gap-px' : ''">
        <div
          v-for="d in series"
          :key="d.date"
          class="flex h-full min-w-0 flex-1 flex-col justify-end"
          :title="title(d)"
        >
          <div
            class="flex w-full flex-col-reverse overflow-hidden rounded-t-[3px] transition-all duration-500"
            :class="d.logged ? '' : 'opacity-25'"
            :style="{ height: `${Math.max(d.logged ? 3 : 0, (segs(d).total / maxTotal) * 100)}%` }"
          >
            <div v-if="d.logged" class="w-full bg-[#c9f77e]" :style="{ height: segs(d).protein }" />
            <div v-if="d.logged" class="w-full bg-[#9fd8ff]" :style="{ height: segs(d).carbs }" />
            <div v-if="d.logged" class="w-full bg-[#ff9f8a]" :style="{ height: segs(d).fat }" />
          </div>
        </div>
      </div>
    </div>
    <div class="mt-2 flex gap-[2px] sm:gap-1" :class="series.length > 30 ? 'gap-px sm:gap-px' : ''">
      <div v-for="(d, i) in series" :key="d.date" class="min-w-0 flex-1 text-center">
        <span v-if="i % labelEvery === 0 || i === series.length - 1" class="num block truncate text-[9px] text-white/35 sm:text-[10px]">
          {{ formatDate(d.date, { month: 'short', day: 'numeric' }) }}
        </span>
      </div>
    </div>
    <div class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-white/50">
      <span class="flex items-center gap-1.5"><i class="size-2 rounded-full bg-[#c9f77e]" />{{ t('protein') }}</span>
      <span class="flex items-center gap-1.5"><i class="size-2 rounded-full bg-[#9fd8ff]" />{{ t('carbs') }}</span>
      <span class="flex items-center gap-1.5"><i class="size-2 rounded-full bg-[#ff9f8a]" />{{ t('fat') }}</span>
    </div>
  </div>
</template>
