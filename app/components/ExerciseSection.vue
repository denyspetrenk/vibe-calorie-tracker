<script setup lang="ts">
import { Dumbbell, Plus, Trash2, Check, X } from "@lucide/vue";
import type { Exercise } from "~~/shared/types";

const props = defineProps<{ exercises: Exercise[] }>();
const emit = defineEmits<{ add: []; delete: [exercise: Exercise] }>();

const { t, formatNumber } = useI18n();
const confirmId = ref<number | null>(null);

const totalCalories = computed(() =>
  props.exercises.reduce((a, e) => a + Number(e.calories || 0), 0),
);
const totalMinutes = computed(() =>
  props.exercises.reduce((a, e) => a + Number(e.minutes || 0), 0),
);
</script>

<template>
  <section class="glass min-w-0 overflow-hidden">
    <div class="flex min-w-0 items-center gap-3 px-4 py-3.5 sm:px-5">
      <span
        class="flex size-9 shrink-0 items-center justify-center rounded-2xl bg-[rgba(143,227,196,0.14)] text-boo-mint"
      >
        <Dumbbell class="size-4.5" />
      </span>
      <div class="min-w-0 flex-1">
        <h2 class="text-[15px] font-semibold">{{ t("exercise") }}</h2>
        <p v-if="props.exercises.length" class="num text-xs text-white/50">
          {{ formatNumber(totalCalories) }} {{ t("kcal") }}
          <template v-if="totalMinutes > 0">
            · {{ formatNumber(totalMinutes, 0) }}
            {{ t("minutesShort") }}</template
          >
        </p>
      </div>
      <button
        v-if="props.exercises.length"
        type="button"
        class="flex size-9 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/6 text-white/80 transition-colors hover:bg-white/11"
        :aria-label="t('addExercise')"
        :title="t('addExercise')"
        @click="emit('add')"
      >
        <Plus class="size-4.5" :stroke-width="2.4" />
      </button>
    </div>

    <div v-if="props.exercises.length" class="px-2 pb-2 sm:px-3 sm:pb-3">
      <div
        v-for="ex in props.exercises"
        :key="ex.id"
        class="flex min-w-0 items-center gap-3 rounded-2xl px-2.5 py-2.5 sm:px-3"
      >
        <div class="min-w-0 flex-1">
          <p
            class="line-clamp-2 wrap-break-word text-[15px] font-medium leading-snug text-white/95"
          >
            {{ ex.name }}
          </p>
          <p class="num mt-0.5 text-xs text-white/55">
            {{ formatNumber(ex.minutes, 0) }} {{ t("minutesShort") }}
            <span class="mx-1 opacity-40">·</span>
            {{ formatNumber(ex.calories) }} {{ t("kcal") }}
          </p>
        </div>
        <template v-if="confirmId === ex.id">
          <button
            type="button"
            class="flex size-8 shrink-0 items-center justify-center rounded-full border border-[rgba(255,159,138,0.4)] bg-[rgba(255,159,138,0.15)] text-[#ffb4a6]"
            :aria-label="t('delete')"
            @click="
              emit('delete', ex);
              confirmId = null;
            "
          >
            <Check class="size-4" />
          </button>
          <button
            type="button"
            class="flex size-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/60"
            :aria-label="t('cancel')"
            @click="confirmId = null"
          >
            <X class="size-4" />
          </button>
        </template>
        <button
          v-else
          type="button"
          class="flex size-8 shrink-0 items-center justify-center rounded-full text-white/35 transition-colors hover:bg-white/[0.07] hover:text-[#ffb4a6]"
          :aria-label="t('deleteExercise')"
          @click="confirmId = ex.id"
        >
          <Trash2 class="size-4" />
        </button>
      </div>
    </div>

    <div v-else class="px-4 pb-4 sm:px-5">
      <div
        class="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-dashed border-white/12 bg-black/10 px-3.5 py-2.5"
      >
        <p class="text-xs text-white/50">{{ t("noExercises") }}</p>
        <button type="button" class="chip" @click="emit('add')">
          <Plus class="size-3.5" />{{ t("addExercise") }}
        </button>
      </div>
    </div>
  </section>
</template>
