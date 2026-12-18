import { clampDateToToday, isValidISO, todayISO } from '~~/shared/dates'

const PUBLIC_PATHS = ['/login', '/setup', '/register']

export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server) return
  const auth = useAuth()

  if (!auth.loaded.value) {
    try {
      await auth.fetchMe()
    } catch {
      // Network failure: treat as signed out but keep the app usable.
    }
  }

  const isPublic = PUBLIC_PATHS.includes(to.path)
  const user = auth.user.value

  if (!user) {
    if (auth.hasUsers.value) {
      if (to.path === '/setup') return navigateTo('/login')
      if (!isPublic) return navigateTo('/login')
    } else if (to.path !== '/setup') {
      return navigateTo('/setup')
    }
    return
  }

  if (isPublic) return navigateTo('/')
  if (to.path === '/') {
    return navigateTo(`/day/${isValidISO(to.query.date) ? clampDateToToday(to.query.date) : todayISO()}`)
  }
})
