import type { AiAdviceResponse } from '~~/shared/types'

export default defineEventHandler(async (event): Promise<AiAdviceResponse> => {
  const user = getSessionUser(event)
  if (!user) {
    const accept = String(getHeader(event, 'accept-language') || '').toLowerCase()
    const resolved = accept.startsWith('uk') ? 'uk' : 'en'
    const message = resolved === 'uk'
      ? 'Увійдіть, щоб скористатися AI-порадником.'
      : 'Please sign in to use the AI Coach.'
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

  const input = parseAiAdviceInput(body, locale, appTimezone(event))
  return await adviseWithGemini(event, user, input)
})
