'use client'

import {
  AlertTriangle,
  Bell,
  CalendarCheck,
  ChevronDown,
  ChevronRight,
  ChevronsLeft,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  UserCog,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { ROLE_LABELS, useStore } from '@/lib/store'
import type { Role } from '@/lib/types'
import { cn, invoicePaid, invoiceStatus, todayISO } from '@/lib/utils'
import { AppBackground } from './app-background'
import { Logo, Wordmark } from './logo'
import { Avatar } from './ui'

const ALL: Role[] = ['proprietor', 'headteacher', 'teacher', 'accountant']

export const NAV: { href: string; label: string; icon: typeof Users; roles: Role[]; group: string }[] = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ALL, group: 'Overview' },
  { href: '/students', label: 'Students', icon: Users, roles: ALL, group: 'Academics' },
  { href: '/attendance', label: 'Attendance', icon: CalendarCheck, roles: ['proprietor', 'headteacher', 'teacher'], group: 'Academics' },
  { href: '/results', label: 'Results', icon: GraduationCap, roles: ['proprietor', 'headteacher', 'teacher'], group: 'Academics' },
  { href: '/fees', label: 'Fees & Payments', icon: Wallet, roles: ['proprietor', 'headteacher', 'accountant'], group: 'Office' },
  { href: '/staff', label: 'Staff', icon: UserCog, roles: ['proprietor', 'headteacher'], group: 'Office' },
  { href: '/settings', label: 'Settings', icon: Settings, roles: ['proprietor', 'headteacher'], group: 'Office' },
]

export function canAccess(role: Role, pathname: string) {
  const item = NAV.find((n) => pathname === n.href || pathname.startsWith(n.href + '/'))
  return !item || item.roles.includes(role)
}

const COLLAPSE_KEY = 'joyprep:sidebar-collapsed'

/** Close a popover on outside click or Escape. */
function useDismiss(ref: RefObject<HTMLElement>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && close()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [ref, open, close])
}

export function AppShell({ children }: { children: ReactNode }) {
  const { ready, user, logout, data } = useStore()
  const pathname = usePathname()
  const router = useRouter()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [collapsed, setCollapsed] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const notifRef = useRef<HTMLDivElement>(null)
  const profileRef = useRef<HTMLDivElement>(null)

  useDismiss(notifRef, notifOpen, () => setNotifOpen(false))
  useDismiss(profileRef, profileOpen, () => setProfileOpen(false))

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(COLLAPSE_KEY) === '1')
    } catch {
      // storage unavailable: keep the default
    }
  }, [])

  const toggleCollapsed = () =>
    setCollapsed((c) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1')
      } catch {
        // ignore
      }
      return !c
    })

  useEffect(() => {
    if (ready && !user) router.replace(`/login?next=${encodeURIComponent(pathname)}`)
  }, [ready, user, router, pathname])

  useEffect(() => {
    setMobileOpen(false)
    setNotifOpen(false)
    setProfileOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!mobileOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMobileOpen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [mobileOpen])

  // Alerts derived from existing data; nothing new is stored.
  const notifications = useMemo(() => {
    if (!user) return []
    const list: { id: string; title: string; text: string; href: string; icon: typeof Bell; tone: 'blue' | 'amber' | 'red' }[] = []
    if (['proprietor', 'headteacher', 'teacher'].includes(user.role) && !data.attendance[todayISO()]) {
      const dow = new Date().getDay()
      if (dow !== 0 && dow !== 6) list.push({ id: 'register', title: 'Registers not taken', text: 'Today’s attendance hasn’t been marked yet.', href: '/attendance', icon: CalendarCheck, tone: 'blue' })
    }
    if (['proprietor', 'headteacher', 'accountant'].includes(user.role)) {
      const overdue = data.invoices.filter((i) => invoiceStatus(i, data.payments) === 'overdue').length
      if (overdue) list.push({ id: 'overdue', title: `${overdue} overdue invoice${overdue === 1 ? '' : 's'}`, text: 'Past the due date with nothing paid.', href: '/fees?status=overdue', icon: AlertTriangle, tone: 'red' })
      const owing = data.invoices.filter((i) => i.amount - invoicePaid(i, data.payments) > 0).length
      if (owing) list.push({ id: 'owing', title: `${owing} students owing`, text: `Fees outstanding for ${data.school.currentTerm}.`, href: '/fees?status=owing', icon: Wallet, tone: 'amber' })
    }
    return list
  }, [user, data])

  if (!ready || !user) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center gap-5">
        <AppBackground />
        <div className="relative">
          <span className="absolute inset-0 animate-ping rounded-full bg-gold-400/20" />
          <Logo className="relative h-16 w-16 drop-shadow-[0_8px_24px_rgba(59,130,246,0.55)]" />
        </div>
        <div className="relative flex items-center gap-3">
          <span className="h-1 w-24 overflow-hidden rounded-full bg-ink-100">
            <span className="block h-full w-1/2 animate-shimmer rounded-full bg-gradient-to-r from-transparent via-cyan-400 to-transparent" />
          </span>
        </div>
        <p className="relative text-xs font-semibold uppercase tracking-[0.24em] text-gold-300/80">Loading portal</p>
      </div>
    )
  }

  const items = NAV.filter((n) => n.roles.includes(user.role))
  const groups = Array.from(new Set(items.map((i) => i.group)))
  const allowed = canAccess(user.role, pathname)
  const [first, ...rest] = user.name.replace(/^(Mr|Mrs|Ms|Dr)\.?\s+/, '').split(' ')
  const last = rest.join(' ') || first

  const signOut = () => {
    logout()
    router.replace('/login')
  }

  // Breadcrumb from the route
  const section = NAV.find((n) => pathname === n.href || pathname.startsWith(n.href + '/'))
  const crumbs: { label: string; href?: string }[] = [{ label: 'Portal', href: '/dashboard' }]
  if (section) crumbs.push({ label: section.label, href: section.href })
  const studentMatch = pathname.match(/^\/students\/([^/]+)/)
  if (studentMatch) {
    const s = data.students.find((x) => x.id === studentMatch[1])
    crumbs.push({ label: s ? `${s.firstName} ${s.lastName}` : 'Profile' })
  }
  if (pathname.startsWith('/results/report/')) crumbs.push({ label: 'Report card' })
  const pageTitle = crumbs[crumbs.length - 1].label

  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

  const sidebar = (isCollapsed: boolean) => (
    <div className="glass-strong relative flex h-full flex-col overflow-hidden rounded-none border-y-0 border-l-0 lg:rounded-3xl lg:border">
      {/* atmosphere inside the panel */}
      <div className="pointer-events-none absolute -left-16 top-24 h-56 w-56 rounded-full bg-electric-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-10 -right-16 h-48 w-48 rounded-full bg-cyan-400/10 blur-3xl" />

      <div className={cn('relative flex items-center pb-4 pt-6 transition-all duration-300', isCollapsed ? 'justify-center px-3' : 'px-5')}>
        <Link href="/dashboard" className="rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400" aria-label="Joy Preparatory School, dashboard">
          <Wordmark compact={isCollapsed} />
        </Link>
      </div>

      {!isCollapsed && (
        <div className="relative mx-5 mb-2 flex items-center justify-between rounded-xl border border-ink-200 bg-ink-50 px-3 py-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">{data.school.academicYear}</span>
          <span className="rounded-md bg-gold-400/20 px-1.5 py-0.5 text-[11px] font-bold text-gold-300 ring-1 ring-inset ring-gold-400/30">{data.school.currentTerm}</span>
        </div>
      )}

      <nav className={cn('relative flex-1 overflow-y-auto overflow-x-hidden py-3', isCollapsed ? 'px-2.5' : 'px-3')} aria-label="Main">
        {groups.map((g, gi) => (
          <div key={g} className={cn('mb-3', gi > 0 && 'border-t border-ink-100 pt-3')}>
            {isCollapsed ? (
              <span className="sr-only">{g}</span>
            ) : (
              <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.22em] text-ink-400">{g}</p>
            )}
            <div className="space-y-1">
              {items
                .filter((i) => i.group === g)
                .map(({ href, label, icon: Icon }) => {
                  const active = pathname === href || pathname.startsWith(href + '/')
                  return (
                    <Link
                      key={href}
                      href={href}
                      title={isCollapsed ? label : undefined}
                      aria-label={isCollapsed ? label : undefined}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'group relative flex items-center gap-3 rounded-xl py-2.5 text-sm font-medium transition duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400',
                        isCollapsed ? 'justify-center px-0' : 'px-3',
                        active
                          ? 'bg-gradient-to-r from-electric-400/30 via-electric-400/15 to-transparent text-white shadow-[inset_0_0_0_1px_rgba(96,165,250,0.28),0_8px_24px_-10px_rgba(59,130,246,0.6)]'
                          : 'text-ink-600 hover:bg-ink-100 hover:text-ink-950',
                      )}
                    >
                      {active && (
                        <span
                          className={cn(
                            'absolute top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-cyan-300 to-electric-400 shadow-[0_0_12px_2px_rgba(56,189,248,0.7)]',
                            isCollapsed ? '-left-2.5' : '-left-3',
                          )}
                          aria-hidden="true"
                        />
                      )}
                      <Icon
                        className={cn(
                          'h-[18px] w-[18px] shrink-0 transition duration-200',
                          active ? 'text-cyan-300 drop-shadow-[0_0_6px_rgba(56,189,248,0.8)]' : 'text-ink-500 group-hover:text-gold-400 group-hover:drop-shadow-[0_0_6px_rgba(56,189,248,0.6)]',
                        )}
                      />
                      {!isCollapsed && <span className="truncate">{label}</span>}
                    </Link>
                  )
                })}
            </div>
          </div>
        ))}
      </nav>

      <div className={cn('relative m-3 rounded-2xl border border-ink-200 bg-ink-50 transition-all', isCollapsed ? 'p-2' : 'p-3')}>
        <div className={cn('flex items-center gap-3', isCollapsed && 'flex-col gap-2')}>
          <Avatar first={first} last={last} size="sm" />
          {!isCollapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink-950" title={user.name}>{user.name}</p>
              <p className="truncate text-xs text-gold-400">{ROLE_LABELS[user.role]}</p>
            </div>
          )}
          <button
            onClick={signOut}
            className="rounded-lg p-2 text-ink-500 transition hover:bg-ink-100 hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )

  const iconButton =
    'relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-ink-200 bg-ink-50 text-ink-600 transition duration-200 hover:border-ink-400 hover:bg-ink-100 hover:text-ink-950 hover:shadow-[0_0_20px_-6px_rgba(56,189,248,0.6)] focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400'

  return (
    <div className="relative min-h-screen">
      <AppBackground />

      {/* Desktop sidebar */}
      <aside
        className={cn(
          'no-print fixed inset-y-0 left-0 z-30 hidden p-3 pr-0 transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:block',
          collapsed ? 'w-[92px]' : 'w-[276px]',
        )}
      >
        {sidebar(collapsed)}
        <button
          onClick={toggleCollapsed}
          className="glass-strong absolute -right-3 top-[76px] z-10 flex h-7 w-7 items-center justify-center rounded-full text-ink-600 transition hover:text-cyan-300 hover:shadow-glow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <ChevronsLeft className={cn('h-4 w-4 transition-transform duration-300', collapsed && 'rotate-180')} />
        </button>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 animate-fade-in bg-[#030a16]/70 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85%] animate-slide-in-left">
            {sidebar(false)}
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-6 rounded-lg p-1.5 text-ink-500 transition hover:bg-ink-100 hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          </aside>
        </div>
      )}

      <div className={cn('relative z-10 transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] print:pl-0', collapsed ? 'lg:pl-[92px]' : 'lg:pl-[276px]')}>
        {/* Floating top bar */}
        <header className="no-print sticky top-0 z-20 px-3 pt-3 sm:px-4 lg:px-6">
          <div className="glass glass-edge mx-auto flex h-16 max-w-7xl items-center gap-2 rounded-2xl px-3 sm:gap-3 sm:px-4">
            <button onClick={() => setMobileOpen(true)} className={cn(iconButton, 'lg:hidden')} aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </button>
            <Logo className="hidden h-8 w-8 sm:block lg:hidden" />

            {/* Breadcrumb + title */}
            <div className="hidden min-w-0 md:block">
              <nav aria-label="Breadcrumb">
                <ol className="flex items-center gap-1 text-[11px] font-medium text-ink-500">
                  {crumbs.slice(0, -1).map((c) => (
                    <li key={c.label} className="flex items-center gap-1">
                      {c.href ? (
                        <Link href={c.href} className="rounded transition hover:text-gold-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400">
                          {c.label}
                        </Link>
                      ) : (
                        c.label
                      )}
                      <ChevronRight className="h-3 w-3 text-ink-300" />
                    </li>
                  ))}
                  <li className="truncate text-ink-600" aria-current="page">
                    {pageTitle}
                  </li>
                </ol>
              </nav>
              <p className="truncate text-[15px] font-semibold leading-tight tracking-tight text-ink-950">{pageTitle}</p>
            </div>

            <form
              role="search"
              className="relative ml-auto w-full min-w-0 max-w-xs"
              onSubmit={(e) => {
                e.preventDefault()
                router.push(`/students?q=${encodeURIComponent(search.trim())}`)
                setSearch('')
              }}
            >
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Find a student…"
                aria-label="Find a student"
                className="w-full rounded-xl border border-ink-200 bg-field py-2.5 pl-10 pr-4 text-sm text-ink-950 shadow-[inset_0_1px_2px_rgba(0,0,0,0.25)] transition placeholder:text-navy-500 hover:border-ink-300 focus:border-gold-400 focus:outline-none focus:ring-4 focus:ring-gold-400/20"
              />
            </form>

            <div className="hidden items-center gap-3 xl:flex">
              <span className="whitespace-nowrap text-sm font-medium text-ink-500">{today}</span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-gold-400/15 px-3 py-1 text-xs font-bold text-gold-300 ring-1 ring-inset ring-gold-400/30">
                <span className="h-1.5 w-1.5 animate-pulse-ring rounded-full bg-cyan-400" />
                {data.school.currentTerm}
              </span>
            </div>

            {/* Notifications */}
            <div ref={notifRef} className="sm:relative">
              <button
                onClick={() => {
                  setNotifOpen((o) => !o)
                  setProfileOpen(false)
                }}
                className={iconButton}
                aria-label={`Notifications${notifications.length ? `, ${notifications.length} new` : ''}`}
                aria-haspopup="true"
                aria-expanded={notifOpen}
              >
                <Bell className="h-[18px] w-[18px]" />
                {notifications.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-gradient-to-br from-cyan-400 to-electric-500 px-1 text-[10px] font-bold text-white shadow-[0_0_10px_rgba(56,189,248,0.7)]">
                    {notifications.length}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="glass-popover glass-edge absolute inset-x-0 top-[calc(100%+8px)] z-50 origin-top-right animate-drop-in overflow-hidden rounded-2xl sm:inset-x-auto sm:right-0 sm:top-12 sm:w-80">
                  <div className="flex items-center justify-between border-b border-ink-200 px-4 py-3">
                    <p className="text-sm font-semibold text-ink-950">Notifications</p>
                    <span className="text-xs text-ink-500">{notifications.length ? `${notifications.length} need attention` : 'All clear'}</span>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="px-4 py-8 text-center text-sm text-ink-500">You’re all caught up.</p>
                  ) : (
                    <ul className="p-1.5">
                      {notifications.map(({ id, title, text, href, icon: Icon, tone }) => (
                        <li key={id}>
                          <Link href={href} className="flex gap-3 rounded-xl px-3 py-2.5 transition hover:bg-ink-100 focus:outline-none focus-visible:bg-ink-100">
                            <span
                              className={cn(
                                'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset',
                                tone === 'blue' && 'bg-gold-400/15 text-gold-300 ring-gold-400/30',
                                tone === 'amber' && 'bg-cyan-400/10 text-cyan-300 ring-cyan-400/25',
                                tone === 'red' && 'bg-red-50 text-red-600 ring-red-400/25',
                              )}
                            >
                              <Icon className="h-4 w-4" />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-sm font-semibold text-ink-950">{title}</span>
                              <span className="block text-xs text-ink-500">{text}</span>
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Profile */}
            <div ref={profileRef} className="relative">
              <button
                onClick={() => {
                  setProfileOpen((o) => !o)
                  setNotifOpen(false)
                }}
                className="flex items-center gap-2 rounded-xl border border-transparent p-1 transition hover:border-ink-200 hover:bg-ink-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 sm:pr-2"
                aria-label="Account menu"
                aria-haspopup="menu"
                aria-expanded={profileOpen}
              >
                <Avatar first={first} last={last} size="sm" />
                <ChevronDown className={cn('hidden h-4 w-4 text-ink-500 transition-transform duration-200 sm:block', profileOpen && 'rotate-180')} />
              </button>
              {profileOpen && (
                <div role="menu" className="glass-popover glass-edge absolute right-0 top-12 z-50 w-64 origin-top-right animate-drop-in overflow-hidden rounded-2xl">
                  <div className="flex items-center gap-3 border-b border-ink-200 px-4 py-3.5">
                    <Avatar first={first} last={last} />
                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold leading-snug text-ink-950">{user.name}</p>
                      <p className="truncate text-xs text-ink-500">{user.email}</p>
                      <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-gold-400">{ROLE_LABELS[user.role]}</p>
                    </div>
                  </div>
                  <div className="p-1.5">
                    <Link role="menuitem" href="/dashboard" className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-ink-700 transition hover:bg-ink-100 hover:text-ink-950 focus:outline-none focus-visible:bg-ink-100">
                      <LayoutDashboard className="h-4 w-4 text-ink-500" /> Dashboard
                    </Link>
                    {canAccess(user.role, '/settings') && (
                      <Link role="menuitem" href="/settings" className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-ink-700 transition hover:bg-ink-100 hover:text-ink-950 focus:outline-none focus-visible:bg-ink-100">
                        <Settings className="h-4 w-4 text-ink-500" /> School settings
                      </Link>
                    )}
                    <button
                      role="menuitem"
                      onClick={signOut}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-red-600 transition hover:bg-red-50 focus:outline-none focus-visible:bg-red-50"
                    >
                      <LogOut className="h-4 w-4" /> Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8 lg:py-9 print:p-0">
          {allowed ? (
            children
          ) : (
            <div className="glass glass-edge rounded-3xl p-12 text-center">
              <p className="text-xl font-semibold text-ink-950">You don’t have access to this page</p>
              <p className="mt-1 text-sm text-ink-500">Signed in as {ROLE_LABELS[user.role]}.</p>
              <Link href="/dashboard" className="link mt-5 inline-block text-sm">
                Back to dashboard
              </Link>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
