import { computeTargets } from '~~/shared/units'
export default defineEventHandler(async (event) => {
  if (hasUsers()) {
    throw createError({ statusCode: 403, statusMessage: 'Already set up', message: 'CaloriBOO is already set up. Please sign in.' })
  }
  const body = await readBody(event)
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
