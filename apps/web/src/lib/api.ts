import axios, { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import { enqueue, serialiseBody, type QueuedWrite } from './offline/queue'
import { offlineSupported } from './offline/seal'
import { cacheGet, cachePut } from './offline/vault'
import { ruleFor } from './offline/writes'
import type { FamilyUser, SessionUser } from './types'

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

export interface SessionResponse {
  access_token: string
  expires_in: number
  user: SessionUser | FamilyUser
  mustChangePassword: boolean
}

let accessToken: string | null = null
let onSessionLost: (() => void) | null = null
let offlineScope: string | null = null
let lastRefreshWasOffline = false

interface OfflineHooks {
  onNetwork?: () => void
  onQueued?: (op: QueuedWrite) => void
}

let hooks: OfflineHooks = {}

export interface KeyRef {
  current: string
}

export function newIdempotencyKey() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
}

export function renewKeyIfAnswered(key: KeyRef | undefined, error: unknown) {
  if (!key || !axios.isAxiosError(error) || !error.response) return
  if (error.response.status >= 500 || errorCode(error) === 'request_in_progress') return
  key.current = newIdempotencyKey()
}

export const setOfflineScope = (scope: string | null) => {
  offlineScope = scope
}

export const setOfflineHooks = (next: OfflineHooks) => {
  hooks = next
}

export const refreshFailedOffline = () => lastRefreshWasOffline

export function isQueuedResponse(data: unknown): data is { queued: true; opId: string } {
  return typeof data === 'object' && data !== null && (data as { queued?: unknown }).queued === true
}

export const setAccessToken = (token: string | null) => {
  accessToken = token
}

export const setSessionLostHandler = (handler: (() => void) | null) => {
  onSessionLost = handler
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 20000,
})

type Marked = InternalAxiosRequestConfig & { _replay?: boolean }

apiClient.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  if (ruleFor(config.method, config.url) && !config.headers.get('Idempotency-Key')) {
    config.headers.set('Idempotency-Key', newIdempotencyKey())
  }
  return config
})

function cacheKeyOf(config: InternalAxiosRequestConfig) {
  const params = config.params ? JSON.stringify(Object.entries(config.params as Record<string, unknown>).sort()) : ''
  return `${config.url ?? ''}?${params}`
}

function cacheable(config: InternalAxiosRequestConfig) {
  const url = config.url ?? ''
  return (
    (config.method ?? 'get').toLowerCase() === 'get' &&
    !url.startsWith('/api/auth') &&
    url !== '/health' &&
    (config.responseType === undefined || config.responseType === 'json')
  )
}

function synthetic(config: InternalAxiosRequestConfig, data: unknown, status: number, headers: Record<string, string>) {
  return { data, status, statusText: status === 202 ? 'Queued' : 'Offline copy', headers, config, request: {} } as AxiosResponse
}

async function offlineFallback(config: Marked): Promise<AxiosResponse | null> {
  if (!offlineScope || config._replay || !offlineSupported()) return null
  const method = (config.method ?? 'get').toLowerCase()
  if (method === 'get') {
    if (!cacheable(config)) return null
    const hit = await cacheGet(offlineScope, cacheKeyOf(config)).catch(() => undefined)
    if (!hit) return null
    hooks.onNetwork?.()
    return synthetic(config, hit.data, 200, { 'x-offline-copy': String(hit.at) })
  }
  const rule = ruleFor(method, config.url)
  const key = config.headers.get('Idempotency-Key')
  if (!rule || typeof key !== 'string') return null
  let raw: unknown = config.data
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw)
    } catch {
      return null
    }
  }
  const body = await serialiseBody(raw)
  if (!body.ok) return null
  const op: QueuedWrite = {
    id: crypto.randomUUID(),
    scope: offlineScope,
    method: rule.method,
    url: config.url ?? '',
    body: body.body,
    idemKey: key,
    label: rule.label(config.url ?? ''),
    queuedAt: new Date().toISOString(),
    attempts: 0,
  }
  try {
    await enqueue(op)
  } catch {
    return null
  }
  hooks.onNetwork?.()
  hooks.onQueued?.(op)
  return synthetic(config, { queued: true, opId: op.id }, 202, { 'x-queued': '1' })
}

const AUTH_PATHS = ['/api/auth/login', '/api/auth/refresh', '/api/auth/logout']
let refreshing: Promise<SessionResponse | null> | null = null

export function refreshSession(): Promise<SessionResponse | null> {
  if (!refreshing) {
    refreshing = apiClient
      .post<SessionResponse>('/api/auth/refresh')
      .then((r) => {
        lastRefreshWasOffline = false
        setAccessToken(r.data.access_token)
        return r.data
      })
      .catch((error: unknown) => {
        lastRefreshWasOffline = !axios.isAxiosError(error) || !error.response || error.response.status >= 500
        setAccessToken(null)
        return null
      })
      .finally(() => {
        refreshing = null
      })
  }
  return refreshing
}

type Retryable = InternalAxiosRequestConfig & { _retried?: boolean }

apiClient.interceptors.response.use(
  (response) => {
    if (offlineScope && response.status === 200 && cacheable(response.config) && offlineSupported()) {
      void cachePut(offlineScope, cacheKeyOf(response.config), response.data).catch(() => undefined)
    }
    return response
  },
  async (error: AxiosError) => {
    const config = error.config as (Retryable & Marked) | undefined
    const url = config?.url ?? ''
    if (!error.response && config) {
      const fallback = await offlineFallback(config)
      if (fallback) return fallback
    }
    if (error.response?.status === 401 && config && !config._retried && !AUTH_PATHS.some((p) => url.startsWith(p))) {
      config._retried = true
      const session = await refreshSession()
      if (session) {
        config.headers.Authorization = `Bearer ${session.access_token}`
        return apiClient(config)
      }
      if (lastRefreshWasOffline) {
        const fallback = await offlineFallback(config)
        if (fallback) return fallback
        return Promise.reject(new AxiosError('Network Error', AxiosError.ERR_NETWORK, config, error.request))
      }
      onSessionLost?.()
    }
    return Promise.reject(error)
  },
)

interface ErrorBody {
  message?: string
  error?: { code?: string; message?: string; details?: { field: string; message: string }[] }
}

export function errorMessage(error: unknown): string {
  if (axios.isAxiosError<ErrorBody>(error)) {
    if (!error.response) {
      return error.code === 'ECONNABORTED'
        ? 'The server took too long to answer. Please try again.'
        : typeof navigator !== 'undefined' && navigator.onLine
          ? 'The school server is not answering. Try again in a minute. If it keeps happening, tell the administrator.'
          : 'You are offline. Check your internet connection and try again.'
    }
    const body = error.response.data
    const details = body?.error?.details
    if (details?.length) return details.map((d) => `${d.field}: ${d.message}`).join('. ')
    return body?.error?.message ?? body?.message ?? `Something went wrong (${error.response.status}).`
  }
  return error instanceof Error ? error.message : 'Something went wrong.'
}

export function errorCode(error: unknown): string | undefined {
  return axios.isAxiosError<ErrorBody>(error) ? error.response?.data?.error?.code : undefined
}

export function isNetworkError(error: unknown) {
  return axios.isAxiosError(error) && !error.response
}

export default apiClient
