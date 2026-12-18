<script setup lang="ts">
import { dayOfYear } from '~~/shared/dates'

const auth = useAuth()
const { videos, loaded, load } = useVideos()
const bgDate = useBackgroundDate()
const failedIds = ref<Set<number>>(new Set())

const enabled = computed(() => auth.settings.value?.videoEnabled !== false)
const dim = computed(() => auth.settings.value?.videoDim ?? 0.35)

const candidates = computed(() => videos.value.filter((v) => !failedIds.value.has(v.id)))
const index = computed(() => {
  if (!candidates.value.length) return 0
  return Math.abs(dayOfYear(bgDate.value)) % candidates.value.length
})
const video = computed(() => candidates.value[index.value] || null)
const showVideo = computed(() => enabled.value && !!video.value)

function onError() {
  if (video.value) failedIds.value = new Set([...failedIds.value, video.value.id])
}

function loadVideos() {
  if (auth.user.value && enabled.value) load().catch(() => {})
}

watch(() => auth.user.value?.id, () => { failedIds.value = new Set(); loadVideos() }, { immediate: true })
watch(enabled, (on) => { if (on) loadVideos() })
onMounted(() => { if (auth.user.value && !loaded.value) loadVideos() })
</script>

<template>
  <div class="bg-fallback" aria-hidden="true" />
  <template v-if="showVideo && video">
    <video
      :key="video.id"
      class="bg-video"
      :src="`/api/videos/${video.id}/file`"
      autoplay
      muted
      loop
      playsinline
      preload="auto"
      disablepictureinpicture
      aria-hidden="true"
      @error="onError"
    />
    <div class="bg-video-overlay" aria-hidden="true" />
    <div
      class="pointer-events-none fixed inset-0 -z-1 bg-black transition-opacity duration-500"
      :style="{ opacity: Math.max(0, Math.min(0.9, dim)) }"
      aria-hidden="true"
    />
  </template>
</template>
