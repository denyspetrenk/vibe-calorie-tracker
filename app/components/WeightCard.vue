<script setup lang="ts">
import { Scale } from '@lucide/vue'
import type { Settings, Targets, WeightLog } from '~~/shared/types'
import { displayToKg, kgToDisplay } from '~~/shared/units'

const props = defineProps<{
  date: string
  weight: WeightLog | null
  latest: WeightLog | null
  units: 'metric' | 'imperial'
}>()

const emit = defineEmits<{ saved: [payload: { weight: WeightLog; settings: Settings; targets: Targets }] }>()

const { t, formatNumber, formatDate } = useI18n()
const toast = useToast()

const input = ref('')
const busy = ref(false)

const unitShort = computed(() => (props.units === 'imperial' ? t('lb') : t('kg')))

function syncInput() {
  if (props.weight) {
    const v = kgToDisplay(props.weight.weightKg, props.units)
    input.value = String(Math.round(v * 10) / 10)
  } else {
    input.value = ''
  }
}

watch(() => [props.date, props.weight?.weightKg, props.units] as const, syncInput, { immediate: true })

const shown = computed(() => {
  const w = props.weight || props.latest
  if (!w) return null
  const v = kgToDisplay(w.weightKg, props.units)
  return { value: formatNumber(v, 1), unit: unitShort.value, isToday: !!props.weight }
})

const valid = computed(() => {
  if (!input.value.trim()) return false
  const raw = Number(input.value)
  return Number.isFinite(raw) && raw > 0
})

async function save() {
  const raw = Number(input.value)
  if (!Number.isFinite(raw) || raw <= 0 || busy.value) return
  busy.value = true
  try {
    const weightKg = Math.round(displayToKg(raw, props.units) * 100) / 100
    const res = await $fetch<{ weight: WeightLog; settings: Settings; targets: Targets }>('/api/weight', {
      method: 'POST',
      body: { date: props.date, weightKg },
    })
    toast.success(t('weightSaved'))
    emit('saved', res)
  } catch (err) {
    toast.error(apiErrorMessage(err, t('error')))
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="glass p-5 sm:p-6">
    <div class="flex items-center gap-2.5">
      <span class="flex size-9 shrink-0 items-center justify-center rounded-2xl bg-[rgba(169,201,160,0.16)] text-[#a9c9a0]">
        <Scale class="size-[18px]" />
      </span>
      <div class="min-w-0 flex-1">
        <h2 class="text-[15px] font-semibold">{{ t('weight') }}</h2>
        <p class="text-xs text-white/45">
          <template v-if="props.weight">{{ formatDate(props.date, { month: 'short', day: 'numeric' }) }}</template>
          <template v-else-if="props.latest">{{ t('weightLatest') }} · {{ formatDate(props.latest.date, { month: 'short', day: 'numeric' }) }}</template>
          <template v-else>{{ t('weightEmpty') }}</template>
        </p>
      </div>
      <div v-if="shown" class="text-right">
        <p class="num font-serif text-[28px] leading-none text-white">{{ shown.value }}</p>
        <p class="mt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/40">{{ shown.unit }}</p>
      </div>
    </div>

    <form class="mt-4 flex items-center gap-2" @submit.prevent="save">
      <div class="relative min-w-0 flex-1">
        <input
          v-model="input"
          class="field num pr-11"
          type="number"
          inputmode="decimal"
          step="0.1"
          min="1"
          :placeholder="t('weightPlaceholder')"
          :aria-label="t('weightToday')"
        >
        <span class="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-white/40">{{ unitShort }}</span>
      </div>
      <button
        type="submit"
        class="btn"
        :class="valid ? 'btn-primary' : '!border-white/10 !bg-white/[0.04] !text-white/35'"
        :disabled="busy || !valid"
      >
        {{ busy ? '…' : t('saveWeight') }}
      </button>
    </form>
  </section>
</template>
