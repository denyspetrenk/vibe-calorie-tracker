<script setup lang="ts">
import { Check, AlertCircle, Info, X } from '@lucide/vue'

const { toasts, dismiss } = useToast()
</script>

<template>
  <Teleport to="body">
    <div class="pointer-events-none fixed inset-x-0 bottom-24 z-[100] flex flex-col items-center gap-2 px-4 sm:bottom-8">
      <TransitionGroup name="toast">
        <div
          v-for="toast in toasts"
          :key="toast.id"
          class="pointer-events-auto flex max-w-md items-center gap-2.5 rounded-2xl border px-4 py-2.5 text-sm font-medium shadow-2xl backdrop-blur-xl"
          :class="toast.type === 'error'
            ? 'border-[rgba(255,138,122,0.4)] bg-[rgba(60,22,18,0.92)] text-[#ffd6cf]'
            : toast.type === 'info'
              ? 'border-white/15 bg-[rgba(18,28,23,0.92)] text-white'
              : 'border-[rgba(201,247,126,0.35)] bg-[rgba(18,28,20,0.94)] text-[#e7ffc0]'"
          role="status"
        >
          <Check v-if="toast.type === 'success'" class="size-4 shrink-0 text-[var(--accent)]" />
          <AlertCircle v-else-if="toast.type === 'error'" class="size-4 shrink-0 text-[#ff9f8a]" />
          <Info v-else class="size-4 shrink-0 text-white/70" />
          <span class="min-w-0">{{ toast.message }}</span>
          <button type="button" class="ml-1 opacity-60 hover:opacity-100" @click="dismiss(toast.id)">
            <X class="size-3.5" />
          </button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<style scoped>
.toast-enter-active, .toast-leave-active { transition: all 220ms ease; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(8px) scale(0.97); }
</style>
