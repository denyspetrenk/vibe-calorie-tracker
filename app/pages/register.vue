<script setup lang="ts">
import { Eye, EyeOff, ArrowRight, AlertCircle, Ticket } from '@lucide/vue'

definePageMeta({ layout: 'auth' })

const { t, locale } = useI18n()
const auth = useAuth()
const toast = useToast()
const route = useRoute()

const inviteCode = ref(String(route.query.code || ''))
const displayName = ref('')
const username = ref('')
const password = ref('')
const showPw = ref(false)
const busy = ref(false)
const error = ref('')

async function submit() {
  if (busy.value) return
  error.value = ''
  busy.value = true
  try {
    await auth.register({
      username: username.value.trim(),
      password: password.value,
      displayName: displayName.value.trim(),
      locale: locale.value,
      inviteCode: inviteCode.value.trim(),
    })
    toast.success(t('setupTitle'))
    await navigateTo(`/day/${todayISO()}`)
  } catch (err) {
    error.value = apiErrorMessage(err, t('error'))
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="glass p-6 sm:p-7">
    <div class="mb-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/70">
      <Ticket class="size-3.5" />
      {{ t('inviteCode') }}
    </div>
    <h1 class="font-serif text-[28px] leading-tight">{{ t('registerTitle') }}</h1>
    <p class="mt-1.5 text-sm leading-relaxed text-white/55">{{ t('registerSubtitle') }}</p>

    <form class="mt-6 space-y-4" @submit.prevent="submit">
      <div>
        <label class="label" for="reg-code">{{ t('inviteCode') }}</label>
        <input
          id="reg-code"
          v-model="inviteCode"
          class="field"
          type="text"
          autocapitalize="none"
          spellcheck="false"
          :placeholder="t('invitePlaceholder')"
          required
        >
      </div>
      <div>
        <label class="label" for="reg-name">{{ t('displayName') }} <span class="normal-case tracking-normal opacity-60">({{ t('optional') }})</span></label>
        <input id="reg-name" v-model="displayName" class="field" type="text" autocomplete="name" maxlength="60">
      </div>
      <div>
        <label class="label" for="reg-username">{{ t('username') }}</label>
        <input
          id="reg-username"
          v-model="username"
          class="field"
          type="text"
          autocomplete="username"
          autocapitalize="none"
          spellcheck="false"
          required
        >
      </div>
      <div>
        <label class="label" for="reg-password">{{ t('password') }}</label>
        <div class="relative">
          <input
            id="reg-password"
            v-model="password"
            class="field pr-11"
            :type="showPw ? 'text' : 'password'"
            autocomplete="new-password"
            minlength="6"
            required
          >
          <button
            type="button"
            class="absolute right-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-white/50 hover:bg-white/10 hover:text-white"
            :aria-label="showPw ? t('hidePassword') : t('showPassword')"
            @click="showPw = !showPw"
          >
            <EyeOff v-if="showPw" class="size-4" />
            <Eye v-else class="size-4" />
          </button>
        </div>
        <p class="mt-1.5 text-xs text-white/40">{{ t('passwordHint') }}</p>
      </div>

      <div v-if="error" class="flex items-start gap-2 rounded-xl border border-[rgba(255,138,122,0.3)] bg-[rgba(255,138,122,0.1)] px-3 py-2.5 text-sm text-[#ffc4b8]">
        <AlertCircle class="mt-0.5 size-4 shrink-0" />
        <span>{{ error }}</span>
      </div>

      <button type="submit" class="btn btn-primary w-full py-3" :disabled="busy">
        <template v-if="busy">{{ t('loading') }}</template>
        <template v-else>{{ t('registerAction') }} <ArrowRight class="size-4" /></template>
      </button>
    </form>

    <div class="mt-5 flex items-center justify-between gap-2 text-sm text-white/50">
      <span>{{ t('haveAccount') }}</span>
      <NuxtLink to="/login" class="font-medium text-[var(--accent)] hover:underline">{{ t('loginLink') }}</NuxtLink>
    </div>
  </div>
</template>
