'use client'

import { ArrowLeft, FileText, KeyRound, Lock, Pencil, Phone, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useMemo, useState } from 'react'
import { StudentExtras } from '@/components/student-extras'
import { StudentFormModal } from '@/components/student-form'
import { StudentHealth } from '@/components/student-health'
import { Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState, Toast } from '@/components/ui'
import { canViewReports, canViewStudent, hasPermission } from '@/lib/rbac'
import { useStore } from '@/lib/store'
import {
  ageFrom,
  assessmentMax,
  averageTotal,
  cn,
  formatDate,
  formatGHS,
  gradeFor,
  gradeTone,
  invoiceBalance,
  invoicePeriod,
  invoiceStatus,
  isComplete,
  round2,
  scoreTotal,
} from '@/lib/utils'

const STATUS_TONE = { paid: 'green', partial: 'amber', unpaid: 'gray', overdue: 'red' } as const

export default function StudentDetailPage() {
  const params = useParams<{ id: string }>()
  const { data, user, updateStudent, resetGuardianLogin } = useStore()
  const [editing, setEditing] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const student = data.students.find((s) => s.id === params.id)
  const allowed = canViewStudent(user, data, params.id)
  const canEdit = hasPermission(user, 'student.manage')
  const isTeacher = user?.role === 'teacher'
  const isHeadteacher = user?.role === 'headteacher'
  const detailedFinance = hasPermission(user, 'finance.view.detailed') || user?.role === 'proprietor'
  const canRecordPayment = hasPermission(user, 'finance.record.payment')
  const showFees = !!user && user.role !== 'teacher'

  const info = useMemo(() => {
    if (!student) return null
    const cls = data.classes.find((c) => c.id === student.classId)
    const teacher = data.staff.find((s) => s.id === cls?.teacherId)
    const days = Object.keys(data.attendance).sort().reverse()
    const marks = days.map((d) => ({ date: d, status: data.attendance[d][student.id] })).filter((m) => m.status)
    const present = marks.filter((m) => m.status === 'present').length
    const late = marks.filter((m) => m.status === 'late').length
    const absent = marks.filter((m) => m.status === 'absent').length
    const scores = data.subjects
      .map((sub) => ({ sub, score: data.scores.find((s) => s.studentId === student.id && s.subjectId === sub.id && s.term === data.school.currentTerm) }))
      .filter((x) => x.score)
    const avg = averageTotal(scores.map((x) => x.score!))
    const remark = data.remarks.find((r) => r.studentId === student.id && r.term === data.school.currentTerm)
    const reportApproval = data.reportApprovals.find((r) => r.studentId === student.id && r.term === data.school.currentTerm)
    const invoices = data.invoices.filter((i) => i.studentId === student.id)
    const payments = data.payments.filter((p) => invoices.some((i) => i.id === p.invoiceId)).sort((a, b) => b.date.localeCompare(a.date))
    const balance = round2(invoices.reduce((s, i) => s + invoiceBalance(i, data.payments), 0))
    return { cls, teacher, marks, present, late, absent, scores, avg, remark, reportApproval, invoices, payments, balance }
  }, [data, student])

  if (!student || !info || !allowed) {
    return (
      <Card>
        <EmptyState
          icon={<ShieldCheck className="h-6 w-6" />}
          title={student ? 'Not in your assigned classes' : 'Student not found'}
          description={student ? 'Your role only allows access to students allocated to you.' : 'This record may have been removed.'}
        />
        <div className="pb-8 text-center">
          <Link href="/students" className="link text-sm">Back to students</Link>
        </div>
      </Card>
    )
  }

  const rate = info.marks.length ? Math.round(((info.present + info.late) / info.marks.length) * 100) : null
  const { id: _id, studentId: _sid, ...draft } = student
  const gradeOf = (total: number) => gradeFor(total, info.cls?.level, data.gradeScales)
  const reportAllowed = canViewReports(user, data, student.classId)
  const { classMax, examMax } = assessmentMax(data.school.assessmentWeight)

  return (
    <>
      <Link href="/students" className="mb-4 inline-flex items-center gap-1 text-sm text-ink-500 hover:text-ink-950">
        <ArrowLeft className="h-4 w-4" /> Students
      </Link>

      <StudentExtras
        studentId={student.id}
        first={student.firstName}
        last={student.lastName}
        canUpload={user?.role === 'proprietor' || user?.role === 'headteacher'}
        canPrintId={user?.role !== 'accountant'}
        actions={
          <>
            {info.scores.length > 0 && reportAllowed && (
              <Link href={`/results/report/${student.id}`}>
                <Button variant="secondary"><FileText className="h-4 w-4" /> Report card</Button>
              </Link>
            )}
            {canEdit && (
              <Button variant="secondary" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" /> Edit</Button>
            )}
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink-950">
            {student.firstName} {student.lastName}
          </h1>
          <Badge tone={student.status === 'active' ? 'green' : 'gray'}>{student.status === 'active' ? 'Active' : 'Inactive'}</Badge>
        </div>
        <p className="mt-1 text-sm text-ink-500">
          {student.studentId} · {info.cls?.name}{student.house ? ` · ${student.house} House` : ''}
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm lg:grid-cols-4">
          <div>
            <dt className="text-ink-500">Gender</dt>
            <dd className="font-medium text-ink-950">{student.gender}</dd>
          </div>
          <div>
            <dt className="text-ink-500">Date of birth</dt>
            <dd className="font-medium text-ink-950">{formatDate(student.dob)} ({ageFrom(student.dob)} yrs)</dd>
          </div>
          <div>
            <dt className="text-ink-500">Admitted</dt>
            <dd className="font-medium text-ink-950">{formatDate(student.admissionDate)}</dd>
          </div>
          <div>
            <dt className="text-ink-500">Class teacher</dt>
            <dd className="font-medium text-ink-950">{info.teacher ? `${info.teacher.firstName} ${info.teacher.lastName}` : '—'}</dd>
          </div>
        </dl>
      </StudentExtras>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {user?.role !== 'accountant' && <Card>
            <CardHeader
              title={`Results · ${data.school.currentTerm}`}
              description={info.avg !== null ? `${reportAllowed ? 'Average' : 'Your subjects'} ${info.avg.toFixed(1)}% · Grade ${gradeOf(info.avg).grade}` : undefined}
            />
            {info.scores.length === 0 ? (
              <p className="px-5 pb-6 text-sm text-ink-500">No scores recorded yet. They appear here once entered in the gradebook.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-ink-100">
                  <thead className="bg-ink-50">
                    <tr>
                      <th className="th">Subject</th>
                      <th className="th text-right">Class ({classMax})</th>
                      <th className="th text-right">Exam ({examMax})</th>
                      <th className="th text-right">Total</th>
                      <th className="th">Grade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {info.scores.map(({ sub, score }) => {
                      const total = isComplete(score!) ? scoreTotal(score!) : null
                      const g = total === null ? null : gradeOf(total)
                      return (
                        <tr key={sub.id}>
                          <td className="td font-medium text-ink-950">{sub.name}</td>
                          <td className="td text-right tabular-nums">{score!.classScore ?? '—'}</td>
                          <td className="td text-right tabular-nums">{score!.examScore ?? '—'}</td>
                          <td className="td text-right font-semibold tabular-nums text-ink-950">{total ?? '—'}</td>
                          <td className="td">
                            {g ? <Badge tone={gradeTone(g)}>{g.grade} · {g.remark}</Badge> : <span className="text-ink-500">Not complete</span>}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>}

          {user?.role !== 'accountant' && info.remark?.comment && (
            <Card>
              <CardHeader title="Class teacher’s remark" description={`${data.school.currentTerm} · ${info.remark.updatedBy}`} />
              <div className="grid gap-3 px-5 pb-5 text-sm sm:grid-cols-3">
                <p><span className="text-ink-500">Conduct</span><br /><span className="font-medium text-ink-950">{info.remark.conduct}</span></p>
                <p><span className="text-ink-500">Attitude</span><br /><span className="font-medium text-ink-950">{info.remark.attitude}</span></p>
                <p><span className="text-ink-500">Interest</span><br /><span className="font-medium text-ink-950">{info.remark.interest}</span></p>
                <p className="sm:col-span-3 rounded-lg bg-ink-50 p-3 text-ink-800">{info.remark.comment}</p>
              </div>
            </Card>
          )}

          {showFees && (
            <Card>
              <CardHeader
                title="Fees"
                description={detailedFinance
                  ? (info.balance > 0 ? `Outstanding balance ${formatGHS(info.balance)}` : 'All fees paid')
                  : (info.balance > 0 ? 'Fees outstanding' : 'Fees settled')}
                action={
                  info.balance > 0 && canRecordPayment ? (
                    <Link href={`/finance?student=${student.id}`}><Button size="sm">Record payment</Button></Link>
                  ) : undefined
                }
              />
              {!detailedFinance && (
                <p className="flex items-center gap-2 border-b border-ink-200 bg-ink-50 px-5 py-2.5 text-xs text-ink-600">
                  <Lock className="h-3.5 w-3.5" /> Fee status only. Amounts and receipts are restricted to Finance and the Proprietor.
                </p>
              )}
              <ul className="divide-y divide-ink-100">
                {info.invoices.map((inv) => {
                  const st = invoiceStatus(inv, data.payments)
                  return (
                    <li key={inv.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                      <div>
                        <p className="font-medium text-ink-950">{inv.description}</p>
                        <p className="text-xs text-ink-500">{invoicePeriod(inv, data.school)} · {detailedFinance ? inv.invoiceNo : 'Invoice'} · Due {formatDate(inv.dueDate)}</p>
                      </div>
                      <div className="text-right">
                        {detailedFinance && <p className="font-medium tabular-nums text-ink-950">{formatGHS(inv.amount)}</p>}
                        <Badge tone={STATUS_TONE[st]} className="capitalize">{st}</Badge>
                      </div>
                    </li>
                  )
                })}
                {detailedFinance && info.payments.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 bg-ink-50 px-5 py-2.5 text-sm">
                    <span className="text-ink-700">
                      Payment · {formatDate(p.date)} · {p.method}{p.reference ? ` · ${p.reference}` : ''}{p.voided ? ' · VOID' : ''}
                    </span>
                    <span className={cn('font-medium tabular-nums', p.voided ? 'text-red-600 line-through' : 'text-emerald-700')}>−{formatGHS(p.amount)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          {!isTeacher && (
            <Card>
              <CardHeader title="Guardian" />
              <div className="space-y-2 px-5 py-4 text-sm">
                <p className="font-medium text-ink-950">{student.guardianName}</p>
                <a href={`tel:${student.guardianPhone}`} className="link flex items-center gap-2">
                  <Phone className="h-4 w-4" /> {student.guardianPhone}
                </a>
                {student.address && <p className="text-ink-500">{student.address}</p>}
                {canEdit && (
                  <Button variant="secondary" size="sm" onClick={() => setResetting(true)}>
                    <KeyRound className="h-3.5 w-3.5" /> Reset parent password
                  </Button>
                )}
              </div>
            </Card>
          )}

          {user?.role !== 'accountant' && <StudentHealth studentId={student.id} />}

          {user?.role !== 'accountant' && <Card>
            <CardHeader title="Attendance" description={rate !== null ? `${rate}% over ${info.marks.length} days` : 'No records yet'} />
            <div className="grid grid-cols-3 divide-x divide-ink-100 border-b border-ink-100 text-center">
              {[
                ['Present', info.present, 'text-emerald-700'],
                ['Late', info.late, 'text-amber-700'],
                ['Absent', info.absent, 'text-red-700'],
              ].map(([label, n, color]) => (
                <div key={label as string} className="py-3">
                  <p className={cn('text-xl font-bold', color as string)}>{n}</p>
                  <p className="text-xs text-ink-500">{label}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5 px-5 py-4">
              {info.marks.slice(0, 20).reverse().map((m) => (
                <span
                  key={m.date}
                  title={`${formatDate(m.date)}: ${m.status}`}
                  className={cn('h-5 w-5 rounded', m.status === 'present' ? 'bg-emerald-400' : m.status === 'late' ? 'bg-amber-400' : 'bg-red-400')}
                />
              ))}
            </div>
          </Card>}

          {isHeadteacher && info.reportApproval && (
            <Card>
              <CardHeader title="Report approval" description={data.school.currentTerm} />
              <div className="px-5 pb-5">
                <Badge tone={info.reportApproval.status === 'approved' ? 'green' : 'amber'} className="capitalize">
                  {info.reportApproval.status}
                </Badge>
                <p className="mt-2 text-xs text-ink-500">{info.reportApproval.by} · {formatDate(info.reportApproval.at)}</p>
              </div>
            </Card>
          )}
        </div>
      </div>

      {editing && (
        <StudentFormModal
          open
          title="Edit student"
          initial={draft}
          onClose={() => setEditing(false)}
          onSubmit={async (d) => {
            if (!(await updateStudent(student.id, d))) return
            setEditing(false)
            setToast('Student record updated')
          }}
        />
      )}
      <ConfirmDialog
        open={resetting}
        title="Reset the parent's password?"
        confirmLabel="Reset password"
        danger
        onCancel={() => setResetting(false)}
        onConfirm={async () => {
          await resetGuardianLogin(student.id, `${student.firstName} ${student.lastName}`)
          setResetting(false)
        }}
      >
        <p className="text-sm text-ink-700">
          This parent is signed out everywhere and gets a new temporary password. It covers all their children, because they share one login.
        </p>
      </ConfirmDialog>
      <Toast message={toast} onDone={() => setToast(null)} />
    </>
  )
}
