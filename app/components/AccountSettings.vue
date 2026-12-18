<script setup lang="ts">
import { LogOut, Copy, Check, Share2, Leaf, ShieldCheck, AlertTriangle } from '@lucide/vue'

const APP_VERSION = '1.0.0'

const { t, formatDate } = useI18n()
const auth = useAuth()
const toast = useToast()

const confirming = ref(false)
const leaving = ref(false)
const copied = ref(false)
const inviteUrl = ref('')

const user = computed(() => auth.user.value)
const inviteCode = computed(() => auth.inviteCode.value || '')
const inviteText = computed(() => {
  const code = inviteCode.value
  return `${t('registerTitle')} — CaloriBOO\n${inviteUrl.value}\n${t('inviteCode')}: ${code}`
})

onMounted(() => {
  if (typeof window !== 'undefined') {
    const base = `${window.location.origin}/register`
    inviteUrl.value = inviteCode.value ? `${base}?code=${encodeURIComponent(inviteCode.value)}` : base
  }
})

async function copyInvite() {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(inviteText.value)
    } else {
      const ta = document.createElement('textarea')
      ta.value = inviteText.value
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    copied.value = true
    toast.success(t('inviteCopied'))
    setTimeout(() => { copied.value = false }, 2200)
  } catch {
    toast.error(t('error'))
  }
}

async function logout() {
  if (!confirming.value) { confirming.value = true; return }
  leaving.value = true
  await auth.logout()
  toast.info(t('loggedOut'))
  await navigateTo('/login')
  leaving.value = false
}

const memberSince = computed(() => {
  const u = user.value as any
  if (!u?.createdAt) return null
  const d = String(u.createdAt).slice(0, 10)
  return isValidISO(d) ? formatDate(d, { month: 'long', day: 'numeric', year: 'numeric' }) : null
})
</script>

<template>
  <div class="space-y-4">
    <!-- Account -->
    <section class="glass p-5 sm:p-6 fade-up">
      <div class="flex items-start gap-3">
        <span class="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[rgba(255,159,138,0.14)] text-[#ff9f8a]">
          <ShieldCheck class="size-5" />
        </span>
        <div class="min-w-0 flex-1">
          <h2 class="font-serif text-[22px] leading-tight">{{ t('accountTitle') }}</h2>
          <p class="mt-0.5 text-xs text-white/45">{{ t('accountSubtitle', { username: user?.username || '' }) }}</p>
          <p v-if="user?.displayName" class="mt-0.5 text-xs text-white/55">{{ user.displayName }}</p>
          <p v-if="memberSince" class="mt-0.5 text-[11px] text-white/35">{{ t('memberSince', { date: memberSince }) }}</p>
        </div>
        <span class="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-medium text-white/50 sm:inline-flex">
          <i class="size-1.5 rounded-full bg-[var(--accent)] shadow-[0_0_8px_var(--accent)]" />{{ t('statusOnline') }}
        </span>
      </div>

      <div class="mt-4 flex flex-wrap items-center gap-2">
        <template v-if="confirming">
          <span class="flex items-center gap-1.5 text-sm text-[#ffc4b8]">
            <AlertTriangle class="size-4" />{{ t('logoutConfirm') }}
          </span>
          <button type="button" class="btn btn-danger !py-2" :disabled="leaving" @click="logout">
            <LogOut class="size-4" />{{ t('logout') }}
          </button>
          <button type="button" class="btn btn-ghost !py-2" @click="confirming = false">{{ t('cancel') }}</button>
        </template>
        <button v-else type="button" class="btn btn-ghost !py-2" @click="confirming = true">
          <LogOut class="size-4" />{{ t('logout') }}
        </button>
      </div>
    </section>

    <!-- Invite -->
    <section v-if="inviteCode" class="glass p-5 sm:p-6 fade-up">
      <div class="flex items-start gap-3">
        <span class="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[rgba(199,179,255,0.14)] text-[#c7b3ff]">
          <Share2 class="size-5" />
        </span>
        <div class="min-w-0 flex-1">
          <h2 class="font-serif text-[22px] leading-tight">{{ t('inviteTitle') }}</h2>
          <p class="mt-0.5 text-xs leading-relaxed text-white/45">{{ t('inviteSubtitle') }}</p>
        </div>
      </div>

      <div class="mt-4 grid gap-2.5 sm:grid-cols-2">
        <div class="rounded-2xl border border-white/10 bg-black/20 px-3.5 py-2.5">
          <p class="label !mb-1 !text-[10px]">{{ t('inviteCodeShown') }}</p>
          <p class="num select-all text-lg font-semibold tracking-[0.08em] text-[var(--accent)]">{{ inviteCode }}</p>
        </div>
        <div class="min-w-0 rounded-2xl border border-white/10 bg-black/20 px-3.5 py-2.5">
          <p class="label !mb-1 !text-[10px]">{{ t('inviteUrl') }}</p>
          <p class="truncate text-sm font-medium text-white/80">{{ inviteUrl }}</p>
        </div>
      </div>
      <button type="button" class="btn btn-ghost mt-3" @click="copyInvite">
        <Check v-if="copied" class="size-4 text-[var(--accent)]" />
        <Copy v-else class="size-4" />
        {{ t('copyInvite') }}
      </button>
    </section>

    <!-- About -->
    <section class="glass p-5 sm:p-6 fade-up">
      <div class="flex items-start gap-3">
        <span class="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[rgba(201,247,126,0.14)] text-[var(--accent)]">
          <Leaf class="size-5" />
        </span>
        <div class="min-w-0 flex-1">
          <h2 class="font-serif text-[22px] leading-tight">{{ t('aboutTitle') }}</h2>
          <p class="mt-1 text-xs leading-relaxed text-white/50">{{ t('aboutBody', { version: APP_VERSION }) }}</p>
        </div>
      </div>
    </section>
  </div>
</template>
