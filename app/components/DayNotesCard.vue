<script setup lang="ts">
import {
  NotebookPen, Pencil, Trash2, LoaderCircle, Save, X, ChevronDown,
} from '@lucide/vue'
import type { DayNote } from '~~/shared/types'
import type { MessageKey } from '~/i18n/en'

const props = defineProps<{
  notes: DayNote[]
  date: string
}>()
const emit = defineEmits<{ changed: [] }>()

const { t, locale, mealLabel } = useI18n()
const toast = useToast()

const MAX_TITLE = 160
const MAX_CONTENT = 8000
const LONG_PREVIEW = 140

const expanded = ref<number[]>([])
const editingId = ref<number | null>(null)
const editTitle = ref('')
const editContent = ref('')
const editSaving = ref(false)
const editError = ref('')
const confirmDeleteId = ref<number | null>(null)
const deletingId = ref<number | null>(null)

watch(() => props.date, () => {
  expanded.value = []
  editingId.value = null
  editTitle.value = ''
  editContent.value = ''
  editError.value = ''
  confirmDeleteId.value = null
  deletingId.value = null
})

function kindLabel(note: DayNote): string {
  const key: MessageKey = note.kind === 'meal_suggestion'
    ? 'coachNoteMealBadge'
    : note.kind === 'day_summary'
      ? 'coachNoteSummaryBadge'
      : 'coachNoteCustomBadge'
  return t(key)
}

function badgeClass(note: DayNote): string {
  if (note.kind === 'meal_suggestion') return 'border-[rgba(201,247,126,0.4)] bg-[rgba(201,247,126,0.12)] text-[var(--accent)]'
  if (note.kind === 'day_summary') return 'border-[rgba(143,227,196,0.4)] bg-[rgba(143,227,196,0.12)] text-[#8fe3c4]'
  return 'border-white/15 bg-white/[0.06] text-white/60'
}

function formatTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(locale.value === 'uk' ? 'uk-UA' : 'en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function isExpanded(id: number): boolean {
  return expanded.value.includes(id)
}

function toggleExpanded(id: number) {
  expanded.value = isExpanded(id)
    ? expanded.value.filter((value) => value !== id)
    : [...expanded.value, id]
}

function isLong(note: DayNote): boolean {
  return note.content.length > LONG_PREVIEW || note.content.includes('\n')
}

function startEdit(note: DayNote) {
  confirmDeleteId.value = null
  editingId.value = note.id
  editTitle.value = note.title
  editContent.value = note.content
  editError.value = ''
  if (!isExpanded(note.id)) toggleExpanded(note.id)
}

function cancelEdit() {
  editingId.value = null
  editTitle.value = ''
  editContent.value = ''
  editError.value = ''
}

async function saveEdit(note: DayNote) {
  if (editSaving.value) return
  const content = editContent.value.trim()
  if (!content) {
    editError.value = t('coachNoteContentRequired')
    return
  }
  editSaving.value = true
  editError.value = ''
  try {
    await $fetch(`/api/notes/${note.id}`, {
      method: 'PATCH',
      body: { title: editTitle.value.trim(), content },
    })
    toast.success(t('coachNoteSaved'))
    editingId.value = null
    emit('changed')
  } catch (err) {
    editError.value = apiErrorMessage(err, t('coachNoteSaveFailed'))
  } finally {
    editSaving.value = false
  }
}

function askDelete(note: DayNote) {
  if (deletingId.value) return
  editingId.value = null
  confirmDeleteId.value = confirmDeleteId.value === note.id ? null : note.id
}

async function deleteNote(note: DayNote) {
  if (deletingId.value) return
  deletingId.value = note.id
  try {
    await $fetch(`/api/notes/${note.id}`, { method: 'DELETE' })
    toast.success(t('coachNoteDeleted'))
    confirmDeleteId.value = null
    emit('changed')
  } catch (err) {
    toast.error(apiErrorMessage(err, t('error')))
  } finally {
    deletingId.value = null
  }
}
</script>

<template>
  <section v-if="props.notes.length" class="glass min-w-0 overflow-hidden p-4 sm:p-5" data-testid="day-notes">
    <div class="flex min-w-0 items-center gap-2.5">
      <span class="flex size-8 shrink-0 items-center justify-center rounded-2xl bg-white/[0.06] text-[var(--accent)]">
        <NotebookPen class="size-4" />
      </span>
      <div class="min-w-0 flex-1">
        <h2 class="text-[15px] font-semibold">{{ t('coachNotesTitle') }}</h2>
        <p class="num text-xs text-white/45">{{ t('coachNotesSubtitle', { n: props.notes.length }) }}</p>
      </div>
    </div>

    <div class="mt-3 space-y-2.5">
      <article
        v-for="note in props.notes"
        :key="note.id"
        class="glass-soft min-w-0 p-3.5"
        :data-testid="`day-note-${note.id}`"
      >
        <!-- Edit mode -->
        <div v-if="editingId === note.id" class="min-w-0 space-y-2.5">
          <div class="min-w-0">
            <label class="label" :for="`note-title-${note.id}`">{{ t('coachNoteEditTitle') }}</label>
            <input
              :id="`note-title-${note.id}`"
              v-model="editTitle"
              class="field min-w-0 !py-2 text-sm"
              type="text"
              :maxlength="MAX_TITLE"
            >
          </div>
          <div class="min-w-0">
            <label class="label" :for="`note-content-${note.id}`">{{ t('coachNoteContentLabel') }}</label>
            <textarea
              :id="`note-content-${note.id}`"
              v-model="editContent"
              class="field min-h-[120px] min-w-0 resize-y leading-relaxed"
              rows="5"
              :maxlength="MAX_CONTENT"
            />
          </div>
          <p v-if="editError" class="break-words text-xs text-[#ffc4b8]" role="alert">{{ editError }}</p>
          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              class="btn btn-primary !py-2 text-xs"
              :disabled="editSaving"
              @click="saveEdit(note)"
            >
              <LoaderCircle v-if="editSaving" class="size-3.5 animate-spin" />
              <Save v-else class="size-3.5" />
              {{ editSaving ? t('saving') : t('save') }}
            </button>
            <button
              type="button"
              class="btn btn-ghost !py-2 text-xs"
              :disabled="editSaving"
              @click="cancelEdit"
            >
              <X class="size-3.5" />{{ t('cancel') }}
            </button>
          </div>
        </div>

        <!-- Read mode -->
        <div v-else class="min-w-0">
          <div class="flex min-w-0 items-start justify-between gap-2">
            <div class="min-w-0 flex-1">
              <span
                class="inline-flex max-w-full items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold leading-tight"
                :class="badgeClass(note)"
              >
                <span class="truncate">
                  {{ kindLabel(note) }}<template v-if="note.meal"> · {{ mealLabel(note.meal) }}</template>
                </span>
              </span>
              <h3 class="mt-1.5 break-words text-sm font-semibold leading-snug text-white/90">{{ note.title }}</h3>
              <p class="num mt-0.5 text-[11px] text-white/40">{{ formatTime(note.createdAt) }}</p>
            </div>
            <div class="flex shrink-0 items-center gap-1">
              <button
                type="button"
                class="icon-btn !size-8"
                :aria-label="t('edit')"
                :title="t('edit')"
                @click="startEdit(note)"
              >
                <Pencil class="size-3.5" />
              </button>
              <button
                type="button"
                class="icon-btn !size-8"
                :aria-label="t('delete')"
                :title="t('delete')"
                @click="askDelete(note)"
              >
                <Trash2 class="size-3.5" />
              </button>
            </div>
          </div>

          <p
            class="mt-2 whitespace-pre-line break-words text-[13px] leading-relaxed text-white/70"
            :class="!isExpanded(note.id) && isLong(note) ? 'line-clamp-2' : ''"
          >{{ note.content }}</p>

          <button
            v-if="isLong(note)"
            type="button"
            class="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-white/45 transition-colors hover:text-white/75"
            :aria-expanded="isExpanded(note.id)"
            @click="toggleExpanded(note.id)"
          >
            <ChevronDown class="size-3.5 transition-transform" :class="isExpanded(note.id) ? 'rotate-180' : ''" />
            {{ isExpanded(note.id) ? t('coachNoteShowLess') : t('coachNoteShowMore') }}
          </button>

          <!-- Lightweight inline delete confirmation -->
          <div
            v-if="confirmDeleteId === note.id"
            class="mt-2.5 flex min-w-0 flex-wrap items-center gap-2 rounded-xl border border-[rgba(255,159,138,0.3)] bg-[rgba(255,159,138,0.08)] px-2.5 py-2"
          >
            <span class="min-w-0 text-[11px] text-[#ffc4b8]">{{ t('coachNoteDeleteConfirm') }}</span>
            <button
              type="button"
              class="btn btn-danger !px-2.5 !py-1 text-[11px]"
              :disabled="deletingId === note.id"
              @click="deleteNote(note)"
            >
              <LoaderCircle v-if="deletingId === note.id" class="size-3 animate-spin" />
              <Trash2 v-else class="size-3" />
              {{ t('delete') }}
            </button>
            <button
              type="button"
              class="btn btn-ghost !px-2.5 !py-1 text-[11px]"
              :disabled="deletingId === note.id"
              @click="confirmDeleteId = null"
            >
              {{ t('cancel') }}
            </button>
          </div>
        </div>
      </article>
    </div>
  </section>
</template>
