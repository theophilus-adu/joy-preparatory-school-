'use client'

import { CheckCircle2, Download, FileText, Lock, Save, Send, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ClassInsights } from '@/components/insights/types'
import { ClassRemarks } from '@/components/remarks'
import { Badge, Button, Card, ConfirmDialog, EmptyState, PageHeader, SaveBar, Segmented, Toast, UnsavedChangesDialog } from '@/components/ui'
import { assignmentsFor, canEditScores, canViewReports } from '@/lib/rbac'
import { useStore } from '@/lib/store'
import type { Score, Term } from '@/lib/types'
import { TERMS } from '@/lib/types'
import { useApi } from '@/lib/use-api'
import { useUnsavedChanges } from '@/lib/use-unsaved-changes'
import {
  assessmentMax,
  cn,
  downloadCSV,
  gradeFor,
  gradeTone,
  isComplete,
  isTermLocked,
  round1,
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
  const params = useSearchParams()
  const [tab, setTab] = useState<'entry' | 'broadsheet' | 'remarks'>('entry')
  const [classId, setClassId] = useState(params.get('class') ?? '')
  const [subjectId, setSubjectId] = useState(params.get('subject') ?? '')
  const [term, setTerm] = useState<Term>(data.school.currentTerm)
  const [rows, setRows] = useState<Record<string, Row>>({})
  const [dirty, setDirty] = useState(false)
  const baseline = useRef<Record<string, Row>>({})
  const loadedFor = useRef('')
  const typed = useRef(rows)
  typed.current = rows
  const [toast, setToast] = useState<string | null>(null)
  const [confirmSubmit, setConfirmSubmit] = useState(false)
  const unsaved = useUnsavedChanges(dirty)
  const inputs = useRef<Map<string, HTMLInputElement>>(new Map())

  const assignments = useMemo(() => assignmentsFor(user, data), [user, data])
  const isTeacher = user?.role === 'teacher'

  // Teachers only see classes they are allocated to; the Headteacher sees all graded classes.
  const entryClasses = useMemo(() => {
    const ids = new Set(assignments.map((a) => a.classId))
    return data.classes.filter((c) => (c.level === 'Primary' || c.level === 'JHS') && (!isTeacher || ids.has(c.id)))
  }, [data.classes, assignments, isTeacher])
  const sheetClasses = useMemo(
    () => data.classes.filter((c) => (c.level === 'Primary' || c.level === 'JHS') && canViewReports(user, data, c.id)),
    [data, user],
  )
  const gradedClasses = tab === 'entry' ? entryClasses : sheetClasses

  const selectedClass = data.classes.find((c) => c.id === classId)
  const availableSubjects = useMemo(() => {
    if (!selectedClass) return []
    const offered = subjectsForLevel(data.subjects, selectedClass.level)
    if (!isTeacher) return offered
    const ids = new Set(assignments.filter((a) => a.classId === classId).map((a) => a.subjectId))
    return offered.filter((s) => ids.has(s.id))
  }, [data.subjects, assignments, classId, isTeacher, selectedClass])

  const sheetSubjects = useMemo(
    () => (selectedClass ? subjectsForLevel(data.subjects, selectedClass.level) : []),
    [data.subjects, selectedClass],
  )
  const gradeOf = (total: number) => gradeFor(total, selectedClass?.level, data.gradeScales)

  useEffect(() => {
    if ((!classId || !gradedClasses.some((c) => c.id === classId)) && gradedClasses[0]) setClassId(gradedClasses[0].id)
  }, [classId, gradedClasses])

  // Follow ?class=&subject= links (dashboard, to-do list) while already on this page.
  const requestedClass = params.get('class')
  const requestedSubject = params.get('subject')
  const requestedTab = params.get('tab')
  useEffect(() => {
    if (!requestedClass && requestedTab !== 'remarks') return
    unsaved.guard(() => {
      if (requestedClass) setClassId(requestedClass)
      if (requestedSubject) setSubjectId(requestedSubject)
      setTab(requestedTab === 'remarks' && isTeacher ? 'remarks' : 'entry')
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedClass, requestedSubject, requestedTab])

  useEffect(() => {
    if (classId && !availableSubjects.some((s) => s.id === subjectId)) setSubjectId(availableSubjects[0]?.id ?? '')
  }, [classId, availableSubjects, subjectId])

  const insights = useApi<ClassInsights>(classId && subjectId ? '/api/insights/class' : null, { classId, term })
  const reloadInsights = insights.reload
  const firstScores = useRef(true)
  useEffect(() => {
    if (firstScores.current) {
      firstScores.current = false
      return
    }
    void reloadInsights()
  }, [data.scores, reloadInsights])
  const subjectPositions = useMemo(() => {
    const map = new Map<string, number>()
    for (const p of insights.data?.pupils ?? []) {
      const hit = p.subjects.find((x) => x.subjectId === subjectId)
      if (hit) map.set(p.studentId, hit.position)
    }
    return map
  }, [insights.data, subjectId])

  const students = useMemo(
    () =>
      data.students
        .filter((s) => s.classId === classId && s.status === 'active')
        .sort((a, b) => a.lastName.localeCompare(b.lastName)),
    [data.students, classId],
  )
  const studentKey = students.map((s) => s.id).join(',')

  const loadSaved = () => {
    const next: Record<string, Row> = {}
    for (const s of students) {
      const sc = data.scores.find((x) => x.studentId === s.id && x.subjectId === subjectId && x.term === term)
      next[s.id] = { classScore: String(sc?.classScore ?? ''), examScore: String(sc?.examScore ?? '') }
    }
    baseline.current = next
    setRows(next)
    setDirty(false)
  }

  useEffect(() => {
    const sheet = `${classId}|${subjectId}|${term}`
    if (dirty && loadedFor.current === sheet) return
    loadedFor.current = sheet
    loadSaved()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentKey, classId, subjectId, term, data.scores])

  const termState = data.terms.find((t) => t.term === term)
  const locked = isTermLocked(termState?.gradesLocked ?? false, termState?.override)
  const editable = !!user && !!classId && !!subjectId && canEditScores(user, data, classId, subjectId, term) && !locked
  const submission = data.submissions.find((s) => s.classId === classId && s.subjectId === subjectId && s.term === term)
  const { classMax, examMax } = assessmentMax(data.school.assessmentWeight)

  const filledCount = students.filter((s) => {
    const r = rows[s.id]
    return r && r.classScore !== '' && r.examScore !== ''
  }).length
  const complete = students.length > 0 && filledCount === students.length

  const setCell = (id: string, key: keyof Row, value: string, max: number) => {
    if (value !== '' && !/^\d{0,3}(\.\d?)?$/.test(value)) return
    if (value !== '' && Number(value) > max) value = String(max)
    setRows((r) => ({ ...r, [id]: { ...r[id], [key]: value } }))
    setDirty(true)
  }

  const save = async (quiet = false) => {
    const out: Score[] = []
    const written = rows
    let filled = 0
    let partial = 0
    for (const s of students) {
      const r = rows[s.id]
      if (!r) continue
      const before = baseline.current[s.id]
      const blanks = Number(r.classScore === '') + Number(r.examScore === '')
      if (blanks < 2) filled += 1
      if (blanks === 1) partial += 1
      if (r.classScore === (before?.classScore ?? '') && r.examScore === (before?.examScore ?? '')) continue
      out.push({
        studentId: s.id,
        subjectId,
        term,
        classScore: r.classScore === '' ? null : Number(r.classScore),
        examScore: r.examScore === '' ? null : Number(r.examScore),
      })
    }
    const result = out.length ? await saveScores(out) : { skipped: [] }
    if (!result) return false
    baseline.current = written
    setDirty(typed.current !== written)
    if (result.skipped.length) {
      setToast(`Not saved for ${result.skipped.join(', ')}: no longer in this class`)
      return !quiet
    }
    if (!quiet) {
      setToast(`Saved scores for ${filled} student${filled === 1 ? '' : 's'}${partial ? `. ${partial} still need${partial === 1 ? 's' : ''} the other score` : ''}`)
    }
    return true
  }

  // Saves any unsaved marks first, so nothing typed is lost when the sheet locks.
  const submit = async () => {
    if (!classId || !subjectId) return
    if (dirty && !(await save(true))) return
    if (!(await submitMarksheet(classId, subjectId, term))) return
    setConfirmSubmit(false)
    setToast('Marksheet saved and sent to the Headteacher')
  }

  // Enter / arrow keys move down and up the column, like a spreadsheet.
  const moveFocus = (e: React.KeyboardEvent<HTMLInputElement>, index: number, key: keyof Row) => {
    const step = e.key === 'Enter' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    let next = index + step
    let col = key
    // From the last row, Enter jumps to the top of the exam column.
    if (next >= students.length && e.key === 'Enter' && key === 'classScore') {
      next = 0
      col = 'examScore'
    }
    const target = students[next] && inputs.current.get(`${students[next].id}:${col}`)
    target?.focus()
    target?.select()
  }

  // Broadsheet covers only the subjects this user may view.
  const broadsheet = useMemo(() => {
    const lines = students.map((s) => {
      const perSubject = sheetSubjects.map((sub) => {
        const sc = data.scores.find((x) => x.studentId === s.id && x.subjectId === sub.id && x.term === term)
        return sc && isComplete(sc) ? scoreTotal(sc) : null
      })
      const got = perSubject.filter((x): x is number => x !== null)
      const total = round1(got.reduce((a, b) => a + b, 0))
      return { student: s, perSubject, total, avg: got.length ? total / got.length : null }
    })
    const ranked = [...lines].filter((l) => l.avg !== null).sort((a, b) => b.total - a.total)
    const pos = new Map<string, number>()
    ranked.forEach((l, i) => pos.set(l.student.id, i > 0 && ranked[i - 1].total === l.total ? pos.get(ranked[i - 1].student.id)! : i + 1))
    return lines.map((l) => ({ ...l, position: pos.get(l.student.id) ?? null })).sort((a, b) => (a.position ?? 999) - (b.position ?? 999))
  }, [students, sheetSubjects, data.scores, term])

  const className = data.classes.find((c) => c.id === classId)?.name ?? ''
  const exportBroadsheet = () =>
    downloadCSV(`broadsheet-${className}-${term}.csv`.replace(/\s/g, '-'), [
      ['Position', 'Student ID', 'Name', ...sheetSubjects.map((s) => s.code), 'Total', 'Average', 'Grade'],
      ...broadsheet.map((l) => [
        l.position ?? '',
        l.student.studentId,
        `${l.student.lastName} ${l.student.firstName}`,
        ...l.perSubject.map((x) => x ?? ''),
        l.total,
        l.avg?.toFixed(1) ?? '',
        l.avg !== null ? gradeOf(l.avg).grade : '',
      ]),
    ])

  if (!user) return null

  return (
    <>
      <PageHeader
        title="Gradebook"
        description={
          isTeacher
            ? `Pick a class and subject, type each student’s class score (out of ${classMax}) and exam score (out of ${examMax}), save, then submit the marksheet to the Headteacher.`
            : `Marks entered by teachers: ${classMax}% class score + ${examMax}% exam.`
        }
      />

      {locked && (
        <div className="mb-5 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <Lock className="h-4 w-4 shrink-0" />
          <strong>Term Locked.</strong> Grade entry is closed for {term}. Contact the Headteacher if a correction is needed.
        </div>
      )}

      {isTeacher && tab === 'entry' && submission?.status === 'returned' && (
        <p className="mb-5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <strong>Sent back by the Headteacher.</strong> {submission.note ?? 'Please review and resubmit.'}
        </p>
      )}

      {sheetClasses.length > 0 && (
        <div className="mb-4">
          <Segmented
            value={tab}
            onChange={(next) => unsaved.guard(() => setTab(next))}
            options={[
              ['entry', 'Score entry'],
              ['broadsheet', 'Class broadsheet'],
              ...(isTeacher ? [['remarks', 'Remarks'] as ['remarks', string]] : []),
            ]}
          />
        </div>
      )}

      <Card className="mb-6">
        <div className="grid grid-cols-2 items-end gap-3 p-4 sm:flex sm:flex-wrap sm:gap-4">
          <label className="block sm:w-auto">
            <span className="label">Class</span>
            <select className="input sm:w-44" value={classId} onChange={(e) => { const v = e.target.value; unsaved.guard(() => setClassId(v)) }}>
              {gradedClasses.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </label>
          {tab === 'entry' && (
            <label className="order-3 col-span-2 block sm:order-none sm:w-auto">
              <span className="label">Subject</span>
              <select className="input sm:w-56" value={subjectId} onChange={(e) => { const v = e.target.value; unsaved.guard(() => setSubjectId(v)) }}>
                {availableSubjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </label>
          )}
          <label className="block sm:w-auto">
            <span className="label">Term</span>
            <select className="input sm:w-32" value={term} onChange={(e) => { const v = e.target.value as Term; unsaved.guard(() => setTerm(v)) }}>
              {TERMS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <div className="order-5 col-span-2 flex flex-wrap items-center gap-2 sm:order-none sm:col-span-1 sm:ml-auto sm:gap-3">
            {tab === 'entry' && submission && (
              <span className="w-full sm:w-auto">
                <Badge
                  tone={submission.status === 'approved' ? 'green' : submission.status === 'submitted' ? 'blue' : submission.status === 'returned' ? 'amber' : 'gray'}
                >
                  {SUBMISSION_LABEL[submission.status]}
                </Badge>
              </span>
            )}
            {tab === 'entry' ? (
              <>
                <Button variant="secondary" className="flex-1 sm:flex-none" onClick={() => save()} disabled={!editable || !dirty} write>
                  <Save className="h-4 w-4" />
                  <span className="sm:hidden">Save</span>
                  <span className="hidden sm:inline">Save scores</span>
                </Button>
                {isTeacher && (submission?.status === 'draft' || submission?.status === 'returned' || !submission) && (
                  <Button
                    className="flex-1 sm:flex-none"
                    onClick={() => setConfirmSubmit(true)}
                    disabled={!editable || !complete}
                    title={!complete ? 'Enter both scores for every student before submitting' : undefined}
                  >
                    <Send className="h-4 w-4" />
                    <span className="sm:hidden">Submit</span>
                    <span className="hidden sm:inline">Submit marksheet</span>
                  </Button>
                )}
              </>
            ) : tab === 'broadsheet' && (
              <Button variant="secondary" onClick={exportBroadsheet} disabled={!classId}>
                <Download className="h-4 w-4" /> Export CSV
              </Button>
            )}
          </div>
        </div>
        {tab === 'entry' && !editable && !locked && (
          <p className="flex items-center gap-2 border-t border-ink-200 px-4 py-2.5 text-sm text-ink-500">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            {isTeacher
              ? 'This marksheet is locked while it is awaiting approval or has been approved.'
              : 'Marks are entered by assigned teachers. Your role has read-only access.'}
          </p>
        )}
        {tab === 'entry' && editable && students.length > 0 && (
          <p className="flex flex-wrap items-center justify-between gap-2 border-t border-ink-200 px-4 py-2.5 text-[13px] text-ink-500">
            <span className={cn('tabular-nums', complete && 'font-semibold text-emerald-700')}>
              {complete ? <CheckCircle2 className="-mt-0.5 mr-1 inline h-4 w-4" /> : null}
              {filledCount} of {students.length} students have both scores
            </span>
            <span className="hidden sm:inline">Tip: press Enter to move to the next student.</span>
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
                  <th className="th w-28 px-2 text-center sm:px-4">Class ({classMax})</th>
                  <th className="th w-28 px-2 text-center sm:px-4">Exam ({examMax})</th>
                  <th className="th hidden text-right sm:table-cell">Total</th>
                  <th className="th hidden sm:table-cell">Grade</th>
                  <th className="th hidden text-right sm:table-cell" title="Position in this subject, from saved marks">Position</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {students.map((s, index) => {
                  const r = rows[s.id] ?? { classScore: '', examScore: '' }
                  const filled = r.classScore !== '' && r.examScore !== ''
                  const total = filled ? round1(Number(r.classScore) + Number(r.examScore)) : null
                  const g = total !== null ? gradeOf(total) : null
                  const cell = (key: keyof Row, max: number, label: string) => (
                    <input
                      ref={(el) => {
                        if (el) inputs.current.set(`${s.id}:${key}`, el)
                        else inputs.current.delete(`${s.id}:${key}`)
                      }}
                      className="input min-w-[4.25rem] px-2 text-center tabular-nums"
                      inputMode="decimal"
                      enterKeyHint="next"
                      placeholder={editable ? `/${max}` : ''}
                      value={r[key]}
                      disabled={!editable}
                      onFocus={(e) => e.target.select()}
                      onKeyDown={(e) => moveFocus(e, index, key)}
                      onChange={(e) => setCell(s.id, key, e.target.value, max)}
                      aria-label={`${label} for ${s.firstName} ${s.lastName}, out of ${max}`}
                    />
                  )
                  return (
                    <tr key={s.id}>
                      <td className="td">
                        <p className="font-medium text-ink-950">{s.lastName}, {s.firstName}</p>
                        <p className="text-xs text-ink-500">{s.studentId}</p>
                        <p className="mt-0.5 text-xs font-medium text-ink-700 sm:hidden">
                          {total !== null && g ? `Total ${total} · Grade ${g.grade}${subjectPositions.has(s.id) ? ` · ${ordinal(subjectPositions.get(s.id) as number)}` : ''}` : 'Not complete'}
                        </p>
                      </td>
                      <td className="px-2 py-2 sm:px-4">{cell('classScore', classMax, 'Class score')}</td>
                      <td className="px-2 py-2 sm:px-4">{cell('examScore', examMax, 'Exam score')}</td>
                      <td className="td hidden text-right font-semibold tabular-nums text-ink-950 sm:table-cell">{total ?? '—'}</td>
                      <td className="td hidden sm:table-cell">
                        {g ? (
                          <Badge tone={gradeTone(g)}>{g.grade} · {g.remark}</Badge>
                        ) : (
                          <span className="text-ink-400">—</span>
                        )}
                      </td>
                      <td className="td hidden text-right tabular-nums sm:table-cell">
                        {subjectPositions.has(s.id) ? ordinal(subjectPositions.get(s.id) as number) : <span className="text-ink-400">—</span>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : tab === 'remarks' ? (
          <ClassRemarks students={students} term={term} onSaved={setToast} />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-ink-100">
              <thead className="bg-ink-50">
                <tr>
                  <th className="th">Pos.</th>
                  <th className="th">Student</th>
                  {sheetSubjects.map((s) => (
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
                    <td className="td">{l.avg !== null ? <Badge tone={gradeTone(gradeOf(l.avg))}>{gradeOf(l.avg).grade}</Badge> : '—'}</td>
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

      <SaveBar
        show={tab === 'entry' && dirty && editable}
        message="Scores not saved yet"
        detail={complete ? 'All marks entered. Save, then submit the marksheet.' : `${filledCount} of ${students.length} students have both scores`}
        saveLabel="Save scores"
        onSave={() => save()}
        onDiscard={loadSaved}
      />
      <UnsavedChangesDialog
        open={unsaved.pending}
        what="scores"
        onSave={async () => {
          if (await save()) unsaved.proceed()
          else unsaved.cancel()
        }}
        onDiscard={() => {
          setDirty(false)
          unsaved.proceed()
        }}
        onCancel={unsaved.cancel}
      />
      <ConfirmDialog
        open={confirmSubmit}
        title="Submit this marksheet?"
        description={`${className} · ${availableSubjects.find((s) => s.id === subjectId)?.name ?? ''} · ${term}`}
        confirmLabel="Submit to Headteacher"
        onConfirm={submit}
        onCancel={() => setConfirmSubmit(false)}
      >
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink-700">
          <li>Your scores will be saved and sent to the Headteacher for approval.</li>
          <li>You won’t be able to change them unless the Headteacher sends the marksheet back.</li>
        </ul>
      </ConfirmDialog>
      <Toast message={toast} onDone={() => setToast(null)} />
    </>
  )
}
