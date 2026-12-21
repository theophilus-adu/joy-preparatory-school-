'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import apiClient from './api'
import { useStore } from './store'

export type InboxKind = 'announcements' | 'events' | 'complaints'

export type InboxCounts = {
  messages: number
  announcements: number
  events: number
  complaints: number
  total: number
}

export type Inbox = {
  counts: InboxCounts
  reload: () => Promise<void>
  markSeen: (kind: InboxKind) => Promise<void>
}

const EMPTY: InboxCounts = { messages: 0, announcements: 0, events: 0, complaints: 0, total: 0 }

const InboxContext = createContext<Inbox>({ counts: EMPTY, reload: async () => {}, markSeen: async () => {} })

export const InboxProvider = InboxContext.Provider

export const useInbox = () => useContext(InboxContext)

export function useInboxState(): Inbox {
  const { user, online, offlineSession } = useStore()
  const [counts, setCounts] = useState<InboxCounts>(EMPTY)
  const live = Boolean(user) && online && !offlineSession
  const latest = useRef(0)

  const reload = useCallback(async () => {
    if (!live) return
    const run = ++latest.current
    try {
      const { data } = await apiClient.get<InboxCounts>('/inbox')
      if (run === latest.current) setCounts(data)
    } catch {
      return
    }
  }, [live])

  const markSeen = useCallback(
    async (kind: InboxKind) => {
      setCounts((c) => ({ ...c, [kind]: 0, total: c.total - c[kind] }))
      if (!live) return
      try {
        await apiClient.post('/inbox/seen', { kind })
      } catch {
        return
      }
      await reload()
    },
    [live, reload],
  )

  useEffect(() => {
    if (!live) {
      setCounts(EMPTY)
      return
    }
    void reload()
    const tick = () => document.visibilityState === 'visible' && void reload()
    const timer = window.setInterval(tick, 60000)
    document.addEventListener('visibilitychange', tick)
    window.addEventListener('focus', tick)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
      window.removeEventListener('focus', tick)
    }
  }, [live, reload, user?.email])

  return { counts, reload, markSeen }
}
