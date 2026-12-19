<script setup lang="ts">
import { Leaf } from '@lucide/vue'

const route = useRoute()
const { t } = useI18n()

const routeDate = computed(() => {
  const m = /^\/day\/(\d{4}-\d{2}-\d{2})/.exec(route.path)
  return m && m[1] ? m[1] : null
})

const nav = computed(() => [
  { to: `/day/${todayISO()}`, label: t('navDiary'), active: route.path.startsWith('/day') || route.path === '/' },
  { to: '/stats', label: t('navStats'), active: route.path.startsWith('/stats') },
  { to: '/settings', label: t('navSettings'), active: route.path.startsWith('/settings') },
])
</script>

<template>
  <div class="relative min-h-dvh overflow-x-clip">
    <!-- Solid, opaque header: no backdrop-filter/blur, so iOS never dims it. -->
    <header class="sticky top-0 z-50 border-b border-white/[0.06] bg-[var(--slate-bg)] pt-[env(safe-area-inset-top)]">
      <div class="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <NuxtLink to="/" class="group flex min-w-0 items-center gap-2.5" :aria-label="t('appName')">
          <span class="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--on-accent)]">
            <Leaf class="size-[18px]" :stroke-width="2.2" />
          </span>
          <span class="truncate font-serif text-[22px] leading-none tracking-tight text-white/95">CaloriBOO</span>
        </NuxtLink>

        <div class="hidden items-center gap-1 rounded-full border border-white/10 bg-[rgba(12,20,16,0.78)] p-1 lg:flex">
          <NuxtLink
            v-for="item in nav"
            :key="item.to"
            :to="item.to"
            class="rounded-full px-4 py-1.5 text-sm font-medium transition-colors"
            :class="item.active ? 'bg-white/14 text-white' : 'text-white/60 hover:text-white'"
          >{{ item.label }}</NuxtLink>
        </div>

        <!-- Language lives in Settings on phones; keep it on desktop only. -->
        <div class="hidden shrink-0 lg:block">
          <LanguageToggle />
        </div>
      </div>
    </header>

    <main class="relative z-0 mx-auto w-full max-w-6xl px-4 pb-[calc(9rem+env(safe-area-inset-bottom))] pt-3 sm:px-6 lg:pb-16">
      <slot />
    </main>

    <BottomNav />
  </div>
</template>
