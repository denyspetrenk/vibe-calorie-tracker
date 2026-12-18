<script setup lang="ts">
const props = withDefaults(defineProps<{
  points: Array<{ date: string; value: number }>
  color?: string
  unit?: string
  digits?: number
}>(), { color: '#8fe3c4', unit: '', digits: 1 })

const { formatDate } = useI18n()

const W = 640
const H = 200
const PAD_X = 14
const PAD_TOP = 18
const PAD_BOTTOM = 26

const bounds = computed(() => {
  const vals = props.points.map((p) => p.value)
  const min = Math.min(...vals)
  const max = Math.max(...vals)
  const spread = max - min
  const pad = spread === 0 ? Math.max(1, max * 0.05) : spread * 0.2
  return { min: min - pad, max: max + pad }
})

function x(i: number) {
  const n = props.points.length
  if (n <= 1) return W / 2
  return PAD_X + (i / (n - 1)) * (W - PAD_X * 2)
}

function y(v: number) {
  const { min, max } = bounds.value
  const t = max === min ? 0.5 : (v - min) / (max - min)
  return PAD_TOP + (1 - t) * (H - PAD_TOP - PAD_BOTTOM)
}

const coords = computed(() => props.points.map((p, i) => ({ x: x(i), y: y(p.value), ...p })))

const linePath = computed(() => {
  const c = coords.value
  if (!c.length) return ''
  if (c.length === 1) return `M ${c[0]!.x} ${c[0]!.y}`
  let d = `M ${c[0]!.x} ${c[0]!.y}`
  for (let i = 1; i < c.length; i++) {
    const prev = c[i - 1]!
    const cur = c[i]!
    const cx = (prev.x + cur.x) / 2
    d += ` C ${cx} ${prev.y}, ${cx} ${cur.y}, ${cur.x} ${cur.y}`
  }
  return d
})

const areaPath = computed(() => {
  const c = coords.value
  if (c.length < 2) return ''
  const bottom = H - PAD_BOTTOM
  return `${linePath.value} L ${c[c.length - 1]!.x} ${bottom} L ${c[0]!.x} ${bottom} Z`
})

const gradientId = `line-grad-${Math.random().toString(36).slice(2, 8)}`

function fmt(v: number) {
  return v.toFixed(props.digits)
}

function labelText(i: number) {
  const p = props.points[i]
  if (!p) return { date: '', value: '' }
  return {
    date: formatDate(p.date, { month: 'short', day: 'numeric' }),
    value: `${fmt(p.value)}${props.unit ? ` ${props.unit}` : ''}`,
  }
}

const labelIndices = computed(() => {
  const n = props.points.length
  if (n <= 1) return n === 1 ? [0] : []
  return Array.from(new Set([0, Math.floor((n - 1) / 2), n - 1]))
})
</script>

<template>
  <div>
    <svg :viewBox="`0 0 ${W} ${H}`" class="w-full overflow-visible" role="img">
      <defs>
        <linearGradient :id="gradientId" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" :stop-color="color" stop-opacity="0.32" />
          <stop offset="100%" :stop-color="color" stop-opacity="0" />
        </linearGradient>
      </defs>
      <line v-for="i in 3" :key="i" :x1="PAD_X" :x2="W - PAD_X" :y1="PAD_TOP + ((H - PAD_TOP - PAD_BOTTOM) * (i - 1)) / 2" :y2="PAD_TOP + ((H - PAD_TOP - PAD_BOTTOM) * (i - 1)) / 2" stroke="rgba(255,255,255,0.07)" stroke-width="1" />
      <path v-if="areaPath" :d="areaPath" :fill="`url(#${gradientId})`" />
      <path v-if="linePath" :d="linePath" fill="none" :stroke="color" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
      <g v-for="(c, i) in coords" :key="c.date">
        <circle :cx="c.x" :cy="c.y" r="8" fill="transparent">
          <title>{{ labelText(i).date }} · {{ labelText(i).value }}</title>
        </circle>
        <circle
          v-if="coords.length <= 45 || i === coords.length - 1"
          :cx="c.x"
          :cy="c.y"
          :r="coords.length > 30 ? 2.5 : 3.5"
          :fill="'#0d1511'"
          :stroke="color"
          stroke-width="2"
        />
      </g>
    </svg>
    <div class="num mt-1 flex justify-between px-1 text-[10px] text-white/35">
      <span v-for="i in labelIndices" :key="i" class="flex flex-col" :class="i === 0 ? 'items-start' : i === labelIndices[labelIndices.length - 1] ? 'items-end' : 'items-center'">
        <span>{{ labelText(i).value }}</span>
        <span class="opacity-70">{{ labelText(i).date }}</span>
      </span>
    </div>
  </div>
</template>
