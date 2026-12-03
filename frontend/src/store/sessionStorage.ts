import type { Session } from './slices/authSlice'

// The login survives reloads but not closing the tab (sessionStorage).
const SESSION_KEY = 'bne.session'

const isIdOrNull = (value: unknown) => value === null || typeof value === 'string'

// Also drops sessions stored in an older shape (e.g. with `institution_ids` or numeric ids).
const isSession = (value: unknown): value is Session => {
  const session = value as Partial<Session> | null
  return (
    typeof session?.token === 'string' &&
    typeof session.expiresAt === 'number' &&
    typeof session.user === 'object' &&
    session.user !== null &&
    isIdOrNull(session.user.agent_id) &&
    isIdOrNull(session.user.institution_id)
  )
}

/** The stored session, unless it is missing, malformed or expired. */
export const loadSession = (now = Date.now()): Session | null => {
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null')
    return isSession(stored) && stored.expiresAt > now ? stored : null
  } catch {
    return null
  }
}

export const saveSession = (session: Session | null) => {
  try {
    if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
    else sessionStorage.removeItem(SESSION_KEY)
  } catch {
    // storage unavailable (e.g. disabled): the login just doesn't survive a reload
  }
}
