'use client'

import {
  AlertTriangle,
  Bell,
  BookOpen,
  CalendarCheck,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  ChevronsLeft,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Network,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  UserCog,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { canAccessRoute, hasPermission } from '@/lib/rbac'
import { ROLE_LABELS, useStore } from '@/lib/store'
import type { Role } from '@/lib/types'
import { cn, invoicePaid, invoiceStatus, todayISO } from '@/lib/utils'
import { Logo, Wordmark } from './logo'
import { ThemeToggle } from './theme-toggle'
import { Avatar, Spinner } from './ui'

const ALL: Role[] = ['proprietor', 'headteacher', 'teacher', 'accountant']

export const NAV: { href: string; label: string; icon: typeof Users; roles: Role[]; group: string }[] = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ALL, group: 'Overview' },
  { href: '/students', label: 'Students', icon: Users, roles: ALL, group: 'Academics' },
  { href: '/attendance', label: 'Attendance', icon: CalendarCheck, roles: ['proprietor', 'headteacher', 'teacher'], group: 'Academics' },
  { href: '/grades', label: 'Gradebook', icon: GraduationCap, roles: ['headteacher', 'teacher'], group: 'Academics' },
  { href: '/subjects', label: 'Subjects', icon: BookOpen, roles: ['proprietor', 'headteacher'], group: 'Academics' },
  { href: '/allocations', label: 'Allocations', icon: Network, roles: ['proprietor', 'headteacher'], group: 'Academics' },
  { href: '/approvals', label: 'Approvals', icon: CheckCheck, roles: ['headteacher'], group: 'Administration' },
  { href: '/finance', label: 'Finance', icon: Wallet, roles: ['proprietor', 'accountant'], group: 'Office' },
  { href: '/staff', label: 'Staff', icon: UserCog, roles: ['proprietor', 'headteacher'], group: 'Office' },
  { href: '/users', label: 'Accounts & waivers', icon: ShieldCheck, roles: ['proprietor'], group: 'Administration' },
  { href: '/audit', label: 'Audit log', icon: ScrollText, roles: ['proprietor'], group: 'Administration' },
  { href: '/settings', label: 'Settings', icon: Settings, roles: ['proprietor', 'headteacher'], group: 'Office' },
]

export function canAccess(role: Role, pathname: string) {
  return canAccessRoute(role, pathname)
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
  const signingOut = useRef(false)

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
    if (!ready || user) return
    // On an explicit sign-out, drop the return path so the next account starts at
    // its own dashboard rather than a page belonging to the previous role.
    router.replace(signingOut.current ? '/login' : `/login?next=${encodeURIComponent(pathname)}`)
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
    if (hasPermission(user, 'attendance.mark') && !data.attendance[todayISO()]) {
      const dow = new Date().getDay()
      if (dow !== 0 && dow !== 6) list.push({ id: 'register', title: 'Registers not taken', text: 'Today’s attendance hasn’t been marked yet.', href: '/attendance', icon: CalendarCheck, tone: 'blue' })
    }
    if (hasPermission(user, 'academic.approve.reports')) {
      const pending = data.submissions.filter((s) => s.status === 'submitted').length
      if (pending) list.push({ id: 'submissions', title: `${pending} marksheet${pending === 1 ? '' : 's'} to review`, text: 'Submitted by teachers for approval.', href: '/approvals', icon: CheckCheck, tone: 'blue' })
    }
    if (user.role === 'proprietor' || hasPermission(user, 'finance.view.detailed')) {
      const overdue = data.invoices.filter((i) => invoiceStatus(i, data.payments) === 'overdue').length
      if (overdue) list.push({ id: 'overdue', title: `${overdue} overdue invoice${overdue === 1 ? '' : 's'}`, text: 'Past the due date with nothing paid.', href: '/finance?status=overdue', icon: AlertTriangle, tone: 'red' })
      const owing = data.invoices.filter((i) => i.amount - (i.waiverAmount ?? 0) - invoicePaid(i, data.payments) > 0).length
      if (owing) list.push({ id: 'owing', title: `${owing} students owing`, text: `Fees outstanding for ${data.school.currentTerm}.`, href: '/finance?status=owing', icon: Wallet, tone: 'amber' })
    }
    if (hasPermission(user, 'finance.approve.waiver')) {
      const pending = data.waivers.filter((w) => w.status === 'pending').length
      if (pending) list.push({ id: 'waivers', title: `${pending} waiver request${pending === 1 ? '' : 's'}`, text: 'Awaiting your decision.', href: '/users', icon: ShieldCheck, tone: 'amber' })
    }
    return list
  }, [user, data])

  if (!ready || !user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-paper">
        <Logo className="h-12 w-12" />
        <Spinner />
        <p className="text-[13px] text-ink-500">Loading portal</p>
      </div>
    )
  }

  const items = NAV.filter((n) => n.roles.includes(user.role))
  const groups = Array.from(new Set(items.map((i) => i.group)))
  const allowed = canAccess(user.role, pathname)
  const [first, ...rest] = user.name.replace(/^(Mr|Mrs|Ms|Dr)\.?\s+/, '').split(' ')
  const last = rest.join(' ') || first

  const signOut = () => {
    signingOut.current = true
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

  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

  const sidebar = (isCollapsed: boolean) => (
    <div className="flex h-full flex-col border-r border-ink-200 bg-surface">
      <div className={cn('flex items-center border-b border-ink-200 py-5', isCollapsed ? 'justify-center px-3' : 'px-5')}>
        <Link href="/dashboard" className="rounded-xl text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400" aria-label="Joy Preparatory School, dashboard">
          <Wordmark compact={isCollapsed} />
        </Link>
      </div>

      {!isCollapsed && (
        <div className="mx-4 flex items-center justify-between border-b border-ink-200 py-3 text-[11px]">
          <span className="text-ink-500">{data.school.academicYear}</span>
          <span className="rounded-full bg-gold-50 px-2 py-0.5 font-semibold text-gold-700">{data.school.currentTerm}</span>
        </div>
      )}

      <nav className={cn('flex-1 overflow-y-auto overflow-x-hidden py-4', isCollapsed ? 'px-2' : 'px-3')} aria-label="Main">
        {groups.map((g, gi) => (
          <div key={g} className={cn('mb-4', gi > 0 && 'border-t border-ink-200 pt-4')}>
            {isCollapsed ? (
              <span className="sr-only">{g}</span>
            ) : (
              <p className="mb-1.5 px-3 text-[11px] font-semibold text-ink-400">{g}</p>
            )}
            <div className="space-y-0.5">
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
                        'group relative flex items-center gap-2.5 rounded-xl py-2.5 text-[13.5px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400',
                        isCollapsed ? 'justify-center px-0' : 'px-3',
                        active ? 'bg-gold-50 text-gold-700' : 'text-ink-600 hover:bg-ink-100 hover:text-ink-950',
                      )}
                    >
                      <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-gold-600' : 'text-ink-400 group-hover:text-ink-600')} />
                      {!isCollapsed && <span className="truncate">{label}</span>}
                      {active && !isCollapsed && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-gold-500" aria-hidden="true" />}
                    </Link>
                  )
                })}
            </div>
          </div>
        ))}
      </nav>

      <div className={cn('border-t border-ink-200', isCollapsed ? 'p-2' : 'p-3')}>
        <div className={cn('flex items-center gap-2.5', isCollapsed && 'flex-col')}>
          <Avatar first={first} last={last} size="sm" />
          {!isCollapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-ink-950" title={user.name}>{user.name}</p>
              <p className="truncate text-[11px] text-ink-500">{ROLE_LABELS[user.role]}</p>
            </div>
          )}
          <button
            onClick={signOut}
            className="rounded-xl p-1.5 text-ink-400 transition-colors hover:bg-ink-100 hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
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
    'relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-ink-200 bg-surface text-ink-600 transition-colors hover:bg-ink-100 hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400/60'

  return (
    <div className="min-h-screen bg-paper">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'no-print fixed inset-y-0 left-0 z-30 hidden transition-[width] duration-200 lg:block',
          collapsed ? 'w-[76px]' : 'w-[264px]',
        )}
      >
        {sidebar(collapsed)}
        <button
          onClick={toggleCollapsed}
          className="absolute -right-3 top-[68px] z-10 flex h-6 w-6 items-center justify-center rounded-full border border-ink-200 bg-surface text-ink-500 shadow-card transition-colors hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <ChevronsLeft className={cn('h-3.5 w-3.5 transition-transform duration-200', collapsed && 'rotate-180')} />
        </button>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 animate-fade-in bg-black/45" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85%] animate-slide-in-left">
            {sidebar(false)}
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-5 rounded-xl p-1.5 text-ink-500 transition-colors hover:bg-ink-100 hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          </aside>
        </div>
      )}

      <div className={cn('transition-[padding] duration-200 print:pl-0', collapsed ? 'lg:pl-[76px]' : 'lg:pl-[264px]')}>
        <header className="no-print sticky top-0 z-20 border-b border-ink-200/80 bg-paper/85 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-4 sm:gap-3 sm:px-6">
            <button onClick={() => setMobileOpen(true)} className={cn(iconButton, 'lg:hidden')} aria-label="Open menu">
              <Menu className="h-4 w-4" />
            </button>
            <Logo className="hidden h-7 w-7 sm:block lg:hidden" />

            <nav aria-label="Breadcrumb" className="hidden min-w-0 md:block">
              <ol className="flex items-center gap-1.5 text-[12px] text-ink-500">
                {crumbs.slice(0, -1).map((c) => (
                  <li key={c.label} className="flex items-center gap-1.5">
                    {c.href ? (
                      <Link href={c.href} className="rounded-sm transition-colors hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400">
                        {c.label}
                      </Link>
                    ) : (
                      c.label
                    )}
                    <ChevronRight className="h-3 w-3 text-ink-300" />
                  </li>
                ))}
                <li className="truncate font-medium text-ink-800" aria-current="page">
                  {crumbs[crumbs.length - 1].label}
                </li>
              </ol>
            </nav>

            <form
              role="search"
              className="relative ml-auto w-full min-w-0 max-w-xs"
              onSubmit={(e) => {
                e.preventDefault()
                router.push(`/students?q=${encodeURIComponent(search.trim())}`)
                setSearch('')
              }}
            >
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Find a student"
                aria-label="Find a student"
                className="w-full rounded-xl border border-ink-200 bg-surface py-2 pl-9 pr-3 text-[13px] text-ink-950 transition placeholder:text-ink-400 hover:border-ink-300 focus:border-gold-400 focus:outline-none focus:ring-4 focus:ring-gold-400/15"
              />
            </form>

            <div className="hidden items-center gap-3 xl:flex">
              <span className="whitespace-nowrap text-[12px] text-ink-500">{today}</span>
              <span className="whitespace-nowrap rounded-full border border-ink-200 bg-surface px-2.5 py-1 text-[12px] font-medium text-ink-700">
                {data.school.currentTerm}
              </span>
            </div>

            <ThemeToggle />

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
                <Bell className="h-4 w-4" />
                {notifications.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-[16px] min-w-[16px] items-center justify-center rounded-full bg-gold-600 px-1 text-[10px] font-semibold text-white">
                    {notifications.length}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute inset-x-0 top-[calc(100%+8px)] z-50 origin-top-right animate-drop-in overflow-hidden rounded-2xl border border-ink-200 bg-surface shadow-lift sm:inset-x-auto sm:right-0 sm:w-80">
                  <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3">
                    <p className="text-sm font-semibold text-ink-950">Notifications</p>
                    <span className="text-xs text-ink-500">{notifications.length ? `${notifications.length} need attention` : 'All clear'}</span>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="px-4 py-8 text-center text-sm text-ink-500">You’re all caught up.</p>
                  ) : (
                    <ul className="p-1.5">
                      {notifications.map(({ id, title, text, href, icon: Icon, tone }) => (
                        <li key={id}>
                          <Link href={href} className="flex gap-3 rounded-md px-3 py-2.5 transition-colors hover:bg-ink-50 focus:outline-none focus-visible:bg-ink-50">
                            <span
                              className={cn(
                                'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md',
                                tone === 'blue' && 'bg-gold-50 text-gold-600',
                                tone === 'amber' && 'bg-amber-50 text-amber-700',
                                tone === 'red' && 'bg-red-50 text-red-700',
                              )}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-sm font-medium text-ink-950">{title}</span>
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
                className="flex items-center gap-2 rounded-xl border border-transparent p-0.5 transition-colors hover:border-ink-200 hover:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400/50 sm:pr-1.5"
                aria-label="Account menu"
                aria-haspopup="menu"
                aria-expanded={profileOpen}
              >
                <Avatar first={first} last={last} size="sm" />
                <ChevronDown className={cn('hidden h-3.5 w-3.5 text-ink-500 transition-transform duration-200 sm:block', profileOpen && 'rotate-180')} />
              </button>
              {profileOpen && (
                <div role="menu" className="absolute right-0 top-[calc(100%+8px)] z-50 w-64 origin-top-right animate-drop-in overflow-hidden rounded-2xl border border-ink-200 bg-surface shadow-lift">
                  <div className="flex items-center gap-3 border-b border-ink-100 px-4 py-3.5">
                    <Avatar first={first} last={last} />
                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold leading-snug text-ink-950">{user.name}</p>
                      <p className="truncate text-xs text-ink-500">{user.email}</p>
                      <p className="mt-0.5 text-[11px] text-ink-500">{ROLE_LABELS[user.role]}</p>
                    </div>
                  </div>
                  <div className="p-1.5">
                    <Link role="menuitem" href="/dashboard" className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-ink-700 transition-colors hover:bg-ink-50 hover:text-ink-950 focus:outline-none focus-visible:bg-ink-50">
                      <LayoutDashboard className="h-4 w-4 text-ink-400" /> Dashboard
                    </Link>
                    {canAccess(user.role, '/settings') && (
                      <Link role="menuitem" href="/settings" className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-ink-700 transition-colors hover:bg-ink-50 hover:text-ink-950 focus:outline-none focus-visible:bg-ink-50">
                        <Settings className="h-4 w-4 text-ink-400" /> School settings
                      </Link>
                    )}
                    <button
                      role="menuitem"
                      onClick={signOut}
                      className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm text-red-600 transition-colors hover:bg-red-50 focus:outline-none focus-visible:bg-red-50"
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
            <div className="rounded-2xl border border-ink-200 bg-surface p-12 text-center shadow-card">
              <p className="text-lg font-semibold text-ink-950">You don’t have access to this page</p>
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
