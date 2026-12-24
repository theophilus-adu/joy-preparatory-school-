'use client'

import { AlertTriangle, CalendarCheck, CheckCheck, ClipboardList, ShieldCheck, Undo2, Wallet, type LucideIcon } from 'lucide-react'
import { useMemo } from 'react'
import { assignmentsFor, canViewReports, classIdsFor, hasPermission } from './rbac'
import { useStore } from './store'
import { invoiceBalance, invoiceStatus, isTermLocked, isSchoolDay, isThisYear, todayISO } from './utils'

export type Alert = {
  id: string
  title: string
  text: string
  href: string
  /** Verb for the button, e.g. "Take register". */
  action: string
  icon: LucideIcon
  tone: 'blue' | 'amber' | 'red'
}

const plural = (n: number, word: string, many = `${word}s`) => `${n} ${n === 1 ? word : many}`

/**
 * Things the signed-in person should act on, worked out from existing data.
 * Drives the notification bell and the dashboard to-do list.
 */
export function useAlerts(): Alert[] {
  const { user, data } = useStore()

  return useMemo(() => {
    if (!user) return []
    const list: Alert[] = []

    // Today's registers
    const schoolToday = isSchoolDay(data.school)
    if (hasPermission(user, 'attendance.mark') && schoolToday) {
      const today = data.attendance[todayISO()] ?? {}
      const scope = user.role === 'teacher' ? classIdsFor(user, data) : new Set(data.classes.map((c) => c.id))
      const open = data.classes.filter((c) => {
        if (!scope.has(c.id)) return false
        const enrolled = data.students.filter((s) => s.classId === c.id && s.status === 'active')
        return enrolled.length > 0 && enrolled.some((s) => !today[s.id])
      })
      if (open.length) {
        list.push({
          id: 'register',
          title: open.length === 1 ? `Take today’s register for ${open[0].name}` : `${open.length} registers not taken today`,
          text:
            open.length === 1
              ? 'Mark each student present, late or absent.'
              : `${open.slice(0, 4).map((c) => c.name).join(', ')}${open.length > 4 ? ' and others' : ''}`,
          href: `/attendance?class=${open[0].id}`,
          action: 'Take register',
          icon: CalendarCheck,
          tone: 'blue',
        })
      }
    }

    // Registers the teachers have not taken yet
    if (user.role === 'headteacher' && schoolToday) {
      const today = data.attendance[todayISO()] ?? {}
      const open = data.classes.filter((c) => {
        const enrolled = data.students.filter((s) => s.classId === c.id && s.status === 'active')
        return enrolled.length > 0 && enrolled.some((s) => !today[s.id])
      })
      if (open.length) {
        list.push({
          id: 'registers-open',
          title: open.length === 1 ? `${open[0].name} has not taken today’s register` : `${open.length} classes have not taken today’s register`,
          text:
            open.length === 1
              ? 'The class teacher marks it. You can see it here once it is saved.'
              : `${open.slice(0, 4).map((c) => c.name).join(', ')}${open.length > 4 ? ' and others' : ''}`,
          href: `/attendance?class=${open[0].id}`,
          action: 'View registers',
          icon: CalendarCheck,
          tone: 'amber',
        })
      }
    }

    // A teacher's own marksheets
    if (hasPermission(user, 'academic.submit.marks')) {
      const term = data.school.currentTerm
      const state = data.terms.find((t) => t.term === term)
      if (!isTermLocked(state?.gradesLocked ?? false, state?.override)) {
        const mine = assignmentsFor(user, data).map((a) => ({
          a,
          sub: data.submissions.find((s) => s.classId === a.classId && s.subjectId === a.subjectId && s.term === term),
        }))
        const returned = mine.filter((x) => x.sub?.status === 'returned')
        const todo = mine.filter((x) => !x.sub || x.sub.status === 'draft')
        if (returned.length) {
          list.push({
            id: 'returned',
            title: `${plural(returned.length, 'marksheet')} sent back to you`,
            text: (returned.length === 1 && returned[0].sub?.note) || 'The Headteacher asked for corrections before approving.',
            href: `/grades?class=${returned[0].a.classId}&subject=${returned[0].a.subjectId}`,
            action: 'Correct marks',
            icon: Undo2,
            tone: 'red',
          })
        }
        if (todo.length) {
          list.push({
            id: 'marks',
            title: `${plural(todo.length, 'marksheet')} still to submit`,
            text: `Enter class and exam scores, then submit for approval.`,
            href: `/grades?class=${todo[0].a.classId}&subject=${todo[0].a.subjectId}`,
            action: 'Enter scores',
            icon: ClipboardList,
            tone: 'amber',
          })
        }
      }
    }

    if (user.role === 'teacher') {
      const term = data.school.currentTerm
      const mine = new Set(data.students.filter((s) => s.status === 'active' && canViewReports(user, data, s.classId)).map((s) => s.id))
      const back = data.reportApprovals.filter((r) => r.term === term && r.status === 'returned' && mine.has(r.studentId))
      if (back.length) {
        const first = data.students.find((s) => s.id === back[0].studentId)
        list.push({
          id: 'reports-returned',
          title: `${plural(back.length, 'report card')} sent back to you`,
          text: 'Check the remark and correct it.',
          href: `/grades?tab=remarks&class=${first?.classId ?? ''}`,
          action: 'Open remarks',
          icon: Undo2,
          tone: 'amber',
        })
      }
    }

    // Headteacher approvals
    if (hasPermission(user, 'academic.approve.reports')) {
      const pending = data.submissions.filter((s) => s.status === 'submitted').length
      if (pending) {
        list.push({
          id: 'submissions',
          title: `${plural(pending, 'marksheet')} waiting for your approval`,
          text: 'Submitted by teachers. Approve them or send them back.',
          href: '/approvals',
          action: 'Review',
          icon: CheckCheck,
          tone: 'blue',
        })
      }
    }

    // Fees
    if (user.role === 'proprietor' || hasPermission(user, 'finance.view.detailed')) {
      const overdue = data.invoices.filter((i) => invoiceStatus(i, data.payments) === 'overdue').length
      if (overdue) {
        list.push({
          id: 'overdue',
          title: `${plural(overdue, 'invoice')} overdue`,
          text: 'Past the due date with nothing paid yet.',
          href: '/finance?status=overdue',
          action: 'See who',
          icon: AlertTriangle,
          tone: 'red',
        })
      }
      const unpaid = data.invoices.filter((i) => invoiceBalance(i, data.payments) > 0)
      const owing = new Set(unpaid.map((i) => i.studentId)).size
      const earlier = unpaid.some((i) => !isThisYear(i, data.school))
      if (owing) {
        list.push({
          id: 'owing',
          title: `${plural(owing, 'student')} still owing fees`,
          text: earlier ? 'This year and earlier years.' : `This academic year, ${data.school.academicYear}.`,
          href: '/finance?status=owing',
          action: hasPermission(user, 'finance.record.payment') ? 'Record payments' : 'View balances',
          icon: Wallet,
          tone: 'amber',
        })
      }
    }

    // Waivers
    if (hasPermission(user, 'finance.approve.waiver')) {
      const pending = data.waivers.filter((w) => w.status === 'pending').length
      if (pending) {
        list.push({
          id: 'waivers',
          title: `${plural(pending, 'fee waiver request')} to decide`,
          text: 'Requested by the Accountant. Approve or reject each one.',
          href: '/users',
          action: 'Decide',
          icon: ShieldCheck,
          tone: 'amber',
        })
      }
    }

    return list
  }, [user, data])
}

export const ALERT_TONE: Record<Alert['tone'], string> = {
  blue: 'bg-gold-50 text-gold-600',
  amber: 'bg-amber-50 text-amber-700',
  red: 'bg-red-50 text-red-700',
}
