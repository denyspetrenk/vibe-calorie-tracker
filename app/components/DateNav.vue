<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue'

const props = defineProps<{ date: string }>()
const emit = defineEmits<{ change: [date: string] }>()

const { t, formatDate } = useI18n()

const today = useTodayKey()
const timezone = useAppTimezone()
const isToday = computed(() => props.date >= today.value)
const canGoNext = computed(() => props.date < today.value)
const label = computed(() => {
  const d = props.date
  const t0 = today.value
  if (d === addDays(t0, -1)) return t('yesterday')
  if (d === addDays(t0, 1)) return t('tomorrow')
  return t('today')
})

function goNext() {
  if (!canGoNext.value) return
  emit('change', addDays(props.date, 1))
}

function onDateChange(e: Event) {
  const input = e.target as HTMLInputElement
  const value = input.value
  if (!isValidISO(value) || isFutureISO(value, new Date(), timezone)) {
    input.value = props.date
    return
  }
  emit('change', value)
}
</script>

<template>
  <div class="glass-pill inline-flex items-center gap-0.5 p-1">
    <button
      type="button"
      class="flex size-9 items-center justify-center rounded-full text-white/65 transition-colors hover:bg-white/10 hover:text-white active:scale-95"
      :aria-label="t('previous')"
      @click="emit('change', addDays(props.date, -1))"
    >
      <ChevronLeft class="size-4" />
    </button>
    <label class="relative flex cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 text-[13px] font-medium text-white/85 transition-colors hover:bg-white/[0.07]">
      <span>{{ formatDate(props.date, { weekday: 'short', month: 'short', day: 'numeric' }) }}</span>
      <input
        :value="props.date"
        type="date"
        :max="today"
        class="absolute inset-0 cursor-pointer opacity-0"
        :aria-label="t('date')"
        @change="onDateChange"
      >
    </label>
    <button
      type="button"
      class="flex size-9 items-center justify-center rounded-full text-white/65 transition-colors hover:bg-white/10 hover:text-white active:scale-95 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-white/65 disabled:active:scale-100"
      :aria-label="t('next')"
      :disabled="!canGoNext"
      :aria-disabled="!canGoNext"
      @click="goNext"
    >
      <ChevronRight class="size-4" />
    </button>
    <button
      v-if="!isToday"
      type="button"
      class="ml-0.5 shrink-0 rounded-full bg-white/10 px-3 py-1.5 text-[12px] font-semibold text-white/85 transition-colors hover:bg-white/15"
      @click="emit('change', today)"
    >
      {{ label }}
    </button>
  </div>
</template>
