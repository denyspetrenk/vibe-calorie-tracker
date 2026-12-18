<script setup lang="ts">
import { Eye, EyeOff, ArrowRight, AlertCircle } from '@lucide/vue'

definePageMeta({ layout: 'auth' })

const { t } = useI18n()
const auth = useAuth()
const toast = useToast()

const username = ref('')
const password = ref('')
const showPw = ref(false)
const busy = ref(false)
const error = ref('')

async function submit() {
  if (busy.value) return
  error.value = ''
  if (!username.value.trim() || !password.value) {
    error.value = t('wrongCredentials')
    return
  }
  busy.value = true
  try {
    await auth.login(username.value.trim(), password.value)
    toast.success(t('signInSubtitle'))
    await navigateTo('/')
  } catch (err) {
    const status = (err as any)?.statusCode
    error.value = status === 401 ? t('wrongCredentials') : apiErrorMessage(err, t('error'))
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="glass p-6 sm:p-7">
    <h1 class="font-serif text-[28px] leading-tight">{{ t('signIn') }}</h1>
    <p class="mt-1 text-sm text-white/55">{{ t('signInSubtitle') }}</p>

    <form class="mt-6 space-y-4" @submit.prevent="submit">
      <div>
        <label class="label" for="login-username">{{ t('username') }}</label>
        <input
          id="login-username"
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
        <label class="label" for="login-password">{{ t('password') }}</label>
        <div class="relative">
          <input
            id="login-password"
            v-model="password"
            class="field pr-11"
            :type="showPw ? 'text' : 'password'"
            autocomplete="current-password"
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
      </div>

      <div v-if="error" class="flex items-start gap-2 rounded-xl border border-[rgba(255,138,122,0.3)] bg-[rgba(255,138,122,0.1)] px-3 py-2.5 text-sm text-[#ffc4b8]">
        <AlertCircle class="mt-0.5 size-4 shrink-0" />
        <span>{{ error }}</span>
      </div>

      <button type="submit" class="btn btn-primary w-full py-3" :disabled="busy">
        <template v-if="busy">{{ t('loading') }}</template>
        <template v-else>{{ t('signIn') }} <ArrowRight class="size-4" /></template>
      </button>
    </form>

    <div class="mt-5 flex items-center justify-between gap-2 text-sm text-white/50">
      <span>{{ t('noAccount') }}</span>
      <NuxtLink to="/register" class="font-medium text-[var(--accent)] hover:underline">{{ t('createAccount') }}</NuxtLink>
    </div>
  </div>
</template>
