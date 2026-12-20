<script setup lang="ts">
import {
  Database, UploadCloud, Download, FileSpreadsheet, CheckCircle2, AlertTriangle, RotateCw, ArrowLeft, LoaderCircle,
} from '@lucide/vue'

const { t, formatDate, formatNumber } = useI18n()
const toast = useToast()
const todayKey = useTodayKey()

type ImportType = 'servings' | 'exercises' | 'biometrics' | 'dailysummary' | 'unknown'

interface PreviewFile {
  name: string
  type: ImportType
  rows: number
  skipped: number
  errors: string[]
  servings: number
  exercises: number
  weights: number
  daily: number
  dayCount: number
  firstDay: string | null
  lastDay: string | null
  sampleFoods: string[]
}
interface PreviewResult {
  files: PreviewFile[]
  totals: { servings: number; exercises: number; weights: number; daily: number }
}
interface CommitResult {
  imported: { servings: number; exercises: number; weights: number; daily: number }
  skipped: { servings: number; exercises: number }
  errors: string[]
}

const step = ref<'idle' | 'previewing' | 'preview' | 'importing' | 'done'>('idle')
const files = ref<File[]>([])
const preview = ref<PreviewResult | null>(null)
const result = ref<CommitResult | null>(null)
const replace = ref(false)
const error = ref('')
const dragOver = ref(false)
const csvInput = ref<HTMLInputElement | null>(null)

const typeLabels = computed<Record<ImportType, string>>(() => ({
  servings: t('importTypeServings'),
  exercises: t('importTypeExercises'),
  biometrics: t('importTypeBiometrics'),
  dailysummary: t('importTypeDailysummary'),
  unknown: t('importTypeUnknown'),
}))

const hasAnyRows = computed(() => {
  const tot = preview.value?.totals
  return !!tot && (tot.servings + tot.exercises + tot.weights + tot.daily) > 0
})

function reset() {
  step.value = 'idle'
  files.value = []
  preview.value = null
  result.value = null
  replace.value = false
  error.value = ''
  if (csvInput.value) csvInput.value.value = ''
}

function buildForm(mode: 'preview' | 'commit') {
  const fd = new FormData()
  for (const f of files.value) fd.append('files', f, f.name)
  fd.append('mode', mode)
  fd.append('replace', replace.value ? '1' : '0')
  return fd
}

async function choose(fileList: FileList | File[] | null) {
  if (!fileList) return
  const picked = Array.from(fileList).filter((f) => f.size > 0)
  if (!picked.length) return
  if (picked.length > 12) {
    toast.error(t('error'))
    return
  }
  files.value = picked
  error.value = ''
  step.value = 'previewing'
  try {
    const res = await $fetch<PreviewResult>('/api/import/cronometer', {
      method: 'POST',
      body: buildForm('preview'),
    })
    preview.value = res
    step.value = 'preview'
  } catch (err) {
    error.value = apiErrorMessage(err, t('error'))
    step.value = 'idle'
    files.value = []
    if (csvInput.value) csvInput.value.value = ''
  }
}

function onPick(e: Event) {
  choose((e.target as HTMLInputElement).files)
}

function onDrop(e: DragEvent) {
  dragOver.value = false
  choose(e.dataTransfer?.files || null)
}

async function commit() {
  if (step.value === 'importing') return
  step.value = 'importing'
  error.value = ''
  try {
    const res = await $fetch<CommitResult>('/api/import/cronometer', {
      method: 'POST',
      body: buildForm('commit'),
    })
    result.value = res
    step.value = 'done'
    toast.success(t('importDone'))
  } catch (err) {
    error.value = apiErrorMessage(err, t('error'))
    step.value = 'preview'
  }
}

// ---- Export ----
const exporting = ref(false)

async function downloadExport() {
  if (exporting.value) return
  exporting.value = true
  try {
    const blob = await $fetch<Blob>('/api/export', { responseType: 'blob' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    const stamp = todayKey.value.replaceAll('-', '')
    a.href = url
    a.download = `caloriboo-export-${stamp}.zip`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 3000)
    toast.success(t('exportStarted'))
  } catch (err) {
    toast.error(apiErrorMessage(err, t('error')))
  } finally {
    exporting.value = false
  }
}

function dayRange(f: PreviewFile) {
  if (!f.firstDay || !f.lastDay) return ''
  const a = formatDate(f.firstDay, { month: 'short', day: 'numeric', year: 'numeric' })
  const b = formatDate(f.lastDay, { month: 'short', day: 'numeric', year: 'numeric' })
  return a === b ? a : t('importFromTo', { from: a, to: b })
}
</script>

<template>
  <section class="glass p-5 sm:p-6 fade-up">
    <div class="flex items-start gap-3">
      <span class="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[rgba(255,211,138,0.14)] text-[#ffd38a]">
        <Database class="size-5" />
      </span>
      <div class="min-w-0 flex-1">
        <h2 class="font-serif text-[22px] leading-tight">{{ t('dataTitle') }}</h2>
        <p class="mt-0.5 text-xs leading-relaxed text-white/45">{{ t('dataSubtitle') }}</p>
      </div>
    </div>

    <!-- IMPORT -->
    <div class="mt-5">
      <h3 class="text-sm font-semibold">{{ t('importTitle') }}</h3>
      <p class="mt-1 text-xs leading-relaxed text-white/45">{{ t('importHint') }}</p>

      <input
        ref="csvInput"
        type="file"
        accept=".csv,text/csv"
        multiple
        class="hidden"
        @change="onPick"
      >

      <!-- IDLE -->
      <div
        v-if="step === 'idle'"
        class="mt-3 flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-6 text-center transition-colors"
        :class="dragOver ? 'border-[var(--accent)] bg-[rgba(201,247,126,0.08)]' : 'border-white/15 bg-black/10'"
        @dragover.prevent="dragOver = true"
        @dragleave.prevent="dragOver = false"
        @drop.prevent="onDrop"
      >
        <span class="flex size-10 items-center justify-center rounded-full bg-white/[0.07] text-white/60">
          <UploadCloud class="size-4" />
        </span>
        <p class="text-sm font-medium">{{ t('importChoose') }}</p>
        <p class="text-[11px] text-white/40">servings.csv · exercises.csv · biometrics.csv · dailysummary.csv</p>
        <button type="button" class="btn btn-ghost mt-1 !py-2 text-xs" @click="csvInput?.click()">
          <FileSpreadsheet class="size-3.5" />{{ t('importChoose') }}
        </button>
        <div v-if="error" class="mt-1 flex items-center gap-2 text-xs text-[#ffb4a6]">
          <AlertTriangle class="size-3.5 shrink-0" />{{ error }}
        </div>
      </div>

      <!-- PREVIEWING -->
      <div v-else-if="step === 'previewing'" class="mt-3 flex items-center gap-3 rounded-2xl border border-white/10 bg-black/15 px-4 py-4">
        <LoaderCircle class="size-4 shrink-0 animate-spin text-[var(--accent)]" />
        <div class="min-w-0">
          <p class="text-sm font-medium">{{ t('importPreview') }}</p>
          <p class="num truncate text-xs text-white/40">{{ files.length }} · {{ t('importFilesChosen', { n: files.length }) }}</p>
        </div>
      </div>

      <!-- PREVIEW -->
      <div v-else-if="step === 'preview' && preview" class="mt-3 space-y-3">
        <div class="space-y-2">
          <div
            v-for="f in preview.files"
            :key="f.name"
            class="rounded-2xl border border-white/[0.08] bg-black/15 px-3.5 py-3"
          >
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <p class="truncate text-sm font-medium">{{ f.name }}</p>
                <p class="mt-0.5 text-[11px] text-white/40">
                  {{ typeLabels[f.type] }} · {{ f.rows }} {{ t('importRows') }}
                  <template v-if="f.skipped > 0"> · {{ f.skipped }} {{ t('importSkipped') }}</template>
                </p>
              </div>
              <span class="chip shrink-0 !py-1 !text-[10px]" :class="f.type === 'unknown' ? '!text-[#ffb4a6]' : ''">
                {{ typeLabels[f.type] }}
              </span>
            </div>
            <div class="num mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-white/55">
              <span v-if="f.servings > 0">{{ t('importTypeServings') }}: {{ f.servings }}</span>
              <span v-if="f.exercises > 0">{{ t('importTypeExercises') }}: {{ f.exercises }}</span>
              <span v-if="f.weights > 0">{{ t('importTypeBiometrics') }}: {{ f.weights }}</span>
              <span v-if="f.daily > 0">{{ t('importTypeDailysummary') }}: {{ f.daily }}</span>
              <span v-if="f.dayCount > 0">{{ f.dayCount }} {{ t('importDays') }}</span>
            </div>
            <p v-if="dayRange(f)" class="num mt-1 text-[11px] text-white/35">{{ dayRange(f) }}</p>
            <p v-if="f.type === 'unknown'" class="mt-2 text-[11px] leading-relaxed text-[#ffb4a6]">
              {{ f.errors[0] || t('importTypeUnknown') }}
            </p>
            <p v-for="(e, i) in f.errors.filter(Boolean).slice(0, 2)" :key="i" class="mt-1 text-[11px] text-[#ffb4a6]">{{ e }}</p>
          </div>
        </div>

        <div v-if="!hasAnyRows" class="flex items-start gap-2 rounded-xl border border-[rgba(255,138,122,0.3)] bg-[rgba(255,138,122,0.1)] px-3 py-2.5 text-xs text-[#ffc4b8]">
          <AlertTriangle class="mt-0.5 size-3.5 shrink-0" />
          <span>{{ t('importNothing') }}</span>
        </div>

        <template v-else>
          <div class="rounded-2xl border border-white/10 bg-black/15 p-3.5">
            <p class="label !mb-2">{{ t('importConfirmTitle') }}</p>
            <div class="num grid grid-cols-2 gap-2 text-xs text-white/65 sm:grid-cols-4">
              <span>{{ t('importTypeServings') }}: <b class="text-white">{{ preview.totals.servings }}</b></span>
              <span>{{ t('importTypeExercises') }}: <b class="text-white">{{ preview.totals.exercises }}</b></span>
              <span>{{ t('importTypeBiometrics') }}: <b class="text-white">{{ preview.totals.weights }}</b></span>
              <span>{{ t('importTypeDailysummary') }}: <b class="text-white">{{ preview.totals.daily }}</b></span>
            </div>
          </div>

          <label class="flex cursor-pointer items-start gap-3 rounded-2xl border border-white/10 bg-black/15 p-3.5">
            <input v-model="replace" type="checkbox" class="mt-0.5 size-4 shrink-0 accent-[var(--accent)]">
            <span>
              <span class="block text-sm font-medium">{{ t('importReplace') }}</span>
              <span class="mt-0.5 block text-[11px] leading-relaxed text-white/45">{{ t('importReplaceHint') }}</span>
            </span>
          </label>
          <p v-if="replace" class="flex items-start gap-2 text-[11px] leading-relaxed text-[#ffd38a]">
            <AlertTriangle class="mt-0.5 size-3.5 shrink-0" />{{ t('importConfirmOverwrite') }}
          </p>

          <div v-if="error" class="rounded-xl border border-[rgba(255,138,122,0.3)] bg-[rgba(255,138,122,0.1)] px-3 py-2.5 text-sm text-[#ffc4b8]">{{ error }}</div>

          <div class="flex flex-wrap gap-2">
            <button type="button" class="btn btn-ghost" @click="reset">
              <ArrowLeft class="size-4" />{{ t('importAgain') }}
            </button>
            <button type="button" class="btn btn-primary flex-1 sm:flex-none sm:px-8" @click="commit">
              <CheckCircle2 class="size-4" />
              {{ t('importConfirm') }}
            </button>
          </div>
        </template>
      </div>

      <!-- IMPORTING overlay state (kept in same block) -->
      <div v-else-if="step === 'importing' && preview" class="mt-3 flex items-center gap-3 rounded-2xl border border-white/10 bg-black/15 px-4 py-4">
        <LoaderCircle class="size-4 shrink-0 animate-spin text-[var(--accent)]" />
        <p class="text-sm font-medium">{{ t('loading') }}</p>
      </div>

      <!-- DONE -->
      <div v-else-if="step === 'done' && result" class="mt-3 space-y-3">
        <div class="rounded-2xl border border-[rgba(201,247,126,0.3)] bg-[rgba(201,247,126,0.08)] p-4">
          <div class="flex items-center gap-2 text-sm font-semibold text-[var(--accent)]">
            <CheckCircle2 class="size-4" />{{ t('importDone') }}
          </div>
          <p class="num mt-2 text-sm text-white/75">
            {{ t('importResult', {
              s: formatNumber(result.imported.servings),
              e: formatNumber(result.imported.exercises),
              w: formatNumber(result.imported.weights),
              d: formatNumber(result.imported.daily),
            }) }}
          </p>
          <p v-if="result.skipped.servings + result.skipped.exercises > 0" class="num mt-1 text-xs text-white/45">
            {{ t('importSkippedResult', { n: result.skipped.servings + result.skipped.exercises }) }}
          </p>
        </div>
        <div v-if="result.errors.length" class="rounded-2xl border border-[rgba(255,159,138,0.3)] bg-[rgba(255,159,138,0.08)] p-3.5">
          <p class="flex items-center gap-2 text-xs font-semibold text-[#ffb4a6]"><AlertTriangle class="size-3.5" />{{ t('importErrors') }}</p>
          <ul class="mt-1.5 list-disc space-y-0.5 pl-4 text-[11px] leading-relaxed text-white/60">
            <li v-for="(e, i) in result.errors.slice(0, 8)" :key="i">{{ e }}</li>
          </ul>
        </div>
        <button type="button" class="btn btn-ghost" @click="reset">
          <RotateCw class="size-4" />{{ t('importAgain') }}
        </button>
      </div>
    </div>

    <!-- EXPORT -->
    <div class="mt-6 border-t border-white/10 pt-5">
      <h3 class="text-sm font-semibold">{{ t('exportTitle') }}</h3>
      <p class="mt-1 text-xs leading-relaxed text-white/45">{{ t('exportHint') }}</p>
      <button type="button" class="btn btn-ghost mt-3" :disabled="exporting" @click="downloadExport">
        <LoaderCircle v-if="exporting" class="size-4 animate-spin" />
        <Download v-else class="size-4" />
        {{ exporting ? t('exporting') : t('exportButton') }}
      </button>
    </div>
  </section>
</template>
