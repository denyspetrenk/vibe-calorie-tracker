import type { AiAnalyzeResponse } from '~~/shared/types'

export default defineEventHandler(async (event): Promise<AiAnalyzeResponse> => {
  const user = getSessionUser(event)
  if (!user) {
    const accept = String(getHeader(event, 'accept-language') || '').toLowerCase()
    const locale = accept.startsWith('uk') ? 'uk' : 'en'
    const message = locale === 'uk'
      ? 'Увійдіть, щоб скористатися AI-аналізом.'
      : 'Please sign in to use AI analysis.'
    throw createError({
      statusCode: 401,
      statusMessage: 'unauthorized',
      message,
      data: { code: 'unauthorized', message },
    })
  }

  const settings = getSettings(user.id)
  const locale = settings.locale === 'uk' ? 'uk' : 'en'

  let body: unknown = null
  try {
    body = await readBody(event)
  } catch {
    body = null
  }

  const input = parseAiAnalyzeInput(body, locale, appTimezone(event))
  return await analyzeWithGemini(event, user, input)
})
