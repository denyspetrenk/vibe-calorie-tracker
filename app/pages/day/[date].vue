<script setup lang="ts">
definePageMeta({ layout: 'default' })

const route = useRoute()
const router = useRouter()
const todayKey = useTodayKey()
const timezone = useAppTimezone()

const date = computed(() => {
  const p = route.params.date
  if (typeof p === 'string' && isValidISO(p)) return clampDateToToday(p, new Date(), timezone)
  return todayKey.value
})

// Today belongs at "/" so an installed PWA never pins a date. Future or
// invalid dates also fall back to the canonical root.
watch(
  () => [route.params.date, todayKey.value] as const,
  ([p]) => {
    if (typeof p !== 'string' || !isValidISO(p) || isFutureISO(p, new Date(), timezone) || p === todayKey.value) {
      router.replace('/')
    }
  },
  { immediate: true },
)

function go(next: string) {
  if (!isValidISO(next) || isFutureISO(next, new Date(), timezone)) return
  if (next === todayKey.value) {
    router.replace('/')
    return
  }
  router.push(`/day/${next}`)
}
</script>

<template>
  <DiaryDay :date="date" :today-key="todayKey" @change-date="go" />
</template>
