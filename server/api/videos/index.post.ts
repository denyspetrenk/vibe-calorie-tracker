import { randomUUID } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const MAX_SIZE = 150 * 1024 * 1024
const ALLOWED_EXT: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.ogv': 'video/ogg',
}

export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const parts = await readMultipartFormData(event)
  const file = parts?.find((p) => p.filename && p.data?.length)
  if (!file) {
    throw createError({ statusCode: 400, statusMessage: 'No video file', message: 'Please choose a video file.' })
  }
  if (file.data.length > MAX_SIZE) {
    throw createError({ statusCode: 413, statusMessage: 'File too large', message: 'Videos must be 150 MB or smaller.' })
  }
  const original = String(file.filename || 'clip.mp4').replace(/[\\/]/g, '_').slice(0, 120)
  const ext = (original.match(/\.[a-z0-9]+$/i)?.[0] || '.mp4').toLowerCase()
  const mime = ALLOWED_EXT[ext]
  if (!mime) {
    throw createError({ statusCode: 415, statusMessage: 'Unsupported video', message: 'Use MP4, WebM or MOV video files.' })
  }
  const stored = `${randomUUID()}${ext}`
  writeFileSync(join(dataDir(), 'videos', stored), file.data)

  const db = useDb()
  const res = db.prepare(
    'INSERT INTO videos (user_id, filename, original_name, mime, size, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(user.id, stored, original, mime, file.data.length, new Date().toISOString())
  const row = db.prepare('SELECT * FROM videos WHERE id = ?').get(Number(res.lastInsertRowid)) as Record<string, any>
  return { video: mapVideoRow(row) }
})
