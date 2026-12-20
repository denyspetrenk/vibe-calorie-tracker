<script setup lang="ts">
import { X } from '@lucide/vue'

const props = withDefaults(defineProps<{
  open: boolean
  title?: string
  subtitle?: string
  wide?: boolean
  closeOnBackdrop?: boolean
}>(), { wide: false, closeOnBackdrop: true })

const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()

function onBackdrop() {
  if (props.closeOnBackdrop) emit('close')
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.open) emit('close')
}

watch(() => props.open, (open) => {
  if (typeof document === 'undefined') return
  document.body.style.overflow = open ? 'hidden' : ''
})

onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  if (typeof document !== 'undefined') document.body.style.overflow = ''
})
</script>

<template>
  <Teleport to="body">
    <Transition name="sheet-fade">
      <div
        v-if="open"
        class="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-6"
        role="dialog"
        aria-modal="true"
      >
        <div class="absolute inset-0 bg-black/65" @click="onBackdrop" />
        <div
          class="sheet-panel sheet-in relative flex max-h-[93dvh] w-full flex-col overflow-hidden rounded-t-[28px] sm:max-h-[88dvh] sm:rounded-[28px]"
          :class="wide ? 'sm:max-w-2xl' : 'sm:max-w-lg'"
        >
          <div class="flex shrink-0 items-start gap-3 px-5 pb-3 pt-4 sm:px-6 sm:pt-5">
            <div class="min-w-0 flex-1">
              <slot name="header">
                <h2 class="truncate text-lg font-semibold">{{ title }}</h2>
                <p v-if="subtitle" class="mt-0.5 text-xs muted">{{ subtitle }}</p>
              </slot>
            </div>
            <button type="button" class="icon-btn -mr-1 -mt-1 size-9" :aria-label="t('close')" @click="emit('close')">
              <X class="size-4" />
            </button>
          </div>
          <div
            class="scroll-thin min-h-0 flex-1 overflow-y-auto px-5 sm:px-6"
            :class="$slots.footer ? 'pb-5 sm:pb-6' : 'pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-6'"
          >
            <slot />
          </div>
          <div v-if="$slots.footer" class="shrink-0 px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 sm:px-6 sm:pb-6">
            <slot name="footer" />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
