<script setup lang="ts">
const props = defineProps<{
  series: Array<{ date: string; calories: number; logged: boolean; burned: number }>
  target: number
}>()

const { t, locale, formatDate, formatNumber } = useI18n()

const max = computed(() => {
  const peak = Math.max(props.target, ...props.series.map((d) => d.calories + d.burned), 1)
  return Math.ceil((peak * 1.12) / 100) * 100
})

const targetPct = computed(() => (props.target > 0 ? Math.min(100, (props.target / max.value) * 100) : 0))

const labelEvery = computed(() => {
  const n = props.series.length
  if (n <= 7) return 1
  if (n <= 30) return 5
  return 15
})

function barStyle(d: { calories: number; burned: number }) {
  const total = d.calories + d.burned
  return { height: `${Math.max(total > 0 ? 3 : 0, (total / max.value) * 100)}%` }
}

function barTitle(d: { date: string; calories: number; burned: number }) {
  return `${formatDate(d.date, { weekday: 'short', month: 'short', day: 'numeric' })} · ${formatNumber(d.calories)} ${t('kcal')}`
}
</script>

<template>
  <div>
    <div class="relative h-52 sm:h-60">
      <!-- grid -->
      <div class="pointer-events-none absolute inset-x-0 inset-y-0 flex flex-col justify-between">
        <div v-for="i in 4" :key="i" class="border-t border-white/[0.06]" />
        <div class="border-t border-white/[0.06]" />
      </div>

      <!-- target line -->
      <div
        v-if="target > 0"
        class="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-[var(--accent)]/60"
        :style="{ bottom: `${targetPct}%` }"
      >
        <span class="absolute -top-5 right-0 rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-semibold text-[var(--accent)] backdrop-blur-sm">
          {{ t('targetLine', { n: formatNumber(target) }) }}
        </span>
      </div>

      <!-- bars -->
      <div class="absolute inset-0 flex items-end gap-[2px] sm:gap-1" :class="series.length > 30 ? 'gap-px sm:gap-px' : ''">
        <div
          v-for="d in series"
          :key="d.date"
          class="group relative flex h-full min-w-0 flex-1 flex-col justify-end"
          :title="barTitle(d)"
        >
          <div
            class="relative w-full overflow-hidden rounded-t-[3px] transition-all duration-500"
            :style="barStyle(d)"
            :class="d.logged ? '' : 'opacity-30'"
          >
            <!-- burned sits on top -->
            <div
              v-if="d.burned > 0"
              class="absolute inset-x-0 top-0 bg-[rgba(255,159,138,0.75)]"
              :style="{ height: `${(d.burned / Math.max(d.calories + d.burned, 1)) * 100}%` }"
            />
            <div
              class="absolute inset-x-0 bottom-0"
              :style="{
                top: `${d.burned > 0 ? (d.burned / Math.max(d.calories + d.burned, 1)) * 100 : 0}%`,
                background: d.logged
                  ? (d.calories > target && target > 0
                    ? 'linear-gradient(180deg, rgba(255,159,138,0.9), rgba(255,159,138,0.35))'
                    : 'linear-gradient(180deg, rgba(201,247,126,0.95), rgba(201,247,126,0.3))')
                  : 'rgba(255,255,255,0.12)',
              }"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- x labels -->
    <div class="mt-2 flex gap-[2px] sm:gap-1" :class="series.length > 30 ? 'gap-px sm:gap-px' : ''">
      <div v-for="(d, i) in series" :key="d.date" class="min-w-0 flex-1 text-center">
        <span v-if="i % labelEvery === 0 || i === series.length - 1" class="num block truncate text-[9px] text-white/35 sm:text-[10px]">
          {{ formatDate(d.date, { month: 'short', day: 'numeric' }) }}
        </span>
      </div>
    </div>

    <div class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-white/50">
      <span class="flex items-center gap-1.5"><i class="size-2 rounded-full bg-[var(--accent)]" />{{ t('eaten') }}</span>
      <span class="flex items-center gap-1.5"><i class="size-2 rounded-full bg-[#ff9f8a]" />{{ t('burned') }}</span>
      <span class="flex items-center gap-1.5"><i class="h-px w-4 border-t border-dashed border-[var(--accent)]" />{{ t('calorieTarget') }}</span>
    </div>
  </div>
</template>
