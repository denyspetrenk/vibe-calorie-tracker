import { computeTargets } from '~~/shared/units'
export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const config = useRuntimeConfig(event)
  const expected = String(process.env.APP_INVITE_CODE || config.inviteCode || '').trim().toLowerCase()
  const given = String(body?.inviteCode || '').trim().toLowerCase()

  if (hasUsers()) {
    if (!expected || given !== expected) {
      throw createError({ statusCode: 403, statusMessage: 'Invalid invite code', message: 'That invite code is not correct.' })
    }
  }

  const locale = body?.locale === 'uk' ? 'uk' : 'en'
  const user = createUser({
    username: body?.username,
    password: body?.password,
    displayName: body?.displayName,
    locale,
  })
  createSession(event, user.id)
  const settings = getSettings(user.id)
  return { user, settings, targets: computeTargets(settings) }
})
