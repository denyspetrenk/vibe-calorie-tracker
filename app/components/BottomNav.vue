<script setup lang="ts">
import { NotebookPen, ChartLine, Settings2, Plus } from '@lucide/vue'

const route = useRoute()
const { t } = useI18n()
const { settings } = useAuth()

const todayLink = computed(() => ({ path: `/day/${todayISO()}`, query: { add: '1' } }))

const isDiary = computed(() => route.path.startsWith('/day') || route.path === '/')
const isStats = computed(() => route.path.startsWith('/stats'))
const isSettings = computed(() => route.path.startsWith('/settings'))
</script>

<template>
  <nav class="fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 lg:hidden" aria-label="Main">
    <div class="glass-pill mx-auto flex max-w-md items-center justify-between gap-1 px-2 py-1.5 shadow-2xl">
      <NuxtLink
        :to="`/day/${todayISO()}`"
        class="flex flex-1 flex-col items-center gap-0.5 rounded-full px-2 py-1.5 text-[10px] font-medium transition-colors"
        :class="isDiary ? 'text-[var(--accent)]' : 'text-white/55'"
      >
        <NotebookPen class="size-[19px]" />
        {{ t('navDiary') }}
      </NuxtLink>

      <NuxtLink
        to="/stats"
        class="flex flex-1 flex-col items-center gap-0.5 rounded-full px-2 py-1.5 text-[10px] font-medium transition-colors"
        :class="isStats ? 'text-[var(--accent)]' : 'text-white/55'"
      >
        <ChartLine class="size-[19px]" />
        {{ t('navStats') }}
      </NuxtLink>

      <NuxtLink
        :to="todayLink"
        class="mx-1 flex size-12 -translate-y-3 items-center justify-center rounded-full bg-[var(--accent)] text-[#10170d] shadow-[0_10px_30px_-6px_rgba(201,247,126,0.65)] transition-transform active:scale-95"
        :aria-label="t('navAdd')"
      >
        <Plus class="size-6" :stroke-width="2.4" />
      </NuxtLink>

      <NuxtLink
        to="/settings"
        class="flex flex-1 flex-col items-center gap-0.5 rounded-full px-2 py-1.5 text-[10px] font-medium transition-colors"
        :class="isSettings ? 'text-[var(--accent)]' : 'text-white/55'"
      >
        <Settings2 class="size-[19px]" />
        {{ t('navSettings') }}
      </NuxtLink>
    </div>
  </nav>
</template>
