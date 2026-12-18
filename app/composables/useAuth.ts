import type { Settings, Targets, User } from '~~/shared/types'

interface MeResponse {
  user: User | null
  hasUsers: boolean
  settings: Settings | null
  targets: Targets | null
  inviteCode?: string | null
}

interface AuthResponse {
  user: User
  settings: Settings
  targets: Targets
}

export function useAuth() {
  const user = useState<User | null>('auth-user', () => null)
  const settings = useState<Settings | null>('auth-settings', () => null)
  const targets = useState<Targets | null>('auth-targets', () => null)
  const hasUsers = useState<boolean>('auth-has-users', () => true)
  const inviteCode = useState<string | null>('auth-invite-code', () => null)
  const loaded = useState<boolean>('auth-loaded', () => false)
  const { setLocale } = useI18n()

  function applyAuth(res: AuthResponse) {
    user.value = res.user
    settings.value = res.settings
    targets.value = res.targets
    setLocale(res.user.locale)
  }

  async function fetchMe(force = false): Promise<void> {
    if (loaded.value && !force) return
    try {
      const res = await $fetch<MeResponse>('/api/me')
      user.value = res.user
      hasUsers.value = res.hasUsers
      settings.value = res.settings
      targets.value = res.targets
      inviteCode.value = res.inviteCode ?? null
      if (res.user && res.settings) setLocale(res.user.locale)
      loaded.value = true
    } catch (err) {
      loaded.value = true
      throw err
    }
  }

  async function login(username: string, password: string) {
    await $fetch('/api/auth/login', { method: 'POST', body: { username, password } })
    await fetchMe(true)
  }

  async function setup(payload: { username: string; password: string; displayName?: string; locale?: string }) {
    const res = await $fetch<AuthResponse>('/api/auth/setup', { method: 'POST', body: payload })
    applyAuth(res)
    hasUsers.value = true
    await fetchMe(true)
  }

  async function register(payload: { username: string; password: string; displayName?: string; locale?: string; inviteCode: string }) {
    const res = await $fetch<AuthResponse>('/api/auth/register', { method: 'POST', body: payload })
    applyAuth(res)
    await fetchMe(true)
  }

  async function logout() {
    try { await $fetch('/api/auth/logout', { method: 'POST' }) } catch {}
    user.value = null
    settings.value = null
    targets.value = null
    inviteCode.value = null
    useState<unknown[]>('videos').value = []
    useState<boolean>('videos-loaded').value = false
  }

  async function updateSettings(patch: Partial<Settings> & { displayName?: string }) {
    const res = await $fetch<AuthResponse>('/api/settings', { method: 'PUT', body: patch })
    applyAuth(res)
    return res
  }

  function applySettings(newSettings: Settings, newTargets: Targets) {
    settings.value = newSettings
    targets.value = newTargets
  }

  return {
    user, settings, targets, hasUsers, inviteCode, loaded,
    fetchMe, login, setup, register, logout, updateSettings, applySettings,
  }
}
