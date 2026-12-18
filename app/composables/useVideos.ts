import type { VideoItem } from '~~/shared/types'

export function useVideos() {
  const videos = useState<VideoItem[]>('videos', () => [])
  const loaded = useState<boolean>('videos-loaded', () => false)
  const loading = useState<boolean>('videos-loading', () => false)

  async function load(force = false) {
    if (loading.value) return
    if (loaded.value && !force) return
    loading.value = true
    try {
      const res = await $fetch<{ videos: VideoItem[] }>('/api/videos')
      videos.value = res.videos
      loaded.value = true
    } catch {
      // keep whatever we had
    } finally {
      loading.value = false
    }
  }

  return { videos, loaded, loading, load }
}

export function useBackgroundDate() {
  return useState<string>('bg-date', () => todayISO())
}
