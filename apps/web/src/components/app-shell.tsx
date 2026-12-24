'use client'

import {
  History,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  CalendarDays,
  ClipboardList,
  FileBarChart,
  Megaphone,
  UserPlus,
  Briefcase,
  ArrowUpRight,
  CalendarCheck,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  ChevronsLeft,
  GraduationCap,
  LayoutDashboard,
  ListChecks,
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
  WifiOff,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { ALERT_TONE, useAlerts } from '@/lib/alerts'
import { InboxProvider, useInboxState } from '@/lib/inbox'
import { canAccessRoute, canViewClass } from '@/lib/rbac'
import { ROLE_LABELS, useStore } from '@/lib/store'
import type { Role } from '@/lib/types'
import { cn, formatDateTime } from '@/lib/utils'
import { FirstRunSetup } from './first-run-setup'
import { JoyButton, JoyProvider } from './joy/joy-context'
import { Logo } from './logo'
import { ThemeToggle } from './theme-toggle'
import { Avatar, Button, ConfirmDialog, Modal, Spinner } from './ui'

const ALL: Role[] = ['proprietor', 'headteacher', 'teacher', 'accountant']

export const NAV: { href: string; label: string; icon: typeof Users; roles: Role[]; group: string }[] = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ALL, group: 'Overview' },
  { href: '/advice', label: 'What to do', icon: ListChecks, roles: ALL, group: 'Overview' },
  { href: '/students', label: 'Students', icon: Users, roles: ALL, group: 'Academics' },
  { href: '/attendance', label: 'Attendance', icon: CalendarCheck, roles: ['proprietor', 'headteacher', 'teacher'], group: 'Academics' },
  { href: '/grades', label: 'Gradebook', icon: GraduationCap, roles: ['headteacher', 'teacher'], group: 'Academics' },
  { href: '/insights', label: 'Insights', icon: BarChart3, roles: ['proprietor', 'headteacher', 'teacher'], group: 'Academics' },
  { href: '/admissions', label: 'Admissions', icon: UserPlus, roles: ['proprietor', 'headteacher'], group: 'Academics' },
  { href: '/promotion', label: 'Promotion', icon: ArrowUpRight, roles: ['proprietor', 'headteacher', 'teacher'], group: 'Academics' },
  { href: '/timetable', label: 'Timetable', icon: CalendarDays, roles: ALL, group: 'Academics' },
  { href: '/classwork', label: 'Classwork', icon: ClipboardList, roles: ['proprietor', 'headteacher', 'teacher'], group: 'Academics' },
  { href: '/subjects', label: 'Subjects', icon: BookOpen, roles: ['proprietor', 'headteacher'], group: 'Academics' },
  { href: '/allocations', label: 'Allocations', icon: Network, roles: ['proprietor', 'headteacher'], group: 'Academics' },
  { href: '/finance', label: 'Finance', icon: Wallet, roles: ['proprietor', 'accountant'], group: 'Office' },
  { href: '/communications', label: 'Communications', icon: Megaphone, roles: ALL, group: 'Office' },
  { href: '/facilities', label: 'Facilities', icon: Building2, roles: ['proprietor', 'headteacher', 'teacher'], group: 'Office' },
  { href: '/hr', label: 'Leave & payroll', icon: Briefcase, roles: ALL, group: 'Office' },
  { href: '/reports', label: 'Reports', icon: FileBarChart, roles: ['proprietor', 'headteacher', 'accountant'], group: 'Office' },
  { href: '/approvals', label: 'Approvals', icon: CheckCheck, roles: ['headteacher'], group: 'Administration' },
  { href: '/staff', label: 'Staff', icon: UserCog, roles: ['proprietor', 'headteacher'], group: 'Administration' },
  { href: '/users', label: 'Accounts & waivers', icon: ShieldCheck, roles: ['proprietor'], group: 'Administration' },
  { href: '/audit', label: 'Audit log', icon: ScrollText, roles: ['proprietor'], group: 'Administration' },
  { href: '/archive', label: 'Past years', icon: History, roles: ['proprietor', 'headteacher', 'accountant'], group: 'Administration' },
  { href: '/settings', label: 'Settings', icon: Settings, roles: ['proprietor', 'headteacher'], group: 'Administration' },
]

export function canAccess(role: Role, pathname: string) {
  return canAccessRoute(role, pathname)
}

/** The few pages each role uses most, pinned to the bottom bar on phones. */
const MOBILE_TABS: Record<Role, { href: string; label: string }[]> = {
  teacher: [
    { href: '/dashboard', label: 'Home' },
    { href: '/attendance', label: 'Register' },
    { href: '/grades', label: 'Marks' },
    { href: '/students', label: 'Students' },
  ],
  headteacher: [
    { href: '/dashboard', label: 'Home' },
    { href: '/approvals', label: 'Approvals' },
    { href: '/attendance', label: 'Register' },
    { href: '/students', label: 'Students' },
  ],
  proprietor: [
    { href: '/dashboard', label: 'Home' },
    { href: '/advice', label: 'What to do' },
    { href: '/finance', label: 'Finance' },
    { href: '/students', label: 'Students' },
  ],
  accountant: [
    { href: '/dashboard', label: 'Home' },
    { href: '/advice', label: 'What to do' },
    { href: '/finance', label: 'Finance' },
    { href: '/students', label: 'Students' },
  ],
}

/** Typing in an input, textarea, select or editable element. */
function isTyping(el: EventTarget | null) {
  const node = el as HTMLElement | null
  if (!node) return false
  return node.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(node.tagName)
}

const COLLAPSE_KEY = 'joyprep:sidebar-collapsed'
const GROUPS_KEY = 'joyprep:nav-closed'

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
  const {
    ready, dataReady, loadError, setupNeeded, refresh, user, logout, data, mustChangePassword, online, offlineSession, pending, syncNow,
    syncIssues, retrySyncIssue, discardSyncIssue, notice, dismissNotice, credential, dismissCredential,
  } = useStore()
  const pathname = usePathname()
  const router = useRouter()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [clearOpen, setClearOpen] = useState(false)
  const [discarding, setDiscarding] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [collapsed, setCollapsed] = useState(false)
  const [closedGroups, setClosedGroups] = useState<string[]>([])
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [activeHit, setActiveHit] = useState(-1)
  const notifRef = useRef<HTMLDivElement>(null)
  const profileRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLFormElement>(null)
  const searchInput = useRef<HTMLInputElement>(null)
  const signingOut = useRef(false)

  useDismiss(notifRef, notifOpen, () => setNotifOpen(false))
  useDismiss(profileRef, profileOpen, () => setProfileOpen(false))
  useDismiss(searchRef, searchOpen, () => setSearchOpen(false))

  // Press "/" anywhere to jump to student search.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return
      e.preventDefault()
      searchInput.current?.focus()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(COLLAPSE_KEY) === '1')
      const saved = JSON.parse(localStorage.getItem(GROUPS_KEY) ?? '[]')
      if (Array.isArray(saved)) setClosedGroups(saved.filter((g) => typeof g === 'string'))
    } catch {
      // storage unavailable: keep the default
    }
  }, [])

  const toggleGroup = (group: string) =>
    setClosedGroups((current) => {
      const next = current.includes(group) ? current.filter((g) => g !== group) : [...current, group]
      try {
        localStorage.setItem(GROUPS_KEY, JSON.stringify(next))
      } catch {
        // ignore
      }
      return next
    })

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
    if (ready && user && mustChangePassword) router.replace('/login')
  }, [ready, user, mustChangePassword, router])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(dismissNotice, 7000)
    return () => clearTimeout(timer)
  }, [notice, dismissNotice])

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
    setSearchOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!mobileOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMobileOpen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [mobileOpen])

  // Alerts derived from existing data; nothing new is stored.
  const alerts = useAlerts()
  const inbox = useInboxState()
  const unseen = inbox.counts.total
  const notifications = useMemo(() => {
    const { messages, announcements, events, complaints } = inbox.counts
    if (!unseen) return alerts
    const parts = [
      messages && `${messages} message${messages === 1 ? '' : 's'}`,
      announcements && `${announcements} announcement${announcements === 1 ? '' : 's'}`,
      events && `${events} event${events === 1 ? '' : 's'}`,
      complaints && `${complaints} complaint${complaints === 1 ? '' : 's'}`,
    ].filter(Boolean) as string[]
    const tab = messages ? 'messages' : announcements ? 'announcements' : events ? 'events' : 'complaints'
    return [
      {
        id: 'inbox',
        title: unseen === 1 ? 'Something new in Communications' : `${unseen} new in Communications`,
        text: parts.join(', '),
        href: `/communications?tab=${tab}`,
        action: 'Open',
        icon: Megaphone,
        tone: 'blue' as const,
      },
      ...alerts,
    ]
  }, [alerts, inbox.counts, unseen])
  const badge = (n: number) => (n > 99 ? '99+' : String(n))

  // Live student suggestions for the top-bar search, limited to what this role may see.
  const hits = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!user || q.length < 2) return []
    const classes = new Map(data.classes.map((c) => [c.id, c.name]))
    return data.students
      .filter((s) => canViewClass(user, data, s.classId))
      .filter((s) => `${s.firstName} ${s.lastName} ${s.lastName} ${s.firstName} ${s.studentId}`.toLowerCase().includes(q))
      .sort((a, b) => Number(b.status === 'active') - Number(a.status === 'active') || a.lastName.localeCompare(b.lastName))
      .slice(0, 6)
      .map((s) => ({ ...s, className: classes.get(s.classId) ?? '' }))
  }, [search, user, data])

  useEffect(() => setActiveHit(-1), [search])

  if (ready && user && !mustChangePassword && setupNeeded) {
    return <FirstRunSetup role={user.role} name={user.name} onDone={() => void refresh()} onSignOut={() => void logout()} />
  }

  if (ready && user && !mustChangePassword && !dataReady && loadError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-paper px-6 text-center">
        <Logo className="h-12 w-12" />
        <p className="text-lg font-semibold text-ink-950">The school records did not open</p>
        <p role="alert" className="max-w-sm text-sm text-ink-600">{loadError}</p>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              signingOut.current = true
              void logout()
            }}
          >
            Sign out
          </Button>
          <Button onClick={() => refresh()}>Try again</Button>
        </div>
      </div>
    )
  }

  if (!ready || !user || mustChangePassword || !dataReady) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-paper">
        <Logo className="h-12 w-12" />
        <Spinner />
        <p className="text-[13px] text-ink-500">{ready && user && !dataReady ? 'Loading school records' : 'Loading portal'}</p>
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

  const signOutAndClear = () => {
    signingOut.current = true
    setClearOpen(false)
    logout({ forget: true })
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
    <div className="flex h-full flex-col bg-navy-950 text-white">
      <div className={cn('flex items-center border-b border-white/10 py-3.5', isCollapsed ? 'justify-center px-3' : 'px-5')}>
        <div className="flex min-w-0 items-center gap-2.5">
          <JoyButton logoClassName="h-10 w-10 drop-shadow-[0_0_1px_rgba(255,255,255,0.55)]" className="focus-visible:ring-offset-navy-950" />
          {!isCollapsed && (
            <Link href="/dashboard" className="min-w-0 rounded-md leading-tight text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400" aria-label="Joy Preparatory School, dashboard">
              <span className="block truncate text-[14px] font-semibold tracking-tight">Joy Preparatory</span>
              <span className="block truncate text-[11px] opacity-60">School · Mankrong Junction</span>
            </Link>
          )}
        </div>
      </div>

      {!isCollapsed && (
        <div className="mx-4 flex items-center justify-between border-b border-white/10 py-2 text-[11px]">
          <span className="text-white/55">{data.school.academicYear}</span>
          <span className="rounded border border-white/20 px-2 py-0.5 font-medium text-white/85">{data.school.currentTerm}</span>
        </div>
      )}

      <nav className={cn('flex-1 overflow-y-auto overflow-x-hidden py-2', isCollapsed ? 'px-2' : 'px-3')} aria-label="Main">
        {groups.map((g) => {
          const groupItems = items.filter((i) => i.group === g)
          const hasActive = groupItems.some((i) => pathname === i.href || pathname.startsWith(i.href + '/'))
          const titled = g !== 'Overview'
          const open = !titled || isCollapsed || hasActive || !closedGroups.includes(g)
          const listId = `nav-group-${g.toLowerCase()}`
          return (
            <div key={g} className="mb-1.5">
              {isCollapsed ? (
                <span className="sr-only">{g}</span>
              ) : titled ? (
                <button
                  type="button"
                  onClick={() => toggleGroup(g)}
                  aria-expanded={open}
                  aria-controls={listId}
                  className="mb-0.5 flex w-full items-center justify-between rounded-md px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/45 transition-colors hover:text-white/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
                >
                  <span>{g}</span>
                  <ChevronDown className={cn('h-3 w-3 transition-transform duration-150', !open && '-rotate-90')} aria-hidden="true" />
                </button>
              ) : null}
              <div id={listId} className={cn('space-y-0.5', !open && 'hidden')}>
                {groupItems.map(({ href, label, icon: Icon }) => {
                  const active = pathname === href || pathname.startsWith(href + '/')
                  const count = href === '/communications' ? unseen : 0
                  const named = count ? `${label}, ${count} new` : label
                  return (
                    <Link
                      key={href}
                      href={href}
                      title={isCollapsed ? named : undefined}
                      aria-label={isCollapsed || count ? named : undefined}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'group relative flex items-center gap-2.5 rounded-md py-1.5 text-[13.5px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400',
                        isCollapsed ? 'justify-center px-0' : 'px-3',
                        active ? 'bg-white/10 text-white' : 'text-white/70 hover:bg-white/5 hover:text-white',
                      )}
                    >
                      {active && !isCollapsed && <span className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-white" aria-hidden="true" />}
                      <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-white' : 'text-white/45 group-hover:text-white/80')} />
                      {!isCollapsed && <span className="truncate">{label}</span>}
                      {count > 0 &&
                        (isCollapsed ? (
                          <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-gold-400 ring-2 ring-navy-950" aria-hidden="true" />
                        ) : (
                          <span className="ml-auto min-w-[20px] rounded-full bg-gold-400 px-1.5 py-px text-center text-[11px] font-bold leading-[18px] text-navy-950" aria-hidden="true">
                            {badge(count)}
                          </span>
                        ))}
                    </Link>
                  )
                })}
              </div>
            </div>
          )
        })}
      </nav>

      <div className={cn('border-t border-white/10', isCollapsed ? 'p-2' : 'p-3')}>
        <div className={cn('flex items-center gap-2.5', isCollapsed && 'flex-col')}>
          <Avatar first={first} last={last} size="sm" />
          {!isCollapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-white" title={user.name}>{user.name}</p>
              <p className="truncate text-[11px] text-white/50">{ROLE_LABELS[user.role]}</p>
            </div>
          )}
          <button
            onClick={signOut}
            className="rounded-md p-1.5 text-white/50 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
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
    <InboxProvider value={inbox}>
    <JoyProvider>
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

      <div className={cn('joy-push transition-[padding] duration-200 print:pl-0 print:pr-0', collapsed ? 'lg:pl-[76px]' : 'lg:pl-[264px]')}>
        <header className="no-print sticky top-0 z-20 border-b border-ink-200/80 bg-paper/85 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-4 sm:gap-3 sm:px-6">
            <button onClick={() => setMobileOpen(true)} className={cn(iconButton, 'lg:hidden')} aria-label="Open menu">
              <Menu className="h-4 w-4" />
            </button>
            <JoyButton className="lg:hidden" logoClassName="h-8 w-8" />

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
              ref={searchRef}
              role="search"
              className="relative ml-auto w-full min-w-0 max-w-xs"
              onSubmit={(e) => {
                e.preventDefault()
                const hit = activeHit >= 0 ? hits[activeHit] : hits.length === 1 ? hits[0] : null
                router.push(hit ? `/students/${hit.id}` : `/students?q=${encodeURIComponent(search.trim())}`)
                setSearch('')
                setSearchOpen(false)
                searchInput.current?.blur()
              }}
            >
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              <input
                ref={searchInput}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setSearchOpen(true)
                }}
                onFocus={() => setSearchOpen(true)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown' && hits.length) {
                    e.preventDefault()
                    setActiveHit((i) => (i + 1) % hits.length)
                  } else if (e.key === 'ArrowUp' && hits.length) {
                    e.preventDefault()
                    setActiveHit((i) => (i <= 0 ? hits.length - 1 : i - 1))
                  } else if (e.key === 'Escape') {
                    setSearchOpen(false)
                    searchInput.current?.blur()
                  }
                }}
                placeholder="Find a student"
                aria-label="Find a student by name or ID"
                role="combobox"
                aria-expanded={searchOpen && search.trim().length >= 2}
                aria-controls="student-search-results"
                aria-activedescendant={activeHit >= 0 ? `search-hit-${activeHit}` : undefined}
                autoComplete="off"
                className="w-full rounded-xl border border-ink-200 bg-surface py-2 pl-9 pr-3 text-base text-ink-950 transition placeholder:text-ink-400 hover:border-ink-300 focus:border-gold-400 focus:outline-none focus:ring-4 focus:ring-gold-400/15 sm:text-[13px] lg:pr-9"
              />
              {!search && (
                <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded-md border border-ink-200 bg-ink-50 px-1.5 text-[11px] font-medium text-ink-500 lg:block" title="Press / to search">
                  /
                </kbd>
              )}
              {searchOpen && search.trim().length >= 2 && (
                <div className="absolute inset-x-0 top-[calc(100%+8px)] z-50 min-w-[18rem] animate-drop-in overflow-hidden rounded-2xl border border-ink-200 bg-surface shadow-lift sm:left-auto sm:right-0 sm:w-80">
                  {hits.length === 0 ? (
                    <p className="px-4 py-5 text-center text-sm text-ink-500">No student matches “{search.trim()}”.</p>
                  ) : (
                    <ul id="student-search-results" role="listbox" aria-label="Matching students" className="p-1.5">
                      {hits.map((s, i) => (
                        <li key={s.id} id={`search-hit-${i}`} role="option" aria-selected={i === activeHit}>
                          <Link
                            href={`/students/${s.id}`}
                            onClick={() => setSearch('')}
                            onMouseEnter={() => setActiveHit(i)}
                            className={cn('flex items-center gap-3 rounded-xl px-3 py-2 transition-colors', i === activeHit ? 'bg-ink-100' : 'hover:bg-ink-50')}
                          >
                            <Avatar first={s.firstName} last={s.lastName} size="sm" />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium text-ink-950">
                                {s.firstName} {s.lastName}
                              </span>
                              <span className="block truncate text-xs text-ink-500">
                                {s.className} · {s.studentId}
                                {s.status !== 'active' && ' · Inactive'}
                              </span>
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      router.push(`/students?q=${encodeURIComponent(search.trim())}`)
                      setSearch('')
                      setSearchOpen(false)
                    }}
                    className="flex w-full items-center justify-between border-t border-ink-100 bg-ink-50 px-4 py-2.5 text-left text-[13px] font-medium text-gold-600 transition-colors hover:text-gold-700"
                  >
                    See all results in Students <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </form>

            <span className="hidden whitespace-nowrap text-[12px] text-ink-500 xl:block">
              {today} · {data.school.currentTerm}
            </span>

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
                            <span className={cn('mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md', ALERT_TONE[tone])}>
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
                    <button
                      role="menuitem"
                      onClick={() => setClearOpen(true)}
                      className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm text-ink-600 transition-colors hover:bg-ink-50 focus:outline-none focus-visible:bg-ink-50"
                    >
                      <WifiOff className="h-4 w-4" /> Sign out and clear this phone
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {(!online || pending > 0) && (
          <div role="status" className="no-print flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-amber-100 px-4 py-2 text-[13px] font-medium text-amber-900">
            <WifiOff className="h-4 w-4" aria-hidden />
            <span>
              {!online
                ? navigator.onLine
                  ? 'The school server is not answering, so you are working with the data saved on this phone. '
                  : offlineSession
                    ? 'You are working offline with the data saved on this phone. '
                    : 'You are offline. '
                : ''}
              {pending > 0
                ? `${pending} change${pending === 1 ? '' : 's'} saved on this device, waiting to sync.`
                : 'Changes will be saved when the connection returns.'}
            </span>
            {online && pending > 0 && (
              <button type="button" data-write onClick={() => void syncNow()} className="rounded-md px-2 py-0.5 font-semibold underline focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-700">
                Sync now
              </button>
            )}
          </div>
        )}
        {syncIssues.length > 0 && (
          <div role="alert" className="no-print bg-red-100 px-4 py-3 text-[13px] text-red-900">
            <div className="mx-auto max-h-72 max-w-4xl overflow-y-auto">
              <p className="font-semibold">
                {syncIssues.length} change{syncIssues.length === 1 ? '' : 's'} saved offline could not be sent. {syncIssues.length === 1 ? 'It is' : 'They are'} still on this device.
              </p>
              <ul className="mt-2 divide-y divide-red-200">
                {syncIssues.map((issue) => (
                  <li key={issue.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-2">
                    <div className="min-w-0 flex-1 basis-60">
                      <p className="font-semibold">
                        {issue.label} <span className="font-normal">· {formatDateTime(issue.at)}</span>
                      </p>
                      <p>{issue.message}</p>
                      {issue.detail && <p className="mt-0.5 whitespace-pre-line break-words text-red-800">You entered: {issue.detail}</p>}
                    </div>
                    <div className="flex shrink-0 gap-2">
                      {issue.canRetry && (
                        <Button size="sm" variant="secondary" write onClick={() => retrySyncIssue(issue.id)} aria-label={`Try again: ${issue.label}`}>
                          Try again
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => setDiscarding(issue.id)} aria-label={`Discard: ${issue.label}`}>
                        Discard
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
        <ConfirmDialog
          open={discarding !== null}
          title="Discard this change?"
          description="What you entered is removed from this device and is not sent to the school."
          confirmLabel="Discard"
          danger
          onConfirm={async () => {
            if (discarding) await discardSyncIssue(discarding)
            setDiscarding(null)
          }}
          onCancel={() => setDiscarding(null)}
        />
        <ConfirmDialog
          open={clearOpen}
          title="Sign out and clear this phone?"
          description={
            pending + syncIssues.length > 0
              ? `${pending + syncIssues.length} change${pending + syncIssues.length === 1 ? ' has' : 's have'} not been sent yet and will be lost. Connect to the internet and send or write them down first.`
              : 'Your saved school data is removed from this phone. You will need the internet to sign in next time.'
          }
          confirmLabel="Sign out and clear"
          danger
          onConfirm={signOutAndClear}
          onCancel={() => setClearOpen(false)}
        />
        <main id="main" className="mx-auto max-w-7xl px-4 pb-28 pt-7 sm:px-6 lg:px-8 lg:py-9 print:p-0">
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

      {/* Phone bottom bar: the role's most-used pages, one tap away */}
      <nav
        aria-label="Quick links"
        className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-ink-200 bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <ul className="mx-auto flex max-w-lg">
          {MOBILE_TABS[user.role].map((tab) => {
            const item = NAV.find((n) => n.href === tab.href)
            if (!item || !canAccess(user.role, tab.href)) return null
            const Icon = item.icon
            const active = pathname === tab.href || pathname.startsWith(tab.href + '/')
            return (
              <li key={tab.href} className="flex-1">
                <Link
                  href={tab.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex flex-col items-center gap-1 px-1 pb-2 pt-2.5 text-[11px] font-semibold transition-colors focus:outline-none focus-visible:bg-ink-100',
                    active ? 'text-gold-600' : 'text-ink-500 hover:text-ink-950',
                  )}
                >
                  <span className={cn('relative flex h-7 w-12 items-center justify-center rounded-full transition-colors', active && 'bg-gold-50')}>
                    <Icon className="h-[18px] w-[18px]" />
                    {tab.href === '/communications' && unseen > 0 && (
                      <span className="absolute -top-1 right-1 min-w-[18px] rounded-full bg-gold-400 px-1 text-center text-[10px] font-bold leading-[16px] text-navy-950">
                        {badge(unseen)}
                      </span>
                    )}
                  </span>
                  {tab.label}
                </Link>
              </li>
            )
          })}
          <li className="flex-1">
            <button
              onClick={() => setMobileOpen(true)}
              className="flex w-full flex-col items-center gap-1 px-1 pb-2 pt-2.5 text-[11px] font-semibold text-ink-500 transition-colors hover:text-ink-950 focus:outline-none focus-visible:bg-ink-100"
            >
              <span className="relative flex h-7 w-12 items-center justify-center rounded-full">
                <Menu className="h-[18px] w-[18px]" />
                {unseen > 0 && !MOBILE_TABS[user.role].some((t) => t.href === '/communications') && (
                  <span className="absolute right-2.5 top-0.5 h-2 w-2 rounded-full bg-gold-400 ring-2 ring-surface" aria-hidden="true" />
                )}
              </span>
              More
            </button>
          </li>
        </ul>
      </nav>

      {notice && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[70] flex justify-center px-4 lg:bottom-6">
          <div
            role={notice.tone === 'error' ? 'alert' : 'status'}
            className={cn(
              'pointer-events-auto flex max-w-xl items-start gap-3 rounded-xl border py-3 pl-4 pr-3 text-sm font-medium shadow-lift',
              notice.tone === 'error' ? 'border-red-200 bg-red-50 text-red-800' : 'border-ink-200 bg-surface text-ink-950',
            )}
          >
            <span>{notice.text}</span>
            <button type="button" onClick={dismissNotice} aria-label="Dismiss message" className="rounded-md p-1 hover:bg-black/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {credential && (
        <Modal
          open
          onClose={dismissCredential}
          title={credential.title}
          description="Give these details to the person privately. The password is shown only once and they must change it when they first sign in."
          footer={<Button onClick={dismissCredential}>I have noted them</Button>}
        >
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-xs font-semibold text-ink-500">{credential.identifierLabel ?? 'Email'}</dt>
              <dd className="mt-0.5 font-medium text-ink-950">{credential.identifier}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-ink-500">Temporary password</dt>
              <dd className="mt-0.5 select-all rounded-lg bg-ink-100 px-3 py-2 font-mono text-base tracking-wide text-ink-950" data-testid="temporary-password" data-joy-private="">
                {credential.password}
              </dd>
            </div>
          </dl>
        </Modal>
      )}
    </div>
    </JoyProvider>
    </InboxProvider>
  )
}
