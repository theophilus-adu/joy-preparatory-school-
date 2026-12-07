'use client'

import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  FileCheck2,
  GraduationCap,
  Lock,
  Network,
  Receipt,
  ShieldCheck,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react'
import Link from 'next/link'
import { useMemo } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Badge, Card, CardHeader, StatCard } from '@/components/ui'
import { ALERT_TONE, useAlerts } from '@/lib/alerts'
import { assignmentsFor, classIdsFor } from '@/lib/rbac'
import { ROLE_LABELS, useStore } from '@/lib/store'
import type { AppData, SessionUser } from '@/lib/types'
import {
  BECE_GRADES,
  beceGradeFor,
  cn,
  feeStatusLabel,
  formatDate,
  formatGHS,
  invoiceBalance,
  invoicePaid,
  invoiceStatus,
  isTermLocked,
  scoreTotal,
  SUBMISSION_LABEL,
  todayISO,
} from '@/lib/utils'

type Props = { data: AppData; user: SessionUser }

const BLUE = 'var(--chart-1)'
const CYAN = 'var(--chart-2)'
const PEACH = 'var(--chart-3)'
const GRID = 'var(--chart-grid)'
const AXIS = { fontSize: 11, fill: 'var(--chart-axis)', fontWeight: 500 }
const SERIES_COLOR: Record<string, string> = {
  Attendance: BLUE, Collected: BLUE, Outstanding: PEACH, Boys: BLUE, Girls: CYAN,
  Fees: BLUE, Expenses: PEACH, Average: CYAN,
}

function ChartTooltip({ active, payload, label, unit = '' }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string; unit?: string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-ink-200 bg-surface px-3 py-2 text-xs text-ink-950 shadow-card">
      <p className="mb-1 font-semibold text-ink-950">{label}</p>
      {payload.map((p) => {
        const swatch = SERIES_COLOR[p.name] ?? (p.color?.startsWith('url(') ? CYAN : p.color)
        return (
          <p key={p.name} className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ background: swatch }} />
            <span className="text-ink-600">{p.name}:</span>
            <span className="font-semibold tabular-nums">
              {p.value}
              {unit}
            </span>
          </p>
        )
      })}
    </div>
  )
}

function metrics(data: AppData) {
  const active = data.students.filter((s) => s.status === 'active')
  const billed = data.invoices.reduce((sum, i) => sum + i.amount, 0)
  const collected = data.invoices.reduce((sum, i) => sum + invoicePaid(i, data.payments), 0)
  const outstanding = data.invoices.reduce((sum, i) => sum + invoiceBalance(i, data.payments), 0)
  const expenses = data.expenses.reduce((sum, e) => sum + e.amount, 0)
  const days = Object.keys(data.attendance).sort()
  const trend = days.slice(-10).map((day) => {
    const marks = Object.values(data.attendance[day])
    const present = marks.filter((m) => m !== 'absent').length
    return {
      day: new Date(day + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
      Attendance: marks.length ? Math.round((present / marks.length) * 1000) / 10 : 0,
    }
  })
  const latestRate = trend[trend.length - 1]?.Attendance ?? 0
  const enrolment = data.classes.map((c) => ({
    name: c.name.replace('Nursery ', 'N').replace('Basic ', 'B').replace('KG ', 'KG').replace('JHS ', 'J'),
    Boys: active.filter((s) => s.classId === c.id && s.gender === 'Male').length,
    Girls: active.filter((s) => s.classId === c.id && s.gender === 'Female').length,
  }))
  const methodTotals = data.payments.filter((p) => !p.voided).reduce<Record<string, number>>((acc, p) => {
    acc[p.method] = (acc[p.method] ?? 0) + p.amount
    return acc
  }, {})
  const feesByClass = data.classes.map((c) => {
    const ids = new Set(data.students.filter((s) => s.classId === c.id).map((s) => s.id))
    const invs = data.invoices.filter((i) => ids.has(i.studentId))
    return {
      name: c.name.replace('Nursery ', 'N').replace('Basic ', 'B').replace('KG ', 'KG').replace('JHS ', 'J'),
      Collected: Math.round(invs.reduce((sum, i) => sum + invoicePaid(i, data.payments), 0)),
      Outstanding: Math.round(invs.reduce((sum, i) => sum + invoiceBalance(i, data.payments), 0)),
    }
  })
  const classPerformance = data.classes
    .filter((c) => c.level === 'Primary' || c.level === 'JHS')
    .map((c) => {
      const ids = new Set(data.students.filter((s) => s.classId === c.id).map((s) => s.id))
      const scores = data.scores.filter((s) => ids.has(s.studentId) && s.term === data.school.currentTerm)
      const avg = scores.length ? scores.reduce((sum, s) => sum + scoreTotal(s), 0) / scores.length : null
      return { name: c.name.replace('JHS ', 'J').replace('Basic ', 'B'), Average: avg === null ? 0 : Math.round(avg * 10) / 10, grade: avg === null ? null : beceGradeFor(avg).grade }
    })
  const submissions = data.submissions.filter((s) => s.term === data.school.currentTerm)
  const submittedCount = submissions.filter((s) => s.status === 'submitted' || s.status === 'approved').length
  const attendanceRate = (() => {
    const today = data.attendance[todayISO()]
    if (!today) return latestRate
    const marks = Object.values(today)
    return marks.length ? Math.round((marks.filter((m) => m !== 'absent').length / marks.length) * 1000) / 10 : 0
  })()
  return {
    active, billed, collected, outstanding, expenses, trend, latestRate, attendanceRate,
    enrolment, methodTotals, feesByClass, classPerformance, submissions, submittedCount,
    pendingSubmissions: submissions.filter((s) => s.status === 'submitted').length,
    pendingWaivers: data.waivers.filter((w) => w.status === 'pending').length,
    owing: data.invoices.filter((i) => invoiceBalance(i, data.payments) > 0).length,
    notMarkedToday: !data.attendance[todayISO()],
  }
}

function Banner({ user, data, actions }: Props & { actions: { href: string; label: string; icon: typeof Users }[] }) {
  const greeting = (() => {
    const h = new Date().getHours()
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
  })()
  const displayName = user.name.replace(/^(Mr|Mrs|Ms|Dr)\.?\s+/, '')
  const lastName = displayName.split(' ').filter(Boolean).slice(-1)[0]
  return (
    <>
      <section className="mb-6 border-b border-ink-200 pb-6">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div className="min-w-0">
            <p className="text-[13px] text-ink-500">
              {ROLE_LABELS[user.role]} · {data.school.academicYear} · {data.school.currentTerm}
            </p>
            <h1 className="mt-1 text-[30px] font-semibold leading-tight text-ink-950 sm:text-[34px]">
              {greeting}, {lastName}.
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-600">
              Here’s what needs your attention today. {data.school.currentTerm} ends {formatDate(data.school.termDates[data.school.currentTerm].end)}.
            </p>
          </div>
          {actions.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {actions.map(({ href, label, icon: Icon }, i) => (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    'inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400/60 focus-visible:ring-offset-2',
                    i === 0
                      ? 'bg-brand-600 text-white shadow-sm hover:bg-brand-700'
                      : 'border border-ink-200 bg-surface text-ink-800 hover:bg-ink-50',
                  )}
                >
                  <Icon className="h-4 w-4" /> {label}
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
      <TodoCard />
    </>
  )
}

/** What this person should do next, straight from the same alerts as the bell. */
function TodoCard() {
  const alerts = useAlerts()
  return (
    <Card className="mb-6">
      <CardHeader
        title="Your to-do list"
        description={alerts.length ? 'Start here. Tap an item to go straight to it.' : undefined}
        action={alerts.length ? <Badge tone="amber">{alerts.length} to do</Badge> : undefined}
      />
      {alerts.length === 0 ? (
        <p className="flex items-center gap-2.5 px-5 pb-5 text-sm text-ink-700">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" /> You’re all caught up. Nothing needs your attention right now.
        </p>
      ) : (
        <ul className="grid gap-2 px-3 pb-3 sm:px-4 sm:pb-4 md:grid-cols-2">
          {alerts.map(({ id, title, text, href, action, icon: Icon, tone }) => (
            <li key={id}>
              <Link
                href={href}
                className="group flex h-full items-center gap-3 rounded-xl border border-ink-200 px-3.5 py-3 transition-colors hover:border-ink-300 hover:bg-ink-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
              >
                <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', ALERT_TONE[tone])}>
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-ink-950">{title}</span>
                  <span className="block text-[13px] text-ink-500">{text}</span>
                </span>
                <span className="hidden shrink-0 items-center gap-1 whitespace-nowrap text-[13px] font-semibold text-gold-600 group-hover:text-gold-700 sm:inline-flex">
                  {action} <ArrowRight className="h-3.5 w-3.5" />
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-ink-400 sm:hidden" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function AttendanceChart({ data }: { data: AppData }) {
  const m = useMemo(() => metrics(data), [data])
  return (
    <Card>
      <CardHeader title="Attendance trend" description="Present or late, last 10 school days" action={<Link href="/attendance" className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[13px] font-semibold text-ink-500 transition hover:text-gold-700"><span className="sr-only">Open attendance</span><ArrowUpRight className="h-3.5 w-3.5" /></Link>} />
      <div className="h-64 px-2 pb-4">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={m.trend} margin={{ left: 0, right: 16, top: 12 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="day" tickLine={false} axisLine={false} tick={AXIS} dy={6} />
            <YAxis domain={[80, 100]} tickLine={false} axisLine={false} tick={AXIS} unit="%" width={46} />
            <Tooltip content={<ChartTooltip unit="%" />} cursor={{ stroke: 'var(--chart-cursor-line)', strokeDasharray: '3 3' }} />
            <Area type="monotone" dataKey="Attendance" stroke={BLUE} strokeWidth={2.5} fill={BLUE} fillOpacity={0.1} dot={{ r: 2.5, fill: 'var(--chart-dot)', stroke: BLUE, strokeWidth: 1.5 }} activeDot={{ r: 5, fill: BLUE, stroke: 'var(--chart-dot)', strokeWidth: 2 }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}

function ProprietorDashboard({ data, user }: Props) {
  const m = useMemo(() => metrics(data), [data])
  const net = m.collected - m.expenses
  return (
    <>
      <Banner data={data} user={user} actions={[
        { href: '/users', label: 'Review waivers', icon: ShieldCheck },
        { href: '/subjects', label: 'Curriculum', icon: BookOpen },
        { href: '/allocations', label: 'Teacher allocations', icon: Network },
        { href: '/audit', label: 'Audit log', icon: ClipboardCheck },
      ]} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard featured label="Fee revenue" value={formatGHS(m.collected).replace('.00', '')} hint={`${Math.round((m.collected / Math.max(m.billed, 1)) * 100)}% of ${formatGHS(m.billed).replace('.00', '')} billed`} icon={<Wallet className="h-5 w-5" />} />
        <StatCard label="Outstanding" value={formatGHS(m.outstanding).replace('.00', '')} hint={`${m.owing} students with balances`} icon={<AlertTriangle className="h-5 w-5" />} tone="amber" />
        <StatCard label="Enrolment" value={m.active.length} hint={`Across ${data.classes.length} classes · ${data.staff.length} staff`} icon={<Users className="h-5 w-5" />} />
        <StatCard label="Net position" value={formatGHS(net).replace('.00', '')} hint={`Revenue less GHS ${m.expenses.toLocaleString('en-GH')} expenses · est. payroll ${formatGHS(data.school.payrollBudget).replace('.00', '')}`} icon={<CheckCircle2 className="h-5 w-5" />} tone={net >= 0 ? 'green' : 'red'} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Revenue vs outstanding" description="By class, current term" />
          <div className="h-72 px-2 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={m.feesByClass} margin={{ left: 0, right: 12, top: 12 }} barCategoryGap="20%">
                <CartesianGrid vertical={false} stroke={GRID} />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ ...AXIS, fontSize: 10 }} interval={0} dy={6} />
                <YAxis tickLine={false} axisLine={false} tick={AXIS} width={52} tickFormatter={(v: number) => `${Math.round(v / 1000)}k`} />
                <Tooltip content={<ChartTooltip />} formatter={(v: number) => formatGHS(v)} cursor={{ fill: 'var(--chart-cursor)' }} />
                <Bar dataKey="Collected" fill={BLUE} radius={[6, 6, 0, 0]} />
                <Bar dataKey="Outstanding" fill={PEACH} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <CardHeader title="Payment channels" description="All recorded receipts" />
          <ul className="space-y-3 px-5 pb-5 pt-1">
            {Object.entries(m.methodTotals).sort((a, b) => b[1] - a[1]).map(([method, amount]) => (
              <li key={method}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="text-ink-700">{method}</span>
                  <span className="font-semibold tabular-nums text-ink-950">{formatGHS(amount).replace('.00', '')}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-ink-100">
                  <div className="h-full rounded-full bg-gold-500" style={{ width: `${Math.round((amount / Math.max(m.collected, 1)) * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Enrolment by class" action={
            <div className="flex items-center gap-4 text-xs font-semibold text-ink-600">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-gold-500" /> Boys</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" /> Girls</span>
            </div>
          } />
          <div className="h-72 px-2 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={m.enrolment} margin={{ left: 0, right: 12, top: 12 }} barCategoryGap="22%">
                <CartesianGrid vertical={false} stroke={GRID} />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ ...AXIS, fontSize: 10 }} interval={0} dy={6} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={AXIS} width={32} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--chart-cursor)' }} />
                <Bar dataKey="Boys" stackId="a" fill={BLUE} />
                <Bar dataKey="Girls" stackId="a" fill={CYAN} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Decisions & audit" description="Items needing executive attention" />
          <ul className="divide-y divide-ink-100 px-4 pb-3">
            <li className="flex items-center justify-between gap-3 py-3 text-sm">
              <span className="text-ink-600">Pending waivers</span>
              <Link href="/users" className="inline-flex items-center gap-1 font-semibold text-gold-600 hover:text-gold-700">{m.pendingWaivers} <ArrowRight className="h-3.5 w-3.5" /></Link>
            </li>
            <li className="flex items-center justify-between gap-3 py-3 text-sm">
              <span className="text-ink-600">Audit events</span>
              <Link href="/audit" className="inline-flex items-center gap-1 font-semibold text-gold-600 hover:text-gold-700">{data.auditLog.length} <ArrowRight className="h-3.5 w-3.5" /></Link>
            </li>
            <li className="flex items-center justify-between gap-3 py-3 text-sm">
              <span className="text-ink-600">BECE mock average</span>
              <span className="font-semibold tabular-nums text-ink-950">
                {(() => {
                  const scores = data.scores.filter((s) => s.term === data.school.currentTerm)
                  if (!scores.length) return '—'
                  const avg = scores.reduce((sum, s) => sum + scoreTotal(s), 0) / scores.length
                  return `${beceGradeFor(avg).grade} · ${avg.toFixed(1)}%`
                })()}
              </span>
            </li>
          </ul>
        </Card>
      </div>
    </>
  )
}

function HeadteacherDashboard({ data, user }: Props) {
  const m = useMemo(() => metrics(data), [data])
  const termState = data.terms.find((t) => t.term === data.school.currentTerm)
  const locked = isTermLocked(termState?.gradesLocked ?? false, termState?.override)
  const recent = [...m.submissions].filter((s) => s.status === 'submitted').slice(0, 5)
  const className = (id: string) => data.classes.find((c) => c.id === id)?.name ?? id
  const subjectName = (id: string) => data.subjects.find((s) => s.id === id)?.name ?? id
  return (
    <>
      <Banner data={data} user={user} actions={[
        { href: '/approvals', label: 'Review approvals', icon: FileCheck2 },
        { href: '/grades', label: 'Class broadsheet', icon: GraduationCap },
        { href: '/subjects', label: 'Subjects', icon: BookOpen },
        { href: '/allocations', label: 'Teacher allocations', icon: Network },
      ]} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard featured label="Active students" value={m.active.length} hint={`${data.classes.length} classes, Creche to JHS 3`} icon={<Users className="h-5 w-5" />} />
        <StatCard label="Attendance" value={`${m.attendanceRate}%`} hint={m.notMarkedToday ? 'Today’s register is still open' : 'Today’s register is in'} icon={<CalendarCheck className="h-5 w-5" />} tone="amber" />
        <StatCard label="Marks submitted" value={`${Math.round((m.submittedCount / Math.max(m.submissions.length, 1)) * 100)}%`} hint={`${m.submittedCount} of ${m.submissions.length} marksheets`} icon={<ClipboardCheck className="h-5 w-5" />} />
        <StatCard label="Awaiting approval" value={m.pendingSubmissions} hint="Marksheets and report cards" icon={<FileCheck2 className="h-5 w-5" />} tone={m.pendingSubmissions ? 'amber' : 'green'} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Class performance" description={`Average BECE score · ${data.school.currentTerm}`} />
          <div className="h-72 px-2 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={m.classPerformance} margin={{ left: 0, right: 12, top: 12 }}>
                <CartesianGrid vertical={false} stroke={GRID} />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ ...AXIS, fontSize: 10 }} interval={0} dy={6} />
                <YAxis domain={[0, 100]} tickLine={false} axisLine={false} tick={AXIS} width={32} />
                <Tooltip content={<ChartTooltip unit="%" />} cursor={{ fill: 'var(--chart-cursor)' }} />
                <Bar dataKey="Average" fill={CYAN} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <CardHeader title="Term status" description={data.school.currentTerm} />
          <div className="space-y-4 px-5 pb-5">
            <div className="flex items-center justify-between rounded-xl border border-ink-200 bg-ink-50 px-4 py-3">
              <span className="text-sm text-ink-700">Grade entries</span>
              <Badge tone={locked ? 'red' : 'green'} dot>{locked ? 'Locked' : 'Open'}</Badge>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-ink-200 bg-ink-50 px-4 py-3">
              <span className="text-sm text-ink-700">Report approvals</span>
              <Badge tone={termState?.reportsApproved ? 'green' : 'amber'} dot>{termState?.reportsApproved ? 'Published' : 'In progress'}</Badge>
            </div>
            <div>
              <p className="mb-1 text-xs font-semibold text-ink-500">End-of-term exams</p>
              <p className="text-sm text-ink-700">{formatDate(data.school.termDates[data.school.currentTerm].examStart)} – {formatDate(data.school.termDates[data.school.currentTerm].examEnd)}</p>
            </div>
            <Link href="/approvals" className="inline-flex items-center gap-1 text-sm font-semibold text-gold-600 hover:text-gold-700">Manage term <ArrowRight className="h-3.5 w-3.5" /></Link>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Submission completion" description="Marksheets by class and subject" />
          <div className="max-h-80 space-y-3 overflow-y-auto px-5 pb-5">
            {m.submissions.slice(0, 12).map((s) => (
              <div key={s.id} className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink-800">{className(s.classId)} · {subjectName(s.subjectId)}</p>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink-100">
                    <div className={cn('h-full rounded-full', s.status === 'approved' ? 'bg-emerald-400' : s.status === 'submitted' ? 'bg-gold-400' : s.status === 'returned' ? 'bg-amber-400' : 'bg-ink-300')} style={{ width: s.status === 'approved' ? '100%' : s.status === 'submitted' ? '80%' : s.status === 'returned' ? '55%' : '25%' }} />
                  </div>
                </div>
                <Badge tone={s.status === 'approved' ? 'green' : s.status === 'submitted' ? 'blue' : s.status === 'returned' ? 'amber' : 'gray'}>{SUBMISSION_LABEL[s.status]}</Badge>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader title="Approval queue" action={<Link href="/approvals" className="text-xs font-semibold text-gold-600 hover:text-gold-700">Open</Link>} />
          {recent.length === 0 ? (
            <p className="px-5 pb-6 text-sm text-ink-500">Nothing waiting for approval.</p>
          ) : (
            <ul className="divide-y divide-ink-100 px-4 pb-3">
              {recent.map((s) => (
                <li key={s.id} className="py-2.5 text-sm">
                  <p className="font-medium text-ink-800">{className(s.classId)} · {subjectName(s.subjectId)}</p>
                  <p className="text-xs text-ink-500">Submitted {s.submittedAt ? formatDate(s.submittedAt) : '—'}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  )
}

function TeacherDashboard({ data, user }: Props) {
  const assignments = useMemo(() => assignmentsFor(user, data), [user, data])
  const m = useMemo(() => metrics(data), [data])
  const classIds = useMemo(() => Array.from(classIdsFor(user, data)), [user, data])
  const subjectIds = Array.from(new Set(assignments.map((a) => a.subjectId)))
  const mySubmissions = data.submissions.filter((s) => assignments.some((a) => a.classId === s.classId && a.subjectId === s.subjectId) && s.term === data.school.currentTerm)
  const toComplete = mySubmissions.filter((s) => s.status === 'draft' || s.status === 'returned').length
  const termState = data.terms.find((t) => t.term === data.school.currentTerm)
  const locked = isTermLocked(termState?.gradesLocked ?? false, termState?.override)
  const dates = data.school.termDates[data.school.currentTerm]
  const className = (id: string) => data.classes.find((c) => c.id === id)?.name ?? id
  const subjectName = (id: string) => data.subjects.find((s) => s.id === id)?.name ?? id
  const myStudents = data.students.filter((s) => classIds.includes(s.classId) && s.status === 'active')
  const todayMarks = data.attendance[todayISO()] ?? {}
  const markedToday = myStudents.filter((s) => todayMarks[s.id]).length
  return (
    <>
      <Banner data={data} user={user} actions={[
        { href: '/grades', label: 'Open gradebook', icon: GraduationCap },
        { href: '/attendance', label: 'Mark register', icon: CalendarCheck },
      ]} />
      {locked && (
        <div className="mb-5 flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <Lock className="h-4 w-4" /> <strong>Term Locked.</strong> Grade entry is closed for {data.school.currentTerm}. Contact the Headteacher if a correction is needed.
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard featured label="My classes" value={classIds.length} hint={classIds.map(className).join(', ')} icon={<Users className="h-5 w-5" />} />
        <StatCard label="My subjects" value={subjectIds.length} hint={`${assignments.length} class/subject allocations`} icon={<GraduationCap className="h-5 w-5" />} />
        <StatCard label="Marksheets to complete" value={toComplete} hint={locked ? 'Term is locked' : `${mySubmissions.filter((s) => s.status === 'submitted').length} awaiting approval`} icon={<ClipboardCheck className="h-5 w-5" />} tone={toComplete ? 'amber' : 'green'} />
        <StatCard label="Today’s register" value={`${markedToday}/${myStudents.length}`} hint={markedToday === myStudents.length ? 'All students marked' : 'Students still unmarked'} icon={<CalendarCheck className="h-5 w-5" />} tone={markedToday === myStudents.length ? 'green' : 'amber'} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="My allocations" description="Classes and subjects assigned by the Headteacher" />
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-ink-100">
              <thead><tr><th className="th">Class</th><th className="th">Subject</th><th className="th">Status</th><th className="th" /></tr></thead>
              <tbody className="divide-y divide-ink-100">
                {assignments.slice(0, 12).map((a) => {
                  const sub = mySubmissions.find((s) => s.classId === a.classId && s.subjectId === a.subjectId)
                  return (
                    <tr key={a.id}>
                      <td className="td font-medium text-ink-800">{className(a.classId)}</td>
                      <td className="td">{subjectName(a.subjectId)}</td>
                      <td className="td"><Badge tone={sub?.status === 'approved' ? 'green' : sub?.status === 'submitted' ? 'blue' : sub?.status === 'returned' ? 'amber' : 'gray'}>{SUBMISSION_LABEL[sub?.status ?? 'draft']}</Badge></td>
                      <td className="td text-right"><Link href={`/grades?class=${a.classId}&subject=${a.subjectId}`} className="link inline-flex items-center gap-1 text-sm">{sub?.status === 'returned' || !sub || sub.status === 'draft' ? 'Enter scores' : 'View'} <ArrowUpRight className="h-3.5 w-3.5" /></Link></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader title="Key dates" description={data.school.currentTerm} />
            <div className="space-y-3 px-5 pb-5 text-sm">
              <div className="flex justify-between"><span className="text-ink-500">Term ends</span><span className="font-semibold text-ink-950">{formatDate(dates.end)}</span></div>
              <div className="flex justify-between"><span className="text-ink-500">Exams</span><span className="font-semibold text-ink-950">{formatDate(dates.examStart)}</span></div>
              <div className="flex justify-between"><span className="text-ink-500">Assessment</span><span className="font-semibold text-ink-950">{data.school.assessmentWeight}% / {100 - data.school.assessmentWeight}%</span></div>
            </div>
          </Card>
          <Card>
            <CardHeader title="BECE grading" description="9-point scale used on reports" />
            <div className="grid grid-cols-3 gap-2 px-5 pb-5">
              {BECE_GRADES.map((g) => (
                <div key={g.grade} className="rounded-lg border border-ink-200 bg-ink-50 px-2 py-2 text-center">
                  <p className="text-base font-bold text-ink-950">{g.grade}</p>
                  <p className="text-[10px] text-ink-500">{g.label}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </>
  )
}

function AccountantDashboard({ data, user }: Props) {
  const m = useMemo(() => metrics(data), [data])
  const pending = data.waivers.filter((w) => w.status === 'pending')
  const owingRows = data.invoices
    .map((i) => ({ inv: i, balance: invoiceBalance(i, data.payments), student: data.students.find((s) => s.id === i.studentId)! }))
    .filter((r) => r.balance > 0)
    .sort((a, b) => b.balance - a.balance)
    .slice(0, 6)
  return (
    <>
      <Banner data={data} user={user} actions={[
        { href: '/finance?pay=1', label: 'Record payment', icon: Receipt },
        { href: '/finance?tab=expenses', label: 'Record expense', icon: Wallet },
      ]} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard featured label="Collected" value={formatGHS(m.collected).replace('.00', '')} hint={`${Math.round((m.collected / Math.max(m.billed, 1)) * 100)}% of billed fees`} icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard label="Outstanding" value={formatGHS(m.outstanding).replace('.00', '')} hint={`${m.owing} students with balances`} icon={<Wallet className="h-5 w-5" />} tone="amber" />
        <StatCard label="Mobile money share" value={`${Math.round(((m.methodTotals['MTN MoMo'] ?? 0) + (m.methodTotals['Telecel Cash'] ?? 0) + (m.methodTotals['AT Money'] ?? 0)) / Math.max(m.collected, 1) * 100)}%`} hint="MTN MoMo · Telecel · AT Money" icon={<Receipt className="h-5 w-5" />} />
        <StatCard label="Expenses" value={formatGHS(m.expenses).replace('.00', '')} hint={`${data.expenses.length} logged transactions`} icon={<Wallet className="h-5 w-5" />} tone="red" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Collections by class" description="Current term" />
          <div className="h-72 px-2 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={m.feesByClass} margin={{ left: 0, right: 12, top: 12 }} barCategoryGap="20%">
                <CartesianGrid vertical={false} stroke={GRID} />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ ...AXIS, fontSize: 10 }} interval={0} dy={6} />
                <YAxis tickLine={false} axisLine={false} tick={AXIS} width={52} tickFormatter={(v: number) => `${Math.round(v / 1000)}k`} />
                <Tooltip content={<ChartTooltip />} formatter={(v: number) => formatGHS(v)} cursor={{ fill: 'var(--chart-cursor)' }} />
                <Bar dataKey="Collected" fill={BLUE} radius={[6, 6, 0, 0]} />
                <Bar dataKey="Outstanding" fill={PEACH} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <CardHeader title="Payment methods" description="Receipt value by channel" />
          <ul className="space-y-3 px-5 pb-5 pt-1">
            {Object.entries(m.methodTotals).sort((a, b) => b[1] - a[1]).map(([method, amount]) => (
              <li key={method} className="flex items-center justify-between gap-3 text-sm">
                <span className="text-ink-600">{method}</span>
                <span className="font-semibold tabular-nums text-ink-950">{formatGHS(amount).replace('.00', '')}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Highest balances" action={<Link href="/finance?status=owing" className="text-xs font-semibold text-gold-600 hover:text-gold-700">All invoices</Link>} />
          <ul className="divide-y divide-ink-100 px-4 pb-3">
            {owingRows.map((r) => (
              <li key={r.inv.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div>
                  <p className="font-medium text-ink-800">{r.student.firstName} {r.student.lastName}</p>
                  <p className="text-xs text-ink-500">{feeStatusLabel(r.inv, data.payments)}</p>
                </div>
                <span className="font-semibold tabular-nums text-amber-700">{formatGHS(r.balance).replace('.00', '')}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader title="Waiver requests" description="Awaiting Proprietor decision" />
          {pending.length === 0 ? <p className="px-5 pb-6 text-sm text-ink-500">No pending requests.</p> : (
            <ul className="divide-y divide-ink-100 px-4 pb-3">
              {pending.slice(0, 5).map((w) => {
                const s = data.students.find((x) => x.id === w.studentId)
                return (
                  <li key={w.id} className="py-2.5 text-sm">
                    <p className="font-medium text-ink-800">{s ? `${s.firstName} ${s.lastName}` : w.studentId}</p>
                    <p className="text-xs text-ink-500">{formatGHS(w.amount).replace('.00', '')} · {w.reason}</p>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>
    </>
  )
}

export default function DashboardPage() {
  const { data, user } = useStore()
  if (!user) return null
  if (user.role === 'proprietor') return <ProprietorDashboard data={data} user={user} />
  if (user.role === 'headteacher') return <HeadteacherDashboard data={data} user={user} />
  if (user.role === 'teacher') return <TeacherDashboard data={data} user={user} />
  return <AccountantDashboard data={data} user={user} />
}
