<script setup lang="ts">
import { Leaf } from '@lucide/vue'

const route = useRoute()
const { t } = useI18n()
const bgDate = useBackgroundDate()

const routeDate = computed(() => {
  const m = /^\/day\/(\d{4}-\d{2}-\d{2})/.exec(route.path)
  return m && m[1] ? m[1] : null
})

watch(routeDate, (d) => { bgDate.value = d || todayISO() }, { immediate: true })

const nav = computed(() => [
  { to: `/day/${todayISO()}`, label: t('navDiary'), active: route.path.startsWith('/day') || route.path === '/' },
  { to: '/stats', label: t('navStats'), active: route.path.startsWith('/stats') },
  { to: '/settings', label: t('navSettings'), active: route.path.startsWith('/settings') },
])
</script>

<template>
  <div class="relative min-h-dvh">
    <VideoBackground />
    <header class="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 pb-2 pt-[max(0.85rem,env(safe-area-inset-top))] sm:px-6">
      <NuxtLink to="/" class="group flex items-center gap-2.5" :aria-label="t('appName')">
        <span class="flex size-9 items-center justify-center rounded-full bg-[var(--accent)] text-[#10170d] shadow-[0_8px_24px_-8px_rgba(201,247,126,0.8)] transition-transform group-active:scale-95">
          <Leaf class="size-[18px]" :stroke-width="2.2" />
        </span>
        <span class="font-serif text-[22px] leading-none tracking-tight text-white/95">CaloriBOO</span>
      </NuxtLink>

      <div class="hidden items-center gap-1 rounded-full border border-white/10 bg-black/20 p-1 backdrop-blur-xl lg:flex">
        <NuxtLink
          v-for="item in nav"
          :key="item.to"
          :to="item.to"
          class="rounded-full px-4 py-1.5 text-sm font-medium transition-colors"
          :class="item.active ? 'bg-white/14 text-white' : 'text-white/60 hover:text-white'"
        >{{ item.label }}</NuxtLink>
      </div>

      <LanguageToggle />
    </header>

    <main class="relative z-10 mx-auto w-full max-w-6xl px-4 pb-32 pt-1 sm:px-6 lg:pb-16">
      <slot />
    </main>

    <BottomNav />
  </div>
</template>
