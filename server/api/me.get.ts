import { computeTargets } from '~~/shared/units'

export default defineEventHandler((event) => {
  const user = getSessionUser(event)
  const usersExist = hasUsers()
  if (!user) {
    return { user: null, hasUsers: usersExist, settings: null, targets: null, inviteCode: null }
  }
  const settings = getSettings(user.id)
  const config = useRuntimeConfig(event)
  return {
    user,
    hasUsers: usersExist,
    settings,
    targets: computeTargets(settings),
    inviteCode: process.env.APP_INVITE_CODE || config.inviteCode || null,
  }
})
