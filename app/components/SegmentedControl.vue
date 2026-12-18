<script setup lang="ts">
interface Option { value: string; label: string }

const props = withDefaults(defineProps<{
  modelValue: string
  options: Option[]
  size?: 'sm' | 'md'
}>(), { size: 'md' })

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
</script>

<template>
  <div class="no-scrollbar inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-white/10 bg-black/25 p-1">
    <button
      v-for="opt in props.options"
      :key="opt.value"
      type="button"
      class="shrink-0 rounded-full font-medium transition-all duration-200"
      :class="[
        props.size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-3.5 py-1.5 text-[13px]',
        props.modelValue === opt.value
          ? 'bg-[var(--accent)] text-[#10170d] shadow-[0_4px_14px_-4px_rgba(201,247,126,0.6)]'
          : 'text-[var(--color-boo-muted)] hover:text-white',
      ]"
      @click="emit('update:modelValue', opt.value)"
    >
      {{ opt.label }}
    </button>
  </div>
</template>
