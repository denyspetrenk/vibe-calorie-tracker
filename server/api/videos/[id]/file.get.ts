import { createReadStream, statSync } from 'node:fs'
import { join } from 'node:path'

export default defineEventHandler((event) => {
  const user = requireUser(event)
  const id = parseId(getRouterParam(event, 'id'))
  const row = useDb().prepare('SELECT * FROM videos WHERE id = ? AND user_id = ?').get(id, user.id) as Record<string, any> | undefined
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Video not found' })

  const filePath = join(dataDir(), 'videos', String(row.filename))
  let stat
  try { stat = statSync(filePath) } catch {
    throw createError({ statusCode: 404, statusMessage: 'Video file missing' })
  }
  const total = stat.size
  setResponseHeader(event, 'Content-Type', String(row.mime || 'video/mp4'))
  setResponseHeader(event, 'Accept-Ranges', 'bytes')
  setResponseHeader(event, 'Cache-Control', 'private, max-age=86400')
  setResponseHeader(event, 'Content-Disposition', 'inline')

  const range = getHeader(event, 'range')
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim())
    if (match) {
      let start = match[1] ? Number(match[1]) : 0
      let end = match[2] ? Number(match[2]) : total - 1
      if (!match[1] && match[2]) {
        start = Math.max(0, total - Number(match[2]))
        end = total - 1
      }
      if (start > end || start >= total) {
        setResponseStatus(event, 416)
        setResponseHeader(event, 'Content-Range', `bytes */${total}`)
        return ''
      }
      end = Math.min(end, total - 1)
      setResponseStatus(event, 206)
      setResponseHeader(event, 'Content-Range', `bytes ${start}-${end}/${total}`)
      setResponseHeader(event, 'Content-Length', end - start + 1)
      return sendStream(event, createReadStream(filePath, { start, end }))
    }
  }

  setResponseHeader(event, 'Content-Length', total)
  return sendStream(event, createReadStream(filePath))
})
