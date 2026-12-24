'use client'

import { ArrowLeft, Pencil, Printer } from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { HeadRemarkDialog } from '@/components/head-remark-dialog'
import { Logo } from '@/components/logo'
import { ClassRemarkDialog } from '@/components/remarks'
import { Button, Card, EmptyState, Toast } from '@/components/ui'
import { canViewReports, hasPermission } from '@/lib/rbac'
import { useStore } from '@/lib/store'
import type { Term } from '@/lib/types'
import { assessmentMax, automaticClassRemark, automaticHeadRemark, averageTotal, formatDate, gradeBands, gradeFor, isComplete, round1, scoreTotal } from '@/lib/utils'

export default function ReportCardPage() {
  const params = useParams<{ id: string }>()
  const { data, user } = useStore()
  const [term, setTerm] = useState<Term>(data.school.currentTerm)
  const [editing, setEditing] = useState<'class' | 'head' | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('term')
    if (t === 'Term 1' || t === 'Term 2' || t === 'Term 3') setTerm(t)
  }, [])

  const student = data.students.find((s) => s.id === params.id)

  const report = useMemo(() => {
    if (!student) return null
    const cls = data.classes.find((c) => c.id === student.classId)
    const teacher = data.staff.find((s) => s.id === cls?.teacherId)
    const classmates = data.students.filter((s) => s.classId === student.classId && s.status === 'active')

    // Rank by total across subjects, and per subject
    const termScores = data.scores.filter((s) => s.term === term && isComplete(s))
    const marked = new Set(termScores.map((s) => s.studentId))
    const totalFor = (id: string) => round1(termScores.filter((s) => s.studentId === id).reduce((a, s) => a + scoreTotal(s), 0))
    const totals = classmates.filter((s) => marked.has(s.id)).map((s) => totalFor(s.id)).sort((a, b) => b - a)
    const position = marked.has(student.id) ? totals.indexOf(totalFor(student.id)) + 1 : 0

    const rows = data.subjects
      .map((sub) => {
        const sc = termScores.find((s) => s.studentId === student.id && s.subjectId === sub.id)
        if (!sc) return null
        const subjectTotals = classmates
          .map((c) => termScores.find((s) => s.studentId === c.id && s.subjectId === sub.id))
          .filter(Boolean)
          .map((s) => scoreTotal(s!))
          .sort((a, b) => b - a)
        const total = scoreTotal(sc)
        return { sub, sc, total, grade: gradeFor(total, cls?.level, data.gradeScales), position: subjectTotals.indexOf(total) + 1 }
      })
      .filter((r): r is NonNullable<typeof r> => r !== null)

    const avg = averageTotal(rows.map((r) => r.sc)) ?? 0
    const dates = data.school.termDates[term]
    const marks = Object.entries(data.attendance)
      .filter(([day]) => (!dates.start || day >= dates.start) && (!dates.end || day <= dates.end))
      .map(([, day]) => day[student.id])
      .filter(Boolean)
    const attended = marks.filter((m) => m !== 'absent').length
    const remark = data.remarks.find((r) => r.studentId === student.id && r.term === term)
    const approval = data.reportApprovals.find((r) => r.studentId === student.id && r.term === term)
    const published = data.terms.find((t) => t.term === term)?.reportsApproved ?? false

    return { cls, teacher, rows, avg, position, classSize: totals.length, attended, totalDays: marks.length, remark, approval, published }
  }, [data, student, term])

  if (!student || !report || !canViewReports(user, data, student.classId)) {
    return (
      <Card>
        <EmptyState
          title={student ? 'Report card not open to you' : 'Student not found'}
          description={student ? 'Only the form teacher of this class, the Headteacher and the Proprietor can see it.' : 'This record may have been removed.'}
        />
      </Card>
    )
  }

  const average = report.rows.length ? report.avg : null
  const reviewer = hasPermission(user, 'academic.approve.reports')
  const canEditClassRemark = reviewer || (user?.role === 'teacher' && report.approval?.status !== 'approved')
  const { classMax, examMax } = assessmentMax(data.school.assessmentWeight)
  const bands = gradeBands(report.cls?.level, data.gradeScales)
  const approved = report.published && report.approval?.status === 'approved'

  return (
    <>
      {!approved && (
        <div className="no-print mb-4 flex flex-wrap items-center gap-x-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <span className="font-semibold">Draft report.</span>
          {!report.approval || report.approval.status !== 'approved'
            ? 'The Headteacher has not approved this report card yet.'
            : 'The term has not been published for printing.'}
        </div>
      )}
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link href={`/students/${student.id}`} className="inline-flex items-center gap-1 text-sm text-ink-500 hover:text-ink-950">
          <ArrowLeft className="h-4 w-4" /> {student.firstName} {student.lastName}
        </Link>
        <div className="flex gap-2">
          <select className="input w-32" aria-label="Term" value={term} onChange={(e) => setTerm(e.target.value as Term)}>
            {(['Term 1', 'Term 2', 'Term 3'] as Term[]).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <Button onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print
          </Button>
        </div>
      </div>

      <div className="mx-auto max-w-3xl rounded-xl border border-ink-200 bg-surface p-5 sm:p-8 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-wrap items-center gap-4 border-b-2 border-ink-950 pb-5">
          <Logo className="h-14 w-14 shrink-0" />
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-bold uppercase tracking-wide text-ink-950 sm:text-xl">{data.school.name}</h1>
            <p className="text-sm italic text-ink-700">{data.school.motto}</p>
            <p className="text-xs text-ink-500">
              {data.school.address} · {data.school.phone}
            </p>
          </div>
          <div className="w-full sm:w-auto sm:text-right">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Terminal report</p>
            <p className="text-sm font-semibold text-ink-950">{term}</p>
            <p className="text-xs text-ink-500">{data.school.academicYear}</p>
          </div>
        </header>

        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 py-5 text-sm sm:grid-cols-3">
          {[
            ['Name', `${student.firstName} ${student.lastName}`],
            ['Student ID', student.studentId],
            ['Class', report.cls?.name ?? ''],
            ['Position', report.position ? `${report.position} of ${report.classSize}` : '—'],
            ['Attendance', `${report.attended} of ${report.totalDays} days`],
            ['House', student.house],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs uppercase tracking-wide text-ink-500">{k}</dt>
              <dd className="font-semibold text-ink-950">{v}</dd>
            </div>
          ))}
        </dl>

        {report.rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-ink-500">No scores recorded for {term}.</p>
        ) : (
          <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] border-collapse text-sm">
            <thead>
              <tr className="border-y-2 border-ink-950 text-xs uppercase tracking-wide text-ink-700">
                <th className="px-3 py-2 text-left font-semibold">Subject</th>
                <th className="px-3 py-2 text-right font-semibold">Class ({classMax})</th>
                <th className="px-3 py-2 text-right font-semibold">Exam ({examMax})</th>
                <th className="px-3 py-2 text-right font-semibold">Total</th>
                <th className="px-3 py-2 text-center font-semibold">Grade</th>
                <th className="px-3 py-2 text-center font-semibold">Pos.</th>
                <th className="px-3 py-2 text-left font-semibold">Remark</th>
              </tr>
            </thead>
            <tbody>
              {report.rows.map((r) => (
                <tr key={r.sub.id}>
                  <td className="border-b border-ink-200 px-3 py-2 font-medium">{r.sub.name}</td>
                  <td className="border-b border-ink-200 px-3 py-2 text-right tabular-nums">{r.sc.classScore}</td>
                  <td className="border-b border-ink-200 px-3 py-2 text-right tabular-nums">{r.sc.examScore}</td>
                  <td className="border-b border-ink-200 px-3 py-2 text-right font-semibold tabular-nums">{r.total}</td>
                  <td className="border-b border-ink-200 px-3 py-2 text-center font-semibold">{r.grade.grade}</td>
                  <td className="border-b border-ink-200 px-3 py-2 text-center tabular-nums">{r.position}</td>
                  <td className="border-b border-ink-200 px-3 py-2">{r.grade.remark}</td>
                </tr>
              ))}
              <tr className="border-t-2 border-ink-950 font-semibold">
                <td className="px-3 py-2" colSpan={3}>
                  Average
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{report.avg.toFixed(1)}</td>
                <td className="px-3 py-2 text-center">{gradeFor(report.avg, report.cls?.level, data.gradeScales).grade}</td>
                <td colSpan={2} />
              </tr>
            </tbody>
          </table>
          </div>
        )}

        <div className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
          <div className="rounded-lg border border-ink-200 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Class teacher’s remark</p>
              {canEditClassRemark && (
                <button type="button" className="link no-print inline-flex items-center gap-1 text-xs" aria-label="Edit class teacher’s remark" onClick={() => setEditing('class')}>
                  <Pencil className="h-3 w-3" /> Edit
                </button>
              )}
            </div>
            <p className="mt-2 whitespace-pre-line break-words text-ink-900">{report.remark?.comment || automaticClassRemark(average) || '—'}</p>
            <p className="mt-6 border-t border-dashed border-ink-300 pt-1 text-xs text-ink-500">
              {report.teacher ? `${report.teacher.firstName} ${report.teacher.lastName}` : (report.remark?.comment && report.remark.updatedBy) || 'Class teacher'}
            </p>
          </div>
          <div className="rounded-lg border border-ink-200 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Headteacher’s remark</p>
              {reviewer && (
                <button type="button" className="link no-print inline-flex items-center gap-1 text-xs" onClick={() => setEditing('head')}>
                  <Pencil className="h-3 w-3" /> Edit
                </button>
              )}
            </div>
            <p className="mt-2 whitespace-pre-line break-words text-ink-900">{report.remark?.headComment || automaticHeadRemark(average) || '—'}</p>
            <p className="mt-6 border-t border-dashed border-ink-300 pt-1 text-xs text-ink-500">
              {data.school.headteacher || 'Headteacher'}
            </p>
          </div>
        </div>

        <footer className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-ink-200 pt-3 text-xs text-ink-500">
          <span>Grading: {bands.map((g) => `${g.grade} ${g.min}+`).join(' · ')}</span>
          <span>Printed {formatDate(new Date().toISOString().slice(0, 10))}</span>
        </footer>
      </div>
      {editing === 'class' && (
        <ClassRemarkDialog student={student} term={term} average={average} onClose={() => setEditing(null)} onSaved={setToast} />
      )}
      {editing === 'head' && (
        <HeadRemarkDialog
          studentId={student.id}
          name={`${student.firstName} ${student.lastName}`}
          term={term}
          average={average}
          onClose={() => setEditing(null)}
          onSaved={setToast}
        />
      )}
      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
    </>
  )
}
