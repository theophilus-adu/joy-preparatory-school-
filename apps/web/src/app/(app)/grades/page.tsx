'use client'

import { CheckCircle2, Download, FileText, Lock, Save, Send, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { Badge, Button, Card, EmptyState, PageHeader, Segmented, Toast } from '@/components/ui'
import { assignmentsFor, canEditScores } from '@/lib/rbac'
import { useStore } from '@/lib/store'
import type { Score, Term } from '@/lib/types'
import { TERMS } from '@/lib/types'
import {
  assessmentMax,
  beceGradeFor,
  cn,
  downloadCSV,
  isTermLocked,
  scoreTotal,
  subjectsForLevel,
  SUBMISSION_LABEL,
} from '@/lib/utils'

type Row = { classScore: string; examScore: string }

function ordinal(n: number) {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}

export default function GradesPage() {
  const { data, user, saveScores, submitMarksheet } = useStore()
  const [tab, setTab] = useState<'entry' | 'broadsheet'>('entry')
  const [classId, setClassId] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [term, setTerm] = useState<Term>(data.school.currentTerm)
  const [rows, setRows] = useState<Record<string, Row>>({})
  const [dirty, setDirty] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const assignments = useMemo(() => assignmentsFor(user, data), [user, data])
  const isTeacher = user?.role === 'teacher'

  // Teachers only see classes they are allocated to; the Headteacher sees all graded classes.
  const gradedClasses = useMemo(() => {
    const ids = new Set(assignments.map((a) => a.classId))
    return data.classes.filter((c) => (c.level === 'Primary' || c.level === 'JHS') && (!isTeacher || ids.has(c.id)))
  }, [data.classes, assignments, isTeacher])

  const selectedClass = data.classes.find((c) => c.id === classId)
  const availableSubjects = useMemo(() => {
    if (!selectedClass) return []
    const offered = subjectsForLevel(data.subjects, selectedClass.level)
    if (!isTeacher) return offered
    const ids = new Set(assignments.filter((a) => a.classId === classId).map((a) => a.subjectId))
    return offered.filter((s) => ids.has(s.id))
  }, [data.subjects, assignments, classId, isTeacher, selectedClass])

  useEffect(() => {
    if (!classId && gradedClasses[0]) setClassId(gradedClasses[0].id)
  }, [classId, gradedClasses])

  useEffect(() => {
    if (classId && !availableSubjects.some((s) => s.id === subjectId)) setSubjectId(availableSubjects[0]?.id ?? '')
  }, [classId, availableSubjects, subjectId])

  const students = useMemo(
    () =>
      data.students
        .filter((s) => s.classId === classId && s.status === 'active')
        .sort((a, b) => a.lastName.localeCompare(b.lastName)),
    [data.students, classId],
  )
  const studentKey = students.map((s) => s.id).join(',')

  useEffect(() => {
    const next: Record<string, Row> = {}
    for (const s of students) {
      const sc = data.scores.find((x) => x.studentId === s.id && x.subjectId === subjectId && x.term === term)
      next[s.id] = { classScore: sc ? String(sc.classScore) : '', examScore: sc ? String(sc.examScore) : '' }
    }
    setRows(next)
    setDirty(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentKey, subjectId, term, data.scores])

  const termState = data.terms.find((t) => t.term === term)
  const locked = isTermLocked(termState?.gradesLocked ?? false, termState?.override)
  const editable = !!user && !!classId && !!subjectId && canEditScores(user, data, classId, subjectId, term) && !locked
  const submission = data.submissions.find((s) => s.classId === classId && s.subjectId === subjectId && s.term === term)
  const { classMax, examMax } = assessmentMax(data.school.assessmentWeight)

  const complete = students.length > 0 && students.every((s) => {
    const r = rows[s.id]
    return r && r.classScore !== '' && r.examScore !== ''
  })

  const setCell = (id: string, key: keyof Row, value: string, max: number) => {
    if (value !== '' && !/^\d{0,3}(\.\d?)?$/.test(value)) return
    if (value !== '' && Number(value) > max) value = String(max)
    setRows((r) => ({ ...r, [id]: { ...r[id], [key]: value } }))
    setDirty(true)
  }

  const save = () => {
    const out: Score[] = []
    for (const s of students) {
      const r = rows[s.id]
      if (!r || r.classScore === '' || r.examScore === '') continue
      out.push({ studentId: s.id, subjectId, term, classScore: Number(r.classScore), examScore: Number(r.examScore) })
    }
    saveScores(out)
    setDirty(false)
    setToast(`Saved ${out.length} scores`)
  }

  const submit = () => {
    if (!classId || !subjectId) return
    submitMarksheet(classId, subjectId, term)
    setToast('Marksheet submitted for approval')
  }

  // Broadsheet covers only the subjects this user may view.
  const broadsheet = useMemo(() => {
    const lines = students.map((s) => {
      const perSubject = availableSubjects.map((sub) => {
        const sc = data.scores.find((x) => x.studentId === s.id && x.subjectId === sub.id && x.term === term)
        return sc ? scoreTotal(sc) : null
      })
      const got = perSubject.filter((x): x is number => x !== null)
      const total = got.reduce((a, b) => a + b, 0)
      return { student: s, perSubject, total, avg: got.length ? total / got.length : null }
    })
    const ranked = [...lines].filter((l) => l.avg !== null).sort((a, b) => b.total - a.total)
    const pos = new Map<string, number>()
    ranked.forEach((l, i) => pos.set(l.student.id, i > 0 && ranked[i - 1].total === l.total ? pos.get(ranked[i - 1].student.id)! : i + 1))
    return lines.map((l) => ({ ...l, position: pos.get(l.student.id) ?? null })).sort((a, b) => (a.position ?? 999) - (b.position ?? 999))
  }, [students, availableSubjects, data.scores, term])

  const className = data.classes.find((c) => c.id === classId)?.name ?? ''
  const exportBroadsheet = () =>
    downloadCSV(`broadsheet-${className}-${term}.csv`.replace(/\s/g, '-'), [
      ['Position', 'Student ID', 'Name', ...availableSubjects.map((s) => s.code), 'Total', 'Average', 'BECE grade'],
      ...broadsheet.map((l) => [
        l.position ?? '',
        l.student.studentId,
        `${l.student.lastName} ${l.student.firstName}`,
        ...l.perSubject.map((x) => x ?? ''),
        l.total,
        l.avg?.toFixed(1) ?? '',
        l.avg !== null ? beceGradeFor(l.avg).grade : '',
      ]),
    ])

  if (!user) return null

  return (
    <>
      <PageHeader
        title="Gradebook"
        description={`GES continuous assessment: ${classMax}% class score + ${examMax}% exam · BECE 9-point grading`}
        actions={
          <Badge tone={isTeacher ? 'blue' : 'dark'} dot>
            {isTeacher ? `${assignments.length} assigned class/subjects` : 'Headteacher view'}
          </Badge>
        }
      />

      {locked && (
        <div className="mb-5 flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <Lock className="h-4 w-4 shrink-0" />
          <strong>Term Locked.</strong> Grade entry is closed for {term}. Contact the Headteacher if a correction is needed.
        </div>
      )}

      <div className="mb-4">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            ['entry', 'Score entry'],
            ['broadsheet', 'Class broadsheet'],
          ]}
        />
      </div>

      <Card className="mb-6">
        <div className="flex flex-wrap items-end gap-4 p-4">
          <label className="block">
            <span className="label">Class</span>
            <select className="input w-44" value={classId} onChange={(e) => setClassId(e.target.value)}>
              {gradedClasses.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </label>
          {tab === 'entry' && (
            <label className="block">
              <span className="label">Subject</span>
              <select className="input w-56" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                {availableSubjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </label>
          )}
          <label className="block">
            <span className="label">Term</span>
            <select className="input w-32" value={term} onChange={(e) => setTerm(e.target.value as Term)}>
              {TERMS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          {tab === 'entry' && submission && (
            <div className="flex items-end pb-2">
              <Badge
                tone={submission.status === 'approved' ? 'green' : submission.status === 'submitted' ? 'blue' : submission.status === 'returned' ? 'amber' : 'gray'}
              >
                {SUBMISSION_LABEL[submission.status]}
              </Badge>
            </div>
          )}
          <div className="ml-auto flex flex-wrap gap-2">
            {tab === 'entry' ? (
              <>
                <Button variant="secondary" onClick={save} disabled={!editable || !dirty}>
                  <Save className="h-4 w-4" /> Save scores
                </Button>
                {isTeacher && (submission?.status === 'draft' || submission?.status === 'returned' || !submission) && (
                  <Button onClick={submit} disabled={!editable || !complete}>
                    <Send className="h-4 w-4" /> Submit marksheet
                  </Button>
                )}
              </>
            ) : (
              <Button variant="secondary" onClick={exportBroadsheet} disabled={!classId}>
                <Download className="h-4 w-4" /> Export CSV
              </Button>
            )}
          </div>
        </div>
        {tab === 'entry' && !editable && !locked && (
          <p className="flex items-center gap-2 border-t border-ink-200 px-4 py-2.5 text-sm text-ink-500">
            <ShieldCheck className="h-4 w-4" />
            {isTeacher
              ? 'This marksheet is locked while it is awaiting approval or has been approved.'
              : 'Marks are entered by assigned teachers. Your role has read-only access.'}
          </p>
        )}
      </Card>

      <Card>
        {!classId || students.length === 0 ? (
          <EmptyState title="No active students in this class" />
        ) : tab === 'entry' ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-ink-100">
              <thead className="bg-ink-50">
                <tr>
                  <th className="th">Student</th>
                  <th className="th w-28 text-center">Class ({classMax})</th>
                  <th className="th w-28 text-center">Exam ({examMax})</th>
                  <th className="th text-right">Total</th>
                  <th className="th">BECE grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {students.map((s) => {
                  const r = rows[s.id] ?? { classScore: '', examScore: '' }
                  const filled = r.classScore !== '' && r.examScore !== ''
                  const total = filled ? Number(r.classScore) + Number(r.examScore) : null
                  const g = total !== null ? beceGradeFor(total) : null
                  return (
                    <tr key={s.id}>
                      <td className="td">
                        <p className="font-medium text-ink-950">{s.lastName}, {s.firstName}</p>
                        <p className="text-xs text-ink-500">{s.studentId}</p>
                      </td>
                      <td className="px-4 py-2">
                        <input
                          className="input text-center tabular-nums"
                          inputMode="decimal"
                          value={r.classScore}
                          disabled={!editable}
                          onChange={(e) => setCell(s.id, 'classScore', e.target.value, classMax)}
                          aria-label={`Class score for ${s.firstName}`}
                        />
                      </td>
                      <td className="px-4 py-2">
                        <input
                          className="input text-center tabular-nums"
                          inputMode="decimal"
                          value={r.examScore}
                          disabled={!editable}
                          onChange={(e) => setCell(s.id, 'examScore', e.target.value, examMax)}
                          aria-label={`Exam score for ${s.firstName}`}
                        />
                      </td>
                      <td className="td text-right font-semibold tabular-nums text-ink-950">{total ?? '—'}</td>
                      <td className="td">
                        {g ? (
                          <Badge tone={g.grade >= 8 ? 'red' : g.grade <= 3 ? 'green' : 'gray'}>{g.grade} · {g.label}</Badge>
                        ) : (
                          <span className="text-ink-400">—</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-ink-100">
              <thead className="bg-ink-50">
                <tr>
                  <th className="th">Pos.</th>
                  <th className="th">Student</th>
                  {availableSubjects.map((s) => (
                    <th key={s.id} className="th text-right" title={s.name}>{s.code}</th>
                  ))}
                  <th className="th text-right">Total</th>
                  <th className="th text-right">Avg</th>
                  <th className="th">Grade</th>
                  <th className="th" />
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {broadsheet.map((l) => (
                  <tr key={l.student.id} className="hover:bg-ink-50">
                    <td className="td font-semibold text-ink-950">{l.position ? ordinal(l.position) : '—'}</td>
                    <td className="td">{l.student.lastName}, {l.student.firstName}</td>
                    {l.perSubject.map((x, i) => (
                      <td key={i} className={cn('td text-right tabular-nums', x !== null && x < 40 && 'font-semibold text-red-600')}>
                        {x ?? '—'}
                      </td>
                    ))}
                    <td className="td text-right font-semibold tabular-nums text-ink-950">{l.total || '—'}</td>
                    <td className="td text-right tabular-nums">{l.avg?.toFixed(1) ?? '—'}</td>
                    <td className="td">{l.avg !== null ? <Badge tone={beceGradeFor(l.avg).grade >= 8 ? 'red' : beceGradeFor(l.avg).grade <= 3 ? 'green' : 'gray'}>{beceGradeFor(l.avg).grade}</Badge> : '—'}</td>
                    <td className="td">
                      {l.avg !== null && (
                        <Link href={`/results/report/${l.student.id}?term=${encodeURIComponent(term)}`} className="link inline-flex items-center gap-1 text-sm">
                          <FileText className="h-4 w-4" /> Report
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {complete && dirty && editable && (
        <p className="mt-3 flex items-center gap-2 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4" /> All marks entered — remember to submit the marksheet for approval.
        </p>
      )}
      <Toast message={toast} onDone={() => setToast(null)} />
    </>
  )
}
