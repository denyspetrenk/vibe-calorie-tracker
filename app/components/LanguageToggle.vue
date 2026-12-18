<script setup lang="ts">
import { Languages } from '@lucide/vue'

const { locale, setLocale, t } = useI18n()
const auth = useAuth()
const toast = useToast()
const busy = ref(false)

async function pick(next: 'en' | 'uk') {
  if (busy.value || next === locale.value) return
  busy.value = true
  const prev = locale.value
  setLocale(next)
  if (auth.user.value) {
    try {
      await auth.updateSettings({ locale: next })
    } catch (err) {
      setLocale(prev)
      toast.error(apiErrorMessage(err, t('error')))
    }
  }
  busy.value = false
}
</script>

<template>
  <div class="glass-pill inline-flex items-center gap-0.5 p-0.5 text-[11px] font-semibold tracking-wide">
    <Languages class="ml-2 mr-0.5 size-3.5 text-white/50" />
    <button
      type="button"
      class="rounded-full px-2.5 py-1 transition-colors"
      :class="locale === 'en' ? 'bg-white/15 text-white' : 'text-white/50 hover:text-white/80'"
      :aria-pressed="locale === 'en'"
      @click="pick('en')"
    >EN</button>
    <button
      type="button"
      class="rounded-full px-2.5 py-1 transition-colors"
      :class="locale === 'uk' ? 'bg-white/15 text-white' : 'text-white/50 hover:text-white/80'"
      :aria-pressed="locale === 'uk'"
      @click="pick('uk')"
    >УК</button>
  </div>
</template>
