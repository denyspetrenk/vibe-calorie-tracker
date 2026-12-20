export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const parts = await readMultipartFormData(event)
  if (!parts?.length) {
    throw createError({ statusCode: 400, statusMessage: 'No files uploaded', message: 'Choose one or more Cronometer CSV files.' })
  }

  let mode = 'preview'
  let replace = false
  const files: Array<{ name: string; text: string }> = []

  for (const part of parts) {
    if (part.filename) {
      if (!part.data?.length) continue
      if (part.data.length > 60 * 1024 * 1024) {
        throw createError({ statusCode: 413, statusMessage: 'File too large', message: `${part.filename} is too large.` })
      }
      files.push({ name: part.filename, text: part.data.toString('utf8') })
    } else if (part.name === 'mode') {
      mode = part.data.toString('utf8').trim()
    } else if (part.name === 'replace') {
      replace = part.data.toString('utf8').trim() === '1'
    }
  }

  if (!files.length) {
    throw createError({ statusCode: 400, statusMessage: 'No files uploaded', message: 'Choose one or more Cronometer CSV files.' })
  }
  if (files.length > 12) {
    throw createError({ statusCode: 400, statusMessage: 'Too many files', message: 'Upload at most 12 CSV files at once.' })
  }

  if (mode === 'commit') {
    return commitCronometerFiles(user.id, files, replace, appTimezone(event))
  }
  return previewCronometerFiles(files, appTimezone(event))
})
