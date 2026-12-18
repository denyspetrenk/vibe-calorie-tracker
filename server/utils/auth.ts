import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import type { H3Event } from 'h3'
import { getRequestProtocol } from 'h3'
import type { User } from '~~/shared/types'
import { countUsers, ensureSettings, getUserById, getUserByUsername, mapUser, useDb } from './db'

const COOKIE_NAME = 'caloriboo_session'
const SESSION_DAYS = 90

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const hash = scryptSync(password, salt, 64).toString('hex')
  return `scrypt$${salt}$${hash}`
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = String(stored || '').split('$')
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false
  try {
    const salt = parts[1]!
    const expected = Buffer.from(parts[2]!, 'hex')
    const actual = scryptSync(password, salt, expected.length)
    return expected.length === actual.length && timingSafeEqual(expected, actual)
  } catch {
    return false
  }
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

export function validateUsername(raw: unknown): string {
  const username = String(raw || '').trim().toLowerCase()
  if (!/^[a-z0-9][a-z0-9_.-]{1,31}$/.test(username)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid username', message: 'Username must be 2–32 characters: letters, numbers, dot, dash or underscore.' })
  }
  return username
}

export function validatePassword(raw: unknown): string {
  const password = String(raw || '')
  if (password.length < 6) {
    throw createError({ statusCode: 400, statusMessage: 'Weak password', message: 'Password must be at least 6 characters.' })
  }
  if (password.length > 200) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid password', message: 'Password is too long.' })
  }
  return password
}

export function createUser(input: {
  username: string
  password: string
  displayName?: string
  locale?: 'en' | 'uk'
}): User {
  const db = useDb()
  const username = validateUsername(input.username)
  const password = validatePassword(input.password)
  const displayName = String(input.displayName || username).trim().slice(0, 60) || username
  const locale = input.locale === 'uk' ? 'uk' : 'en'
  const now = new Date().toISOString()

  if (getUserByUsername(username)) {
    throw createError({ statusCode: 409, statusMessage: 'Username taken', message: 'That username is already taken.' })
  }

  db.exec('BEGIN')
  try {
    const res = db.prepare(
      'INSERT INTO users (username, password_hash, display_name, locale, created_at) VALUES (?, ?, ?, ?, ?)',
    ).run(username, hashPassword(password), displayName, locale, now)
    const id = Number(res.lastInsertRowid)
    ensureSettings(id, locale)
    db.exec('COMMIT')
    return { id, username, displayName, locale }
  } catch (err: any) {
    db.exec('ROLLBACK')
    if (String(err?.message || '').includes('UNIQUE')) {
      throw createError({ statusCode: 409, statusMessage: 'Username taken', message: 'That username is already taken.' })
    }
    throw err
  }
}

export function authenticate(usernameRaw: unknown, passwordRaw: unknown): User | null {
  const username = String(usernameRaw || '').trim().toLowerCase()
  const password = String(passwordRaw || '')
  const row = getUserByUsername(username)
  if (!row) {
    // burn some time to make user enumeration harder
    try { scryptSync(password, 'no-such-user', 64) } catch {}
    return null
  }
  if (!verifyPassword(password, row.password_hash)) return null
  return mapUser(row)
}

export function createSession(event: H3Event, userId: number): void {
  const db = useDb()
  const token = randomBytes(32).toString('hex')
  const expires = new Date(Date.now() + SESSION_DAYS * 86400000)
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(new Date().toISOString())
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
    .run(sha256(token), userId, expires.toISOString(), new Date().toISOString())

  const secure = getRequestProtocol(event, { xForwardedProto: true }) === 'https'
  setCookie(event, COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: SESSION_DAYS * 86400,
  })
}

export function destroySession(event: H3Event): void {
  const token = getCookie(event, COOKIE_NAME)
  if (token) {
    useDb().prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token))
  }
  deleteCookie(event, COOKIE_NAME, { path: '/' })
}

export function getSessionUser(event: H3Event): User | null {
  if (event.context.user !== undefined) return event.context.user as User | null
  const token = getCookie(event, COOKIE_NAME)
  if (!token) {
    event.context.user = null
    return null
  }
  const db = useDb()
  const session = db.prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?').get(sha256(token)) as
    | { user_id: number; expires_at: string }
    | undefined
  if (!session || session.expires_at < new Date().toISOString()) {
    event.context.user = null
    return null
  }
  const user = getUserById(Number(session.user_id))
  event.context.user = user
  return user
}

export function requireUser(event: H3Event): User {
  const user = getSessionUser(event)
  if (!user) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized', message: 'Please sign in.' })
  }
  return user
}

export function hasUsers(): boolean {
  return countUsers() > 0
}

export function parseId(raw: unknown): number {
  const id = Number(raw)
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid id' })
  }
  return id
}
