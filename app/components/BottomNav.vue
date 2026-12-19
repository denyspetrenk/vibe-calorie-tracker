<script setup lang="ts">
import { NotebookPen, ChartLine, Settings2 } from '@lucide/vue'

const route = useRoute()
const { t } = useI18n()

const isDiary = computed(() => route.path.startsWith('/day') || route.path === '/')
const isStats = computed(() => route.path.startsWith('/stats'))
const isSettings = computed(() => route.path.startsWith('/settings'))
</script>

<template>
  <!-- Solid opaque bar, symmetrical 3-tab grid, safe-area padding; no off-center +. -->
  <nav
    class="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[var(--slate-bg)] pb-[env(safe-area-inset-bottom)] lg:hidden"
    aria-label="Main"
  >
    <div class="mx-auto grid w-full max-w-md grid-cols-3">
      <NuxtLink
        :to="`/day/${todayISO()}`"
        class="flex min-w-0 flex-col items-center gap-1 px-2 py-2.5 text-[10px] font-medium transition-colors"
        :class="isDiary ? 'text-[var(--accent)]' : 'text-white/55'"
      >
        <NotebookPen class="size-[19px]" />
        <span class="truncate">{{ t('navDiary') }}</span>
      </NuxtLink>

      <NuxtLink
        to="/stats"
        class="flex min-w-0 flex-col items-center gap-1 px-2 py-2.5 text-[10px] font-medium transition-colors"
        :class="isStats ? 'text-[var(--accent)]' : 'text-white/55'"
      >
        <ChartLine class="size-[19px]" />
        <span class="truncate">{{ t('navStats') }}</span>
      </NuxtLink>

      <NuxtLink
        to="/settings"
        class="flex min-w-0 flex-col items-center gap-1 px-2 py-2.5 text-[10px] font-medium transition-colors"
        :class="isSettings ? 'text-[var(--accent)]' : 'text-white/55'"
      >
        <Settings2 class="size-[19px]" />
        <span class="truncate">{{ t('navSettings') }}</span>
      </NuxtLink>
    </div>
  </nav>
</template>
