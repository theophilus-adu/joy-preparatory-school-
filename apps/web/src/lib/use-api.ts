'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { apiClient, errorCode, errorMessage, newIdempotencyKey, renewKeyIfAnswered, type KeyRef } from './api'

type Params = Record<string, string | number | boolean | null | undefined>

function clean(params?: Params) {
  if (!params) return undefined
  const out: Record<string, string | number | boolean> = {}
  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined && value !== '') out[key] = value
  }
  return out
}

export function useApi<T>(path: string | null, params?: Params) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(path !== null)
  const key = path === null ? null : `${path}?${JSON.stringify(clean(params) ?? {})}`
  const latest = useRef(0)

  const load = useCallback(async () => {
    if (path === null) return
    const run = ++latest.current
    setLoading(true)
    try {
      const response = await apiClient.get<T>(path, { params: clean(params) })
      if (run !== latest.current) return
      setData(response.data)
      setError('')
    } catch (e) {
      if (run !== latest.current) return
      setError(errorMessage(e))
    } finally {
      if (run === latest.current) setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  useEffect(() => {
    if (key === null) {
      setData(null)
      setLoading(false)
      return
    }
    void load()
  }, [key, load])

  return { data, error, loading, reload: load, setData }
}

export type CallResult<T> = { ok: true; data: T } | { ok: false; message: string; code?: string }

export function useIdempotencyKey(): KeyRef {
  const [key] = useState<KeyRef>(() => ({ current: newIdempotencyKey() }))
  return key
}

export async function call<T = unknown>(
  method: 'post' | 'put' | 'patch' | 'delete',
  path: string,
  body?: unknown,
  key?: KeyRef,
): Promise<CallResult<T>> {
  try {
    const response = await apiClient.request<T>({
      method,
      url: path,
      data: body,
      headers: key ? { 'Idempotency-Key': key.current } : undefined,
    })
    if (key) key.current = newIdempotencyKey()
    return { ok: true, data: response.data }
  } catch (e) {
    renewKeyIfAnswered(key, e)
    return { ok: false, message: errorMessage(e), code: errorCode(e) }
  }
}

export async function downloadFile(path: string, fallbackName: string, params?: Params) {
  try {
    const response = await apiClient.get<Blob>(path, { params: clean(params), responseType: 'blob', timeout: 60000 })
    const disposition = String(response.headers['content-disposition'] ?? '')
    const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition)
    const name = match ? decodeURIComponent(match[1]) : fallbackName
    const url = URL.createObjectURL(response.data)
    const link = document.createElement('a')
    link.href = url
    link.download = name
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 4000)
    return { ok: true as const }
  } catch (e) {
    return { ok: false as const, message: errorMessage(e) }
  }
}

export async function fetchBlobUrl(path: string) {
  const response = await apiClient.get<Blob>(path, { responseType: 'blob' })
  return URL.createObjectURL(response.data)
}
