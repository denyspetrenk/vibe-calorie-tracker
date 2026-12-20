<script setup lang="ts">
import { Flame, Timer } from '@lucide/vue'
import type { Exercise } from '~~/shared/types'
import { EXERCISE_PRESETS, estimateExerciseCalories } from '~~/shared/units'

const props = defineProps<{ open: boolean; date: string; weightKg: number }>()
const emit = defineEmits<{ close: []; saved: [] }>()

const { t, locale, formatDate } = useI18n()
const toast = useToast()

const name = ref('')
const minutes = ref('30')
const calories = ref('')
const met = ref<number | null>(null)
const touched = ref(false)
const busy = ref(false)
const error = ref('')

const presets = computed(() => EXERCISE_PRESETS.map((p) => ({
  ...p,
  label: locale.value === 'uk' ? p.uk : p.en,
})))

function recompute() {
  if (touched.value || !met.value) return
  const m = Number(minutes.value)
  if (!Number.isFinite(m) || m <= 0) { calories.value = '0'; return }
  calories.value = String(estimateExerciseCalories(met.value, props.weightKg || 70, m))
}

watch([minutes, met], recompute)

watch(() => props.open, (open) => {
  if (!open) return
  name.value = ''
  minutes.value = '30'
  calories.value = ''
  met.value = null
  touched.value = false
  error.value = ''
})

function pick(preset: { label: string; met: number }) {
  name.value = preset.label
  met.value = preset.met
  touched.value = false
  recompute()
}

function onCaloriesInput() {
  touched.value = true
}

async function submit() {
  error.value = ''
  const n = name.value.trim()
  const mins = Number(minutes.value) || 0
  const cals = Number(calories.value) || 0
  if (!n) { error.value = t('exerciseNameRequired'); return }
  if (mins <= 0 && cals <= 0) { error.value = t('exerciseInvalid'); return }
  if (busy.value) return
  busy.value = true
  try {
    await $fetch<{ exercise: Exercise }>('/api/exercise', {
      method: 'POST',
      body: { date: props.date, name: n, minutes: mins, calories: cals },
    })
    toast.success(t('exerciseAdded'))
    emit('saved')
    emit('close')
  } catch (err) {
    error.value = apiErrorMessage(err, t('error'))
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Sheet
    :open="props.open"
    :title="t('exerciseTitle')"
    :subtitle="formatDate(props.date, { weekday: 'long', month: 'long', day: 'numeric' })"
    @close="emit('close')"
  >
    <form class="space-y-4" @submit.prevent="submit">
      <div>
        <label class="label">{{ t('exercise') }}</label>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="p in presets"
            :key="p.key"
            type="button"
            class="chip"
            :class="met === p.met && name === p.label ? 'active' : ''"
            @click="pick(p)"
          >{{ p.label }}</button>
        </div>
      </div>

      <div>
        <label class="label" for="ex-name">{{ t('exerciseName') }}</label>
        <input id="ex-name" v-model="name" class="field" type="text" maxlength="80" :placeholder="t('exerciseCustom')">
      </div>

      <div class="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3">
        <div class="min-w-0">
          <label class="label" for="ex-min"><Timer class="mr-1 inline size-3.5 -translate-y-px" />{{ t('minutes') }}</label>
          <input id="ex-min" v-model="minutes" class="field num" type="number" inputmode="numeric" min="0" max="1440" step="1">
        </div>
        <div class="min-w-0">
          <label class="label" for="ex-cal"><Flame class="mr-1 inline size-3.5 -translate-y-px" />{{ t('caloriesBurned') }}</label>
          <input id="ex-cal" v-model="calories" class="field num" type="number" inputmode="numeric" min="0" max="20000" step="1" @input="onCaloriesInput">
        </div>
      </div>
      <p class="text-xs leading-relaxed text-white/45">{{ t('exerciseEstimateHint') }}</p>

      <div v-if="error" class="rounded-xl border border-[rgba(255,138,122,0.3)] bg-[rgba(255,138,122,0.1)] px-3 py-2.5 text-sm text-[#ffc4b8]">
        {{ error }}
      </div>

      <button type="submit" class="btn btn-primary w-full py-3" :disabled="busy">
        {{ busy ? t('saving') : t('addExercise') }}
      </button>
    </form>
  </Sheet>
</template>
