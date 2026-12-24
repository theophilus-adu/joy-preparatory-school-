import type { SessionUser } from '../types'
import { idb } from './idb'
import { derive, offlineSupported, randomSalt, sameText, seal, unseal, type Sealed } from './seal'

export const OFFLINE_WINDOW_MS = 14 * 24 * 60 * 60 * 1000
const ITERATIONS = 310000
const MAX_FAILURES = 10
const MAX_CACHED_BYTES = 5 * 1024 * 1024
const MARKER_KEY = 'joyprep:offline-session'
const LOGOUT_KEY = 'pending-logout'

interface CredentialRecord {
  scope: string
  salt: string
  iterations: number
  hash: string
  user: SessionUser
  lastOnlineAt: number
  failures: number
}

export type UnlockResult =
  | { ok: true; scope: string; user: SessionUser }
  | { ok: false; reason: 'unsupported' | 'unknown' | 'expired' | 'locked' | 'wrong' }

export const scopeOf = (user: Pick<SessionUser, 'email'>) => user.email.trim().toLowerCase()
const normalise = (identifier: string) => identifier.trim().toLowerCase().replace(/\s+/g, '')

const credKey = (scope: string) => `cred:${scope}`
const aliasKey = (identifier: string) => `alias:${normalise(identifier)}`

export async function rememberSignIn(identifier: string, password: string, user: SessionUser) {
  if (!offlineSupported()) return
  try {
    const scope = scopeOf(user)
    const salt = randomSalt()
    const record: CredentialRecord = {
      scope,
      salt,
      iterations: ITERATIONS,
      hash: await derive(password, salt, ITERATIONS),
      user,
      lastOnlineAt: Date.now(),
      failures: 0,
    }
    await idb.put('vault', credKey(scope), record)
    await idb.put('vault', aliasKey(identifier), scope)
    await idb.put('vault', aliasKey(user.email), scope)
  } catch {}
}

export async function touchOnline(scope: string, user?: SessionUser) {
  if (!offlineSupported()) return
  try {
    const record = await idb.get<CredentialRecord>('vault', credKey(scope))
    if (!record) return
    await idb.put('vault', credKey(scope), { ...record, user: user ?? record.user, lastOnlineAt: Date.now() })
  } catch {}
}

export async function unlock(identifier: string, password: string): Promise<UnlockResult> {
  if (!offlineSupported()) return { ok: false, reason: 'unsupported' }
  try {
    const scope = await idb.get<string>('vault', aliasKey(identifier))
    if (!scope) return { ok: false, reason: 'unknown' }
    const record = await idb.get<CredentialRecord>('vault', credKey(scope))
    if (!record) return { ok: false, reason: 'unknown' }
    if (Date.now() - record.lastOnlineAt > OFFLINE_WINDOW_MS) return { ok: false, reason: 'expired' }
    if (record.failures >= MAX_FAILURES) return { ok: false, reason: 'locked' }
    const hash = await derive(password, record.salt, record.iterations)
    if (!sameText(hash, record.hash)) {
      await idb.put('vault', credKey(scope), { ...record, failures: record.failures + 1 })
      return { ok: false, reason: 'wrong' }
    }
    if (record.failures) await idb.put('vault', credKey(scope), { ...record, failures: 0 })
    return { ok: true, scope, user: record.user }
  } catch {
    return { ok: false, reason: 'unsupported' }
  }
}

export async function recallUser(scope: string): Promise<SessionUser | null> {
  if (!offlineSupported()) return null
  try {
    const record = await idb.get<CredentialRecord>('vault', credKey(scope))
    if (!record || Date.now() - record.lastOnlineAt > OFFLINE_WINDOW_MS) return null
    return record.user
  } catch {
    return null
  }
}

export async function forgetScope(scope: string) {
  if (!offlineSupported()) return
  try {
    for (const key of await idb.keys('vault')) {
      if (key === credKey(scope) || key === `failed:${scope}`) await idb.delete('vault', key)
      else if (key.startsWith('alias:') && (await idb.get<string>('vault', key)) === scope) await idb.delete('vault', key)
    }
    for (const key of await idb.keys('cache')) if (key.startsWith(`${scope}|`)) await idb.delete('cache', key)
  } catch {}
}

export async function cachePut(scope: string, key: string, data: unknown) {
  const text = JSON.stringify(data)
  if (text === undefined || text.length > MAX_CACHED_BYTES) return
  await idb.put('cache', `${scope}|${key}`, { at: Date.now(), sealed: await seal(data) })
}

export async function cacheGet(scope: string, key: string): Promise<{ data: unknown; at: number } | undefined> {
  const entry = await idb.get<{ at: number; sealed: Sealed }>('cache', `${scope}|${key}`)
  if (!entry) return undefined
  try {
    return { data: await unseal(entry.sealed), at: entry.at }
  } catch {
    await idb.delete('cache', `${scope}|${key}`)
    return undefined
  }
}

export function setSessionMarker(scope: string | null) {
  try {
    if (scope) sessionStorage.setItem(MARKER_KEY, scope)
    else sessionStorage.removeItem(MARKER_KEY)
  } catch {}
}

export function readSessionMarker(): string | null {
  try {
    return sessionStorage.getItem(MARKER_KEY)
  } catch {
    return null
  }
}

export async function setPendingLogout(value: boolean) {
  if (!offlineSupported()) return
  try {
    if (value) await idb.put('vault', LOGOUT_KEY, Date.now())
    else await idb.delete('vault', LOGOUT_KEY)
  } catch {}
}

export async function hasPendingLogout() {
  if (!offlineSupported()) return false
  try {
    return Boolean(await idb.get('vault', LOGOUT_KEY))
  } catch {
    return false
  }
}

export interface SyncIssue {
  id: string
  label: string
  message: string
  at: string
  detail?: string
  canRetry?: boolean
}

export async function removeSyncIssue(scope: string, id: string) {
  try {
    const existing = (await idb.get<SyncIssue[]>('vault', `failed:${scope}`)) ?? []
    await idb.put('vault', `failed:${scope}`, existing.filter((issue) => issue.id !== id))
  } catch {}
}

export async function listSyncIssues(scope: string): Promise<SyncIssue[]> {
  try {
    return (await idb.get<SyncIssue[]>('vault', `failed:${scope}`)) ?? []
  } catch {
    return []
  }
}

export async function clearSyncIssues(scope: string) {
  try {
    await idb.delete('vault', `failed:${scope}`)
  } catch {}
}
