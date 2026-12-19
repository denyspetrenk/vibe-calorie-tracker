export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

export const MAX_IMAGE_SIDE = 1024
export const MAX_COMPRESSED_BYTES = 600 * 1024
const TARGET_QUALITY = 0.8

export interface CompressedImage {
  /** Compressed JPEG blob — EXIF and other metadata are stripped by the canvas pipeline. */
  blob: Blob
  previewUrl: string
  dataBase64: string
  mimeType: 'image/jpeg'
  bytes: number
  width: number
  height: number
}

interface ImageSource {
  source: CanvasImageSource
  width: number
  height: number
  close: () => void
}

export function isAllowedImageType(type: string): boolean {
  return (ALLOWED_IMAGE_TYPES as readonly string[]).includes(type)
}

function loadImageSource(file: File): Promise<ImageSource> {
  if (typeof createImageBitmap === 'function') {
    return createImageBitmap(file, { imageOrientation: 'from-image' })
      .then((bitmap) => ({
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        close: () => bitmap.close(),
      }))
      .catch(() => loadImageElement(file))
  }
  return loadImageElement(file)
}

function loadImageElement(file: File): Promise<ImageSource> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        close: () => URL.revokeObjectURL(url),
      })
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('image-read-failed'))
    }
    img.src = url
  })
}

function canvasToJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new Error('image-compress-failed'))
      },
      'image/jpeg',
      quality,
    )
  })
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = String(reader.result || '')
      const comma = result.indexOf(',')
      resolve(comma >= 0 ? result.slice(comma + 1) : result)
    }
    reader.onerror = () => reject(new Error('image-read-failed'))
    reader.readAsDataURL(blob)
  })
}

/**
 * Resize to max 1024px on the longest side, re-encode as JPEG at quality 0.8
 * (lowering quality/size only if needed), and strip EXIF by redrawing to canvas.
 * Runs entirely in the browser; only the compressed bytes leave the device.
 */
export async function compressImageFile(file: File): Promise<CompressedImage> {
  if (!isAllowedImageType(file.type)) throw new Error('unsupported-type')

  const loaded = await loadImageSource(file)
  try {
    if (!loaded.width || !loaded.height) throw new Error('image-read-failed')

    let maxSide = MAX_IMAGE_SIDE
    let quality = TARGET_QUALITY
    let blob: Blob | null = null
    let width = loaded.width
    let height = loaded.height

    for (let attempt = 0; attempt < 7; attempt++) {
      const scale = Math.min(1, maxSide / Math.max(loaded.width, loaded.height))
      width = Math.max(1, Math.round(loaded.width * scale))
      height = Math.max(1, Math.round(loaded.height * scale))

      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('image-compress-failed')
      // Flatten transparency onto white so JPEG output stays clean.
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, width, height)
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(loaded.source, 0, 0, width, height)

      blob = await canvasToJpeg(canvas, quality)
      if (blob.size <= MAX_COMPRESSED_BYTES) break

      if (quality > 0.5) {
        quality = Math.max(0.5, quality - 0.1)
      } else {
        maxSide = Math.max(512, Math.round(maxSide * 0.82))
        quality = 0.65
      }
    }

    if (!blob || blob.size > MAX_COMPRESSED_BYTES) throw new Error('image-too-large')
    const dataBase64 = await blobToBase64(blob)

    return {
      blob,
      previewUrl: URL.createObjectURL(blob),
      dataBase64,
      mimeType: 'image/jpeg',
      bytes: blob.size,
      width,
      height,
    }
  } finally {
    loaded.close()
  }
}
