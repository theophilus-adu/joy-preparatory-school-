'use client'

import { useEffect, useRef } from 'react'

export type Audience = 'all' | 'parents' | 'staff' | 'students'
export type EventType = 'pta' | 'vacation' | 'sports' | 'exam' | 'holiday' | 'other'

export interface Announcement {
  id: number
  title: string
  body: string
  audience: Audience
  is_public: boolean
  is_pinned: boolean
  publish_at: string
  expires_at: string | null
}

export interface EventItem {
  id: number
  title: string
  event_type: EventType
  start_date: string
  end_date: string
  location: string | null
  description: string | null
  audience: Audience
  is_public: boolean
}

export interface Conversation {
  user_id: number
  name: string
  role: string
  last_message: string
  last_at: string
  unread: number
}

export interface Contact {
  id: number
  name: string
  role: string
}

export interface ChatMessage {
  id: number
  sender_id: number
  recipient_id: number
  student_id: number | null
  body: string
  read_at: string | null
  created_at: string
}

export interface MyComplaint {
  id: number
  kind: 'complaint' | 'suggestion'
  subject: string
  body: string
  status: 'open' | 'reviewing' | 'resolved'
  response: string | null
  created_at: string
}

export const AUDIENCE_LABEL: Record<Audience, string> = {
  all: 'Everyone',
  parents: 'Parents',
  staff: 'Staff',
  students: 'Pupils',
}

export const EVENT_LABEL: Record<EventType, string> = {
  pta: 'PTA',
  vacation: 'Vacation',
  sports: 'Sports',
  exam: 'Exams',
  holiday: 'Holiday',
  other: 'Other',
}

export const EVENT_TONE: Record<EventType, 'blue' | 'green' | 'amber' | 'red' | 'gray'> = {
  pta: 'blue',
  vacation: 'green',
  sports: 'amber',
  exam: 'red',
  holiday: 'green',
  other: 'gray',
}

export const ROLE_WORD: Record<string, string> = {
  director: 'Proprietor',
  headmaster: 'Headteacher',
  teacher: 'Teacher',
  accountant: 'Accountant',
  parent: 'Parent',
  student: 'Pupil',
}

export function usePolling(callback: () => void, intervalMs: number, enabled = true) {
  const latest = useRef(callback)
  latest.current = callback
  useEffect(() => {
    if (!enabled) return
    const tick = () => {
      if (document.visibilityState === 'visible') latest.current()
    }
    const id = setInterval(tick, intervalMs)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [intervalMs, enabled])
}

export function dayLabel(start: string, end: string) {
  const fmt = (iso: string) =>
    new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  return start === end ? fmt(start) : `${fmt(start)} – ${fmt(end)}`
}

export function localToIso(value: string) {
  return value ? new Date(value).toISOString() : undefined
}

export function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const minutes = Math.round(diff / 60000)
  if (minutes < 1) return 'now'
  if (minutes < 60) return `${minutes}m`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.round(hours / 24)
  if (days < 7) return `${days}d`
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}
