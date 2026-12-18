import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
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

apiClient.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  return config
})

const AUTH_PATHS = ['/api/auth/login', '/api/auth/refresh', '/api/auth/logout']
let refreshing: Promise<SessionResponse | null> | null = null

export function refreshSession(): Promise<SessionResponse | null> {
  if (!refreshing) {
    refreshing = apiClient
      .post<SessionResponse>('/api/auth/refresh')
      .then((r) => {
        setAccessToken(r.data.access_token)
        return r.data
      })
      .catch(() => {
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
  (response) => response,
  async (error: AxiosError) => {
    const config = error.config as Retryable | undefined
    const url = config?.url ?? ''
    if (error.response?.status === 401 && config && !config._retried && !AUTH_PATHS.some((p) => url.startsWith(p))) {
      config._retried = true
      const session = await refreshSession()
      if (session) {
        config.headers.Authorization = `Bearer ${session.access_token}`
        return apiClient(config)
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
        : 'Cannot reach the school server. Check your internet connection and try again.'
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
