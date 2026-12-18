<script setup lang="ts">
import { Languages, Check } from '@lucide/vue'

definePageMeta({ layout: 'default' })

const { t, locale, setLocale } = useI18n()
const auth = useAuth()
const toast = useToast()

const switching = ref(false)

async function pick(next: 'en' | 'uk') {
  if (switching.value || next === locale.value) return
  switching.value = true
  const prev = locale.value
  setLocale(next)
  try {
    await auth.updateSettings({ locale: next })
  } catch (err) {
    setLocale(prev)
    toast.error(apiErrorMessage(err, t('error')))
  } finally {
    switching.value = false
  }
}

const languages = computed(() => [
  { code: 'en' as const, native: 'English' },
  { code: 'uk' as const, native: 'Українська' },
])

useHead({ title: computed(() => `${t('settingsTitle')} · CaloriBOO`) })
</script>

<template>
  <div class="space-y-5">
    <section class="pt-2">
      <h1 class="font-serif text-[clamp(2rem,6vw,2.9rem)] font-medium leading-tight tracking-tight">{{ t('settingsTitle') }}</h1>
      <p class="mt-1 text-sm text-white/50">{{ t('settingsSubtitle') }}</p>
    </section>

    <ProfileSettings />

    <!-- Language -->
    <section class="glass p-5 sm:p-6 fade-up">
      <div class="flex items-start gap-3">
        <span class="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[rgba(143,227,196,0.14)] text-[#8fe3c4]">
          <Languages class="size-5" />
        </span>
        <div class="min-w-0 flex-1">
          <h2 class="font-serif text-[22px] leading-tight">{{ t('languageTitle') }}</h2>
          <p class="mt-0.5 text-xs text-white/45">{{ t('languageSubtitle') }}</p>
        </div>
      </div>
      <div class="mt-4 grid grid-cols-2 gap-2.5">
        <button
          v-for="l in languages"
          :key="l.code"
          type="button"
          class="flex items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-left transition-all"
          :class="locale === l.code
            ? 'border-[rgba(201,247,126,0.45)] bg-[rgba(201,247,126,0.1)] text-white'
            : 'border-white/10 bg-black/15 text-white/65 hover:bg-white/[0.05]'"
          :aria-pressed="locale === l.code"
          @click="pick(l.code)"
        >
          <span class="text-sm font-semibold">{{ l.native }}</span>
          <span
            v-if="locale === l.code"
            class="flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--on-accent)]"
          >
            <Check class="size-3.5" :stroke-width="3" />
          </span>
        </button>
      </div>
    </section>

    <VideoSettings />

    <ImportExportSettings />

    <AccountSettings />
  </div>
</template>
