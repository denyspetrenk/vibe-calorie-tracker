<script setup lang="ts">
definePageMeta({ layout: 'default' })

const router = useRouter()
const todayKey = useTodayKey()
const timezone = useAppTimezone()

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
  <!-- Root always renders today's diary. Keeping the URL at "/" means iOS
       "Add to Home Screen" never stores a hardcoded date, and the page can
       roll over to the new Kyiv day when the PWA is resumed. -->
  <DiaryDay :date="todayKey" :today-key="todayKey" @change-date="go" />
</template>
