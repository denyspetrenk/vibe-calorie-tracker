<script setup lang="ts">
const props = withDefaults(defineProps<{
  value: number
  max: number
  size?: number
  stroke?: number
  color?: string
  track?: string
}>(), {
  size: 140,
  stroke: 10,
  color: '#c9f77e',
  track: 'rgba(255,255,255,0.1)',
})

const radius = computed(() => (props.size - props.stroke) / 2)
const circumference = computed(() => 2 * Math.PI * radius.value)
const pct = computed(() => {
  if (!props.max || props.max <= 0) return 0
  return Math.min(Math.max(props.value / props.max, 0), 1)
})
const offset = computed(() => circumference.value * (1 - pct.value))
</script>

<template>
  <div class="relative inline-flex shrink-0 items-center justify-center" :style="{ width: `${size}px`, height: `${size}px` }">
    <svg :width="size" :height="size" :viewBox="`0 0 ${size} ${size}`" class="-rotate-90">
      <circle :cx="size / 2" :cy="size / 2" :r="radius" fill="none" :stroke="track" :stroke-width="stroke" />
      <circle
        :cx="size / 2"
        :cy="size / 2"
        :r="radius"
        fill="none"
        :stroke="color"
        :stroke-width="stroke"
        stroke-linecap="round"
        :stroke-dasharray="circumference"
        :stroke-dashoffset="offset"
        class="ring-stroke"
      />
    </svg>
    <div class="absolute inset-0 flex flex-col items-center justify-center text-center">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.ring-stroke {
  transition: stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1), stroke 300ms ease;
  filter: drop-shadow(0 0 6px rgba(201, 247, 126, 0.35));
}
</style>
