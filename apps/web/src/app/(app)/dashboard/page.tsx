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
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useMemo } from 'react'
import { Badge, Card, CardHeader, StatCard } from '@/components/ui'
import { AdviceCard } from '@/components/advice/card'
import { ALERT_TONE, useAlerts } from '@/lib/alerts'
import { pupilCount, yearMoney } from '@/lib/money'
import { assignmentsFor, classIdsFor } from '@/lib/rbac'
import { ROLE_LABELS, useStore } from '@/lib/store'
import type { AppData, SessionUser } from '@/lib/types'
import {
  averageTotal,
  cn,
  feeStatusLabel,
  formatDate,
  formatGHS,
  hasLeft,
  invoiceBalance,
  invoicePaid,
  invoicePeriod,
  isSchoolDay,
  isTermLocked,
  round1,
  round2,
  SUBMISSION_LABEL,
  todayISO,
} from '@/lib/utils'

type Props = { data: AppData; user: SessionUser }

const chartLoading = () => <div className="h-full animate-pulse rounded-lg bg-ink-100" aria-busy="true" aria-label="Loading chart" />
const AttendanceTrendChart = dynamic(() => import('@/components/dashboard/charts').then((m) => m.AttendanceTrendChart), { ssr: false, loading: chartLoading })
const FeesChart = dynamic(() => import('@/components/dashboard/charts').then((m) => m.FeesChart), { ssr: false, loading: chartLoading })
const EnrolmentChart = dynamic(() => import('@/components/dashboard/charts').then((m) => m.EnrolmentChart), { ssr: false, loading: chartLoading })
const PerformanceChart = dynamic(() => import('@/components/dashboard/charts').then((m) => m.PerformanceChart), { ssr: false, loading: chartLoading })


function metrics(data: AppData) {
  const active = data.students.filter((s) => s.status === 'active')
  const { billed, collected, outstanding, expenses, ...money } = yearMoney(data)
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
  const methodTotals = Object.fromEntries(Object.entries(money.methods).map(([method, row]) => [method, row.total]))
  const feesByClass = data.classes.map((c) => {
    const ids = new Set(data.students.filter((s) => s.classId === c.id).map((s) => s.id))
    const invs = money.current.filter((i) => ids.has(i.studentId))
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
      const avg = averageTotal(scores)
      return { name: c.name.replace('JHS ', 'J').replace('Basic ', 'B'), Average: avg === null ? 0 : round1(avg) }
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
    owing: money.owingPupils,
    earlierOwed: money.earlierOwed,
    earlierPupils: money.earlierPupils,
    expenseCount: money.expenseCount,
    staffCount: data.staff.filter((s) => !hasLeft(s)).length,
    notMarkedToday: !data.attendance[todayISO()],
    schoolToday: isSchoolDay(data.school),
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
      <section className="mb-5">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div className="min-w-0">
            <p className="text-[13px] text-ink-500">
              {ROLE_LABELS[user.role]} · {data.school.academicYear} · {data.school.currentTerm}
            </p>
            <h1 className="mt-1 text-2xl font-semibold leading-tight tracking-tight text-ink-950 sm:text-[30px]">
              {greeting}, {lastName}
            </h1>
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
      <AdviceCard />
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
        action={alerts.length ? <Badge tone="amber">{alerts.length} to do</Badge> : undefined}
      />
      {alerts.length === 0 ? (
        <p className="flex items-center gap-2.5 px-5 pb-5 text-sm text-ink-700">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" /> All caught up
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
        <AttendanceTrendChart data={m.trend} />
      </div>
    </Card>
  )
}

function EarlierYears({ owed, pupils }: { owed: number; pupils: number }) {
  if (owed <= 0) return null
  return <StatCard label="From earlier years" value={formatGHS(owed).replace('.00', '')} hint={`${pupilCount(pupils)} still owing`} tone="amber" />
}

function ProprietorDashboard({ data, user }: Props) {
  const m = useMemo(() => metrics(data), [data])
  const net = round2(m.collected - m.expenses)
  return (
    <>
      <Banner data={data} user={user} actions={[
        { href: '/users', label: 'Review waivers', icon: ShieldCheck },
        { href: '/finance', label: 'Open finance', icon: Wallet },
      ]} />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard featured label="Fees collected this year" value={formatGHS(m.collected).replace('.00', '')} hint={`${Math.round((m.collected / Math.max(m.billed, 1)) * 100)}% of ${formatGHS(m.billed).replace('.00', '')} billed`} icon={<Wallet className="h-5 w-5" />} />
        <StatCard label="Outstanding this year" value={formatGHS(m.outstanding).replace('.00', '')} hint={`${pupilCount(m.owing)} still owing`} icon={<AlertTriangle className="h-5 w-5" />} tone="amber" />
        <StatCard label="Enrolment" value={m.active.length} hint={`Across ${data.classes.length} classes · ${m.staffCount} staff`} icon={<Users className="h-5 w-5" />} />
        <StatCard label="Net this year" value={formatGHS(net).replace('.00', '')} hint={`After GHS ${m.expenses.toLocaleString('en-GH')} in expenses`} icon={<CheckCircle2 className="h-5 w-5" />} tone={net >= 0 ? 'green' : 'red'} />
        <EarlierYears owed={m.earlierOwed} pupils={m.earlierPupils} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Revenue vs outstanding" description="By class, this academic year" />
          <div className="h-72 px-2 pb-4">
            <FeesChart data={m.feesByClass} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Payment channels" description="Receipts for this academic year" />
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
            <EnrolmentChart data={m.enrolment} />
          </div>
        </Card>

        <Card>
          <CardHeader title="Decisions and audit" />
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
              <span className="text-ink-600">Average score this term</span>
              <span className="font-semibold tabular-nums text-ink-950">
                {(() => {
                  const scores = data.scores.filter((s) => s.term === data.school.currentTerm)
                  const avg = averageTotal(scores)
                  return avg === null ? '—' : `${avg.toFixed(1)}%`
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
  const statusCounts = {
    approved: m.submissions.filter((s) => s.status === 'approved').length,
    submitted: m.submissions.filter((s) => s.status === 'submitted').length,
    returned: m.submissions.filter((s) => s.status === 'returned').length,
    draft: m.submissions.filter((s) => s.status === 'draft').length,
  }
  const open = m.submissions.filter((s) => s.status !== 'approved')
  const className = (id: string) => data.classes.find((c) => c.id === id)?.name ?? id
  const subjectName = (id: string) => data.subjects.find((s) => s.id === id)?.name ?? id
  return (
    <>
      <Banner data={data} user={user} actions={[
        { href: '/approvals', label: 'Review approvals', icon: FileCheck2 },
        { href: '/grades', label: 'Class broadsheet', icon: GraduationCap },
      ]} />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard featured label="Active students" value={m.active.length} hint={`${data.classes.length} classes, Creche to JHS 3`} icon={<Users className="h-5 w-5" />} />
        <StatCard label="Attendance" value={`${m.attendanceRate}%`} hint={!m.notMarkedToday ? 'Today’s register is in' : m.schoolToday ? 'Today’s register is still open' : 'Last register · no school today'} icon={<CalendarCheck className="h-5 w-5" />} tone="amber" />
        <StatCard label="Marks submitted" value={`${Math.round((m.submittedCount / Math.max(m.submissions.length, 1)) * 100)}%`} hint={`${m.submittedCount} of ${m.submissions.length} marksheets`} icon={<ClipboardCheck className="h-5 w-5" />} />
        <StatCard label="Awaiting approval" value={m.pendingSubmissions} hint="Marksheets and report cards" icon={<FileCheck2 className="h-5 w-5" />} tone={m.pendingSubmissions ? 'amber' : 'green'} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Class performance" description={`Average score · ${data.school.currentTerm}`} />
          <div className="h-72 px-2 pb-4">
            <PerformanceChart data={m.classPerformance} />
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
          <CardHeader title="Marksheet progress" description={`${m.submissions.length} marksheets this term`} />
          <div className="px-5 pb-5">
            <div className="flex h-2 overflow-hidden rounded-full bg-ink-100" role="img" aria-label={`${statusCounts.approved} approved, ${statusCounts.submitted} awaiting approval, ${statusCounts.returned} returned, ${statusCounts.draft} draft`}>
              <div className="bg-emerald-500" style={{ width: `${(statusCounts.approved / Math.max(m.submissions.length, 1)) * 100}%` }} />
              <div className="bg-gold-400" style={{ width: `${(statusCounts.submitted / Math.max(m.submissions.length, 1)) * 100}%` }} />
              <div className="bg-amber-400" style={{ width: `${(statusCounts.returned / Math.max(m.submissions.length, 1)) * 100}%` }} />
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
              {([['Approved', statusCounts.approved], ['Awaiting approval', statusCounts.submitted], ['Returned', statusCounts.returned], ['Draft', statusCounts.draft]] as const).map(([label, n]) => (
                <div key={label}>
                  <dt className="text-xs text-ink-500">{label}</dt>
                  <dd className="text-lg font-semibold tabular-nums text-ink-950">{n}</dd>
                </div>
              ))}
            </dl>
          </div>
          {open.length > 0 && (
            <>
              <p className="border-t border-ink-100 px-5 pb-1 pt-3 text-xs font-semibold text-ink-500">Still open</p>
              <ul className="max-h-64 divide-y divide-ink-100 overflow-y-auto px-5 pb-3">
                {open.slice(0, 12).map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span className="min-w-0 truncate text-ink-800">{className(s.classId)} · {subjectName(s.subjectId)}</span>
                    <Badge tone={s.status === 'submitted' ? 'blue' : s.status === 'returned' ? 'amber' : 'gray'}>{SUBMISSION_LABEL[s.status]}</Badge>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
        <Card>
          <CardHeader title="Approval queue" action={<Link href="/approvals" className="text-[13px] font-semibold text-gold-600 hover:text-gold-700">View all</Link>} />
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
  const noRegister = markedToday === 0 && !isSchoolDay(data.school)
  return (
    <>
      <Banner data={data} user={user} actions={[
        { href: '/grades', label: 'Open gradebook', icon: GraduationCap },
        { href: '/attendance', label: 'Mark register', icon: CalendarCheck },
      ]} />
      {locked && (
        <div className="mb-5 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <Lock className="h-4 w-4" /> <strong>Term Locked.</strong> Grade entry is closed for {data.school.currentTerm}. Contact the Headteacher if a correction is needed.
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard featured label="My classes" value={classIds.length} hint={classIds.map(className).join(', ')} icon={<Users className="h-5 w-5" />} />
        <StatCard label="My subjects" value={subjectIds.length} hint={`${assignments.length} class/subject allocations`} icon={<GraduationCap className="h-5 w-5" />} />
        <StatCard label="Marksheets to complete" value={toComplete} hint={locked ? 'Term is locked' : `${mySubmissions.filter((s) => s.status === 'submitted').length} awaiting approval`} icon={<ClipboardCheck className="h-5 w-5" />} tone={toComplete ? 'amber' : 'green'} />
        <StatCard label="Today’s register" value={noRegister ? '–' : `${markedToday}/${myStudents.length}`} hint={noRegister ? 'No school today' : markedToday === myStudents.length ? 'All students marked' : 'Students still unmarked'} icon={<CalendarCheck className="h-5 w-5" />} tone={noRegister || markedToday === myStudents.length ? 'green' : 'amber'} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="My allocations" description="Classes and subjects assigned by the Headteacher" />
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-ink-100">
              <thead><tr><th className="th">Class</th><th className="th">Subject</th><th className="th hidden sm:table-cell">Status</th><th className="th"><span className="sr-only">Action</span></th></tr></thead>
              <tbody className="divide-y divide-ink-100">
                {assignments.slice(0, 12).map((a) => {
                  const sub = mySubmissions.find((s) => s.classId === a.classId && s.subjectId === a.subjectId)
                  return (
                    <tr key={a.id}>
                      <td className="td font-medium text-ink-800">{className(a.classId)}</td>
                      <td className="td">{subjectName(a.subjectId)}</td>
                      <td className="td hidden sm:table-cell"><Badge tone={sub?.status === 'approved' ? 'green' : sub?.status === 'submitted' ? 'blue' : sub?.status === 'returned' ? 'amber' : 'gray'}>{SUBMISSION_LABEL[sub?.status ?? 'draft']}</Badge></td>
                      <td className="td whitespace-nowrap text-right"><Link href={`/grades?class=${a.classId}&subject=${a.subjectId}`} className="link inline-flex items-center gap-1 text-sm">{sub?.status === 'returned' || !sub || sub.status === 'draft' ? 'Enter scores' : 'View'} <ArrowUpRight className="h-3.5 w-3.5" /></Link></td>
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
        </div>
      </div>
    </>
  )
}

function AccountantDashboard({ data, user }: Props) {
  const m = useMemo(() => metrics(data), [data])
  const pending = data.waivers.filter((w) => w.status === 'pending')
  const owingRows = data.invoices
    .map((i) => ({ inv: i, balance: invoiceBalance(i, data.payments), student: data.students.find((s) => s.id === i.studentId) }))
    .filter((r) => r.balance > 0)
    .sort((a, b) => b.balance - a.balance)
    .slice(0, 6)
  return (
    <>
      <Banner data={data} user={user} actions={[
        { href: '/finance?pay=1', label: 'Record payment', icon: Receipt },
        { href: '/finance?tab=expenses', label: 'Record expense', icon: Wallet },
      ]} />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard featured label="Collected this year" value={formatGHS(m.collected).replace('.00', '')} hint={`${Math.round((m.collected / Math.max(m.billed, 1)) * 100)}% of ${formatGHS(m.billed).replace('.00', '')} billed`} icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard label="Outstanding this year" value={formatGHS(m.outstanding).replace('.00', '')} hint={`${pupilCount(m.owing)} still owing`} icon={<Wallet className="h-5 w-5" />} tone="amber" />
        <StatCard label="Mobile money share" value={`${Math.round(((m.methodTotals['MTN MoMo'] ?? 0) + (m.methodTotals['Telecel Cash'] ?? 0) + (m.methodTotals['AT Money'] ?? 0)) / Math.max(m.collected, 1) * 100)}%`} hint="MTN MoMo · Telecel · AT Money" icon={<Receipt className="h-5 w-5" />} />
        <StatCard label="Expenses this year" value={formatGHS(m.expenses).replace('.00', '')} hint={`${m.expenseCount} logged transactions`} icon={<Wallet className="h-5 w-5" />} tone="red" />
        <EarlierYears owed={m.earlierOwed} pupils={m.earlierPupils} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Collections by class" description="This academic year" />
          <div className="h-72 px-2 pb-4">
            <FeesChart data={m.feesByClass} />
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
          <CardHeader title="Highest balances" action={<Link href="/finance?status=owing" className="text-[13px] font-semibold text-gold-600 hover:text-gold-700">View all</Link>} />
          <ul className="divide-y divide-ink-100 px-4 pb-3">
            {owingRows.map((r) => (
              <li key={r.inv.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div>
                  <p className="font-medium text-ink-800">{r.student ? `${r.student.firstName} ${r.student.lastName}` : 'Former pupil'}</p>
                  <p className="text-xs text-ink-500">{invoicePeriod(r.inv, data.school)} · {feeStatusLabel(r.inv, data.payments)}</p>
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
