import apiClient from '../api'
import { canAccessRoute } from '../rbac'
import type { SessionUser } from '../types'

const ROUTES = [
  '/dashboard',
  '/advice',
  '/students',
  '/attendance',
  '/grades',
  '/insights',
  '/admissions',
  '/promotion',
  '/timetable',
  '/classwork',
  '/subjects',
  '/allocations',
  '/finance',
  '/communications',
  '/facilities',
  '/hr',
  '/reports',
  '/approvals',
  '/staff',
  '/users',
  '/audit',
  '/archive',
  '/settings',
]

const EVERY_MS = 30 * 60 * 1000

type Request = string | [string, Record<string, string | boolean>]

const BASE: Request[] = ['/api/advice', '/announcements', '/events', '/messages/unread-count']

const BY_ROLE: Record<SessionUser['role'], Request[]> = {
  teacher: ['/hr/leave/balance', ['/hr/leave', { mine: true }], '/api/promotion', '/auth/me', '/homework', '/lesson-notes', '/api/insights/classes', '/library/books'],
  headteacher: [
    '/hr/leave/balance',
    ['/hr/leave', { status: 'pending' }],
    '/api/promotion',
    '/homework',
    '/lesson-notes',
    '/api/insights/classes',
    '/hr/staff',
    '/api/archive/years',
    '/library/books',
    '/library/loans',
    '/setup/academic-years',
    '/setup/houses',
  ],
  proprietor: [['/hr/leave', { status: 'pending' }], '/api/promotion', '/hr/staff', '/api/archive/years', '/setup/academic-years'],
  accountant: ['/hr/leave/balance', ['/hr/leave', { status: 'pending' }], '/hr/staff', '/payroll/runs', '/api/archive/years'],
}

export function warmShell(role: SessionUser['role']) {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  const urls = ['/offline', ...ROUTES.filter((route) => canAccessRoute(role, route))]
  void navigator.serviceWorker.ready.then((registration) => registration.active?.postMessage({ type: 'warm', urls })).catch(() => undefined)
}

const NEEDS_TERM = new Set(['/api/insights/classes'])

export async function warmData(scope: string, role: SessionUser['role'], term?: string) {
  const key = `joyprep:warmed:${scope}`
  try {
    const last = Number(localStorage.getItem(key) ?? 0)
    if (Date.now() - last < EVERY_MS) return
    localStorage.setItem(key, String(Date.now()))
  } catch {}
  for (const item of [...BASE, ...BY_ROLE[role]]) {
    const [path, base] = typeof item === 'string' ? [item, undefined] : item
    if (NEEDS_TERM.has(path) && !term) continue
    const params = NEEDS_TERM.has(path) ? { ...base, term: term as string } : base
    try {
      await apiClient.get(path, { params })
    } catch {}
  }
}
