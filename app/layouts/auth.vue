<script setup lang="ts">
import { Leaf } from '@lucide/vue'

const { t } = useI18n()
</script>

<template>
  <div class="relative flex min-h-dvh flex-col items-center justify-center px-4 py-10">
    <VideoBackground />
    <div class="absolute right-4 top-[max(1rem,env(safe-area-inset-top))]">
      <LanguageToggle />
    </div>

    <div class="w-full max-w-md fade-up">
      <div class="mb-7 flex flex-col items-center text-center">
        <span class="mb-4 flex size-14 items-center justify-center rounded-full bg-[var(--accent)] text-[#10170d] shadow-[0_14px_40px_-10px_rgba(201,247,126,0.8)]">
          <Leaf class="size-7" :stroke-width="2.2" />
        </span>
        <span class="font-serif text-3xl tracking-tight text-white">CaloriBOO</span>
        <span class="mt-1.5 text-sm text-white/55">{{ t('tagline') }}</span>
      </div>
      <slot />
    </div>

    <p class="mt-8 text-center text-[11px] tracking-wide text-white/35">CaloriBOO · {{ t('navDiary') }} · {{ t('navStats') }}</p>
  </div>
</template>
