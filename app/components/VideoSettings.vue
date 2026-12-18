<script setup lang="ts">
import { Film, Upload, Trash2, Check, X, LoaderCircle, Eye } from '@lucide/vue'
import type { VideoItem } from '~~/shared/types'

const { t, formatDate } = useI18n()
const auth = useAuth()
const toast = useToast()
const { videos, load } = useVideos()

const fileInput = ref<HTMLInputElement | null>(null)
const uploading = ref(false)
const uploadIndex = ref(0)
const uploadTotal = ref(0)
const uploadPct = ref(0)
const uploadName = ref('')
const confirmId = ref<number | null>(null)
const deletingId = ref<number | null>(null)
const dragOver = ref(false)

const MAX_SIZE = 150 * 1024 * 1024
const ALLOWED = ['.mp4', '.m4v', '.webm', '.mov', '.ogv']

const enabled = computed(() => auth.settings.value?.videoEnabled !== false)
const dim = computed(() => auth.settings.value?.videoDim ?? 0.35)

onMounted(() => { load(true) })

async function setEnabled(val: boolean) {
  try {
    await auth.updateSettings({ videoEnabled: val })
    if (val) load(true)
  } catch (err) {
    toast.error(apiErrorMessage(err, t('error')))
  }
}

async function setDim(val: number) {
  try {
    await auth.updateSettings({ videoDim: val })
  } catch (err) {
    toast.error(apiErrorMessage(err, t('error')))
  }
}

function humanSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function uploadOne(file: File): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/api/videos')
    xhr.responseType = 'json'
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) uploadPct.value = Math.round((e.loaded / e.total) * 100)
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve()
      else {
        const data = xhr.response
        reject(new Error(data?.message || data?.statusMessage || t('error')))
      }
    }
    xhr.onerror = () => reject(new Error(t('error')))
    const fd = new FormData()
    fd.append('file', file)
    xhr.send(fd)
  })
}

async function handleFiles(fileList: FileList | File[] | null) {
  if (!fileList || uploading.value) return
  const files = Array.from(fileList)
  if (!files.length) return

  const valid: File[] = []
  for (const f of files) {
    const ext = f.name.toLowerCase().match(/\.[a-z0-9]+$/)?.[0] || ''
    if (!ALLOWED.includes(ext)) { toast.error(`${f.name}: ${t('videoBadType')}`); continue }
    if (f.size > MAX_SIZE) { toast.error(`${f.name}: ${t('videoTooLarge')}`); continue }
    valid.push(f)
  }
  if (!valid.length) return

  uploading.value = true
  uploadTotal.value = valid.length
  uploadIndex.value = 0
  uploadPct.value = 0
  let ok = 0
  try {
    for (let i = 0; i < valid.length; i++) {
      uploadIndex.value = i
      uploadName.value = valid[i]!.name
      uploadPct.value = 0
      try {
        await uploadOne(valid[i]!)
        ok++
      } catch (err) {
        toast.error(`${valid[i]!.name}: ${apiErrorMessage(err, t('error'))}`)
      }
    }
    if (ok > 0) {
      toast.success(t('videoUploaded'))
      await load(true)
    }
  } finally {
    uploading.value = false
    uploadName.value = ''
    if (fileInput.value) fileInput.value.value = ''
  }
}

function onPick(e: Event) {
  handleFiles((e.target as HTMLInputElement).files)
}

function onDrop(e: DragEvent) {
  dragOver.value = false
  handleFiles(e.dataTransfer?.files || null)
}

async function removeVideo(id: number) {
  if (confirmId.value !== id) { confirmId.value = id; return }
  deletingId.value = id
  try {
    await $fetch(`/api/videos/${id}`, { method: 'DELETE' })
    toast.success(t('videoDeleted'))
    confirmId.value = null
    await load(true)
  } catch (err) {
    toast.error(apiErrorMessage(err, t('error')))
  } finally {
    deletingId.value = null
  }
}
</script>

<template>
  <section class="glass p-5 sm:p-6 fade-up">
    <div class="flex items-start gap-3">
      <span class="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[rgba(159,216,255,0.14)] text-[#9fd8ff]">
        <Film class="size-5" />
      </span>
      <div class="min-w-0 flex-1">
        <h2 class="font-serif text-[22px] leading-tight">{{ t('backgroundTitle') }}</h2>
        <p class="mt-0.5 text-xs leading-relaxed text-white/45">{{ t('backgroundSubtitle') }}</p>
      </div>
    </div>

    <div class="mt-5 space-y-3">
      <!-- Enable -->
      <label class="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/15 px-4 py-3">
        <span class="flex items-center gap-2.5 text-sm font-medium">
          <Eye class="size-4 text-white/50" />{{ t('videoEnabled') }}
        </span>
        <button
          type="button"
          role="switch"
          :aria-checked="enabled"
          class="relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200"
          :class="enabled ? 'bg-[var(--accent)]' : 'bg-white/15'"
          @click="setEnabled(!enabled)"
        >
          <span
            class="absolute top-0.5 size-5 rounded-full shadow transition-transform duration-200"
            :class="enabled ? 'translate-x-[22px] bg-[var(--on-accent)]' : 'translate-x-0.5 bg-white/85'"
          />
        </button>
      </label>

      <!-- Dim -->
      <div class="rounded-2xl border border-white/10 bg-black/15 px-4 py-3">
        <div class="flex items-center justify-between text-sm">
          <span class="font-medium">{{ t('dimBackground') }}</span>
          <span class="num text-xs text-white/45">{{ Math.round(dim * 100) }}%</span>
        </div>
        <input
          :value="dim"
          type="range"
          min="0"
          max="0.9"
          step="0.05"
          class="dim-range mt-2 w-full"
          :aria-label="t('dimBackground')"
          @change="setDim(Number(($event.target as HTMLInputElement).value))"
        >
      </div>

      <!-- Upload dropzone -->
      <div
        class="relative flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-5 text-center transition-colors"
        :class="dragOver ? 'border-[var(--accent)] bg-[rgba(201,247,126,0.08)]' : 'border-white/15 bg-black/10'"
        @dragover.prevent="dragOver = true"
        @dragleave.prevent="dragOver = false"
        @drop.prevent="onDrop"
      >
        <input
          ref="fileInput"
          type="file"
          accept="video/mp4,video/webm,video/quicktime,video/ogg,.mp4,.m4v,.webm,.mov,.ogv"
          multiple
          class="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-not-allowed"
          :disabled="uploading"
          @change="onPick"
        >
        <template v-if="uploading">
          <LoaderCircle class="size-5 animate-spin text-[var(--accent)]" />
          <p class="text-sm font-medium">
            {{ t('uploadingVideo', { current: uploadIndex + 1, total: uploadTotal, pct: uploadPct }) }}
          </p>
          <p class="max-w-full truncate text-xs text-white/45">{{ uploadName }}</p>
          <div class="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-white/10">
            <div class="h-full rounded-full bg-[var(--accent)] transition-[width] duration-200" :style="{ width: `${uploadPct}%` }" />
          </div>
        </template>
        <template v-else>
          <span class="flex size-10 items-center justify-center rounded-full bg-white/[0.07] text-white/60">
            <Upload class="size-4" />
          </span>
          <p class="text-sm font-medium">{{ t('uploadVideo') }}</p>
          <p class="text-[11px] text-white/40">{{ t('videoHint') }}</p>
        </template>
      </div>

      <!-- List -->
      <div v-if="videos.length" class="space-y-2">
        <div
          v-for="v in videos"
          :key="v.id"
          class="flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.035] px-3.5 py-2.5"
        >
          <span class="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.06] text-white/50">
            <Film class="size-4" />
          </span>
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-medium">{{ v.title }}</p>
            <p class="num text-[11px] text-white/40">{{ humanSize(v.size) }} · {{ formatDate(v.createdAt.slice(0, 10), { month: 'short', day: 'numeric', year: 'numeric' }) }}</p>
          </div>
          <template v-if="confirmId === v.id">
            <button
              type="button"
              class="flex size-8 items-center justify-center rounded-full border border-[rgba(255,159,138,0.4)] bg-[rgba(255,159,138,0.15)] text-[#ffb4a6]"
              :disabled="deletingId === v.id"
              :aria-label="t('delete')"
              @click="removeVideo(v.id)"
            >
              <Check class="size-4" />
            </button>
            <button
              type="button"
              class="flex size-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/60"
              :aria-label="t('cancel')"
              @click="confirmId = null"
            >
              <X class="size-4" />
            </button>
          </template>
          <button
            v-else
            type="button"
            class="flex size-8 shrink-0 items-center justify-center rounded-full text-white/35 transition-colors hover:bg-white/[0.07] hover:text-[#ffb4a6]"
            :aria-label="t('deleteVideo')"
            @click="confirmId = v.id"
          >
            <Trash2 class="size-4" />
          </button>
        </div>
      </div>
      <div v-else class="rounded-2xl border border-dashed border-white/10 px-4 py-5 text-center">
        <p class="text-sm text-white/55">{{ t('noVideos') }}</p>
        <p class="mt-1 text-xs text-white/35">{{ t('noVideosHint') }}</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.dim-range {
  accent-color: var(--accent);
}
</style>
