'use client'

import { CheckCheck, ClipboardCheck, FileCheck2, Lock, RotateCcw, Save, Sparkles, Undo2 } from 'lucide-react'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import type { ClassInsights } from '@/components/insights/types'
import { Badge, Button, Card, CardHeader, EmptyState, Field, Modal, PageHeader, Segmented, Toast } from '@/components/ui'
import { apiClient, errorMessage } from '@/lib/api'
import { useStore } from '@/lib/store'
import type { MarksheetSubmission, Term } from '@/lib/types'
import { TERMS } from '@/lib/types'
import { formatDate, isTermLocked, SUBMISSION_LABEL } from '@/lib/utils'

export default function ApprovalsPage() {
  const {
    data, user, reviewMarksheet, decideReport, toggleGradeLock, setReportsApproved,
    saveRemark, addDisciplineLog,
  } = useStore()
  const [tab, setTab] = useState<'marksheets' | 'reports' | 'term'>('marksheets')
  const [returning, setReturning] = useState<MarksheetSubmission | null>(null)
  const [note, setNote] = useState('')
  const [remarkStudent, setRemarkStudent] = useState('')
  const [remark, setRemark] = useState({ conduct: 'Good', attitude: 'Positive', interest: 'Moderate', comment: '' })
  const [incident, setIncident] = useState({ studentId: '', date: new Date().toISOString().slice(0, 10), incident: '', action: '' })
  const [toast, setToast] = useState<string | null>(null)

  const term = data.school.currentTerm
  const termState = data.terms.find((t) => t.term === term)
  const locked = isTermLocked(termState?.gradesLocked ?? false, termState?.override)

  const submissions = useMemo(() => data.submissions.filter((s) => s.term === term), [data.submissions, term])
  const pending = submissions.filter((s) => s.status === 'submitted')
  const reviewed = submissions.filter((s) => s.status === 'approved' || s.status === 'returned')

  const gradedClasses = useMemo(() => data.classes.filter((c) => c.level === 'Primary' || c.level === 'JHS'), [data.classes])
  const [reportClassId, setReportClassId] = useState('')
  const activeClassId = gradedClasses.some((c) => c.id === reportClassId) ? reportClassId : (gradedClasses[0]?.id ?? '')
  const classStudents = useMemo(
    () => data.students.filter((s) => s.classId === activeClassId && s.status === 'active'),
    [data.students, activeClassId],
  )
  const approvalFor = (studentId: string) => data.reportApprovals.find((r) => r.studentId === studentId && r.term === term)
  const approvedReports = classStudents.filter((s) => approvalFor(s.id)?.status === 'approved').length

  const className = (id: string) => data.classes.find((c) => c.id === id)?.name ?? id
  const subjectName = (id: string) => data.subjects.find((s) => s.id === id)?.name ?? id
  const teacherName = (id: string) => {
    const s = data.staff.find((x) => x.id === id)
    return s ? `${s.firstName} ${s.lastName}` : 'Teacher'
  }
  const studentName = (id: string) => {
    const s = data.students.find((x) => x.id === id)
    return s ? `${s.firstName} ${s.lastName}` : id
  }

  const [suggesting, setSuggesting] = useState(false)
  const suggestRemark = async () => {
    const classId = data.students.find((s) => s.id === remarkStudent)?.classId
    if (!classId) return
    setSuggesting(true)
    try {
      const response = await apiClient.get<ClassInsights>('/api/insights/class', { params: { classId, term } })
      const pupil = response.data.pupils.find((p) => p.studentId === remarkStudent)
      if (pupil?.suggestedRemark) setRemark((r) => ({ ...r, comment: pupil.suggestedRemark as string }))
      else setToast('Enter this pupil\'s marks first')
    } catch (e) {
      setToast(errorMessage(e))
    } finally {
      setSuggesting(false)
    }
  }

  const currentRemark = remarkStudent ? data.remarks.find((r) => r.studentId === remarkStudent && r.term === term) : undefined

  if (!user) return null

  return (
    <>
      <PageHeader
        title="Approvals & term control"
        description={`${term}, ${data.school.academicYear} · review marksheets, reports and term status`}
        actions={
          <Badge tone={pending.length ? 'amber' : 'green'} dot>
            {pending.length ? `${pending.length} awaiting review` : 'All caught up'}
          </Badge>
        }
      />

      <div className="mb-5">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            ['marksheets', 'Marksheets'],
            ['reports', 'Report cards'],
            ['term', 'Term control'],
          ]}
        />
      </div>

      {tab === 'marksheets' && (
        <div className="grid gap-6 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <CardHeader title="Awaiting review" description="Submitted by teachers for approval" />
            {pending.length === 0 ? (
              <EmptyState icon={<ClipboardCheck className="h-6 w-6" />} title="Nothing to review" description="Submitted marksheets will appear here." />
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-ink-100">
                  <thead className="bg-ink-50">
                    <tr>
                      <th className="th">Class / subject</th>
                      <th className="th hidden sm:table-cell">Teacher</th>
                      <th className="th hidden sm:table-cell">Submitted</th>
                      <th className="th text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {pending.map((s) => (
                      <tr key={s.id}>
                        <td className="td">
                          <p className="font-medium text-ink-950">{className(s.classId)}</p>
                          <p className="text-xs text-ink-500">{subjectName(s.subjectId)}</p>
                          <p className="mt-0.5 text-xs text-ink-500 sm:hidden">{teacherName(s.staffId)} · {s.submittedAt ? formatDate(s.submittedAt) : '—'}</p>
                        </td>
                        <td className="td hidden sm:table-cell">{teacherName(s.staffId)}</td>
                        <td className="td hidden whitespace-nowrap text-sm text-ink-700 sm:table-cell">{s.submittedAt ? formatDate(s.submittedAt) : '—'}</td>
                        <td className="td">
                          <div className="flex flex-col items-stretch justify-end gap-2 sm:flex-row">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                setReturning(s)
                                setNote('')
                              }}
                            >
                              <Undo2 className="h-3.5 w-3.5" /> Return
                            </Button>
                            <Button
                              size="sm"
                              onClick={async () => {
                                if (!(await reviewMarksheet(s.id, 'approved'))) return
                                setToast('Marksheet approved')
                              }}
                            >
                              <CheckCheck className="h-3.5 w-3.5" /> Approve
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
          <Card>
            <CardHeader title="Reviewed" description="Approved and returned marksheets" />
            {reviewed.length === 0 ? (
              <p className="px-5 pb-6 text-sm text-ink-500">No reviewed marksheets yet.</p>
            ) : (
              <ul className="divide-y divide-ink-100 px-4 pb-3">
                {reviewed.slice(0, 12).map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink-800">{className(s.classId)} · {subjectName(s.subjectId)}</p>
                      <p className="truncate text-xs text-ink-500">{s.note ?? (s.reviewedAt ? `Reviewed ${formatDate(s.reviewedAt)}` : '')}</p>
                    </div>
                    {s.status === 'approved' ? (
                      <span className="shrink-0 text-xs font-medium text-emerald-700">{SUBMISSION_LABEL[s.status]}</span>
                    ) : (
                      <Badge tone="amber">{SUBMISSION_LABEL[s.status]}</Badge>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {tab === 'reports' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader
              title="Terminal report approvals"
              description={`${approvedReports} of ${classStudents.length} reports approved · ${term}`}
              action={
                <select
                  className="input w-auto"
                  aria-label="Class"
                  value={activeClassId}
                  onChange={(e) => {
                    setReportClassId(e.target.value)
                    setRemarkStudent('')
                  }}
                >
                  {gradedClasses.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              }
            />
            {classStudents.length === 0 && <EmptyState title="No active students in this class" />}
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-ink-100">
                <thead className="bg-ink-50">
                  <tr>
                    <th className="th">Student</th>
                    <th className="th">Class</th>
                    <th className="th">Status</th>
                    <th className="th text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {classStudents.map((s) => {
                    const approval = approvalFor(s.id)
                    return (
                      <tr key={s.id}>
                        <td className="td font-medium text-ink-950">{s.lastName}, {s.firstName}</td>
                        <td className="td">{className(s.classId)}</td>
                        <td className="td">
                          {approval?.status === 'returned' ? (
                            <Badge tone="amber">Returned</Badge>
                          ) : (
                            <span className={approval?.status === 'approved' ? 'text-sm font-medium text-emerald-700' : 'text-sm text-ink-500'}>
                              {approval?.status === 'approved' ? 'Approved' : 'Pending'}
                            </span>
                          )}
                        </td>
                        <td className="td text-right">
                          <Link href={`/results/report/${s.id}?term=${encodeURIComponent(term)}`} className="link mr-3 text-sm">View</Link>
                          <Button size="sm" variant="secondary" onClick={async () => { if (await decideReport(s.id, term, 'returned')) setToast('Report returned to the class teacher') }}>Return</Button>
                          <Button size="sm" className="ml-2" onClick={async () => { if (await decideReport(s.id, term, 'approved')) setToast('Report approved for printing') }}>Approve</Button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>
          <div className="space-y-6">
            <Card>
              <CardHeader title="Form teacher remarks" description={`Saved for ${term}`} />
              <div className="space-y-4 px-5 pb-5">
                <Field label="Student">
                  <select className="input" value={remarkStudent} onChange={(e) => {
                    setRemarkStudent(e.target.value)
                    const r = data.remarks.find((x) => x.studentId === e.target.value && x.term === term)
                    setRemark(r ? { conduct: r.conduct, attitude: r.attitude, interest: r.interest, comment: r.comment } : { conduct: 'Good', attitude: 'Positive', interest: 'Moderate', comment: '' })
                  }}>
                    <option value="">Choose a student…</option>
                    {classStudents.map((s) => <option key={s.id} value={s.id}>{s.lastName}, {s.firstName}</option>)}
                  </select>
                </Field>
                {remarkStudent && (
                  <>
                    <Field label="Conduct">
                      <select className="input" value={remark.conduct} onChange={(e) => setRemark({ ...remark, conduct: e.target.value })}>
                        {['Excellent', 'Very Good', 'Good', 'Satisfactory', 'Needs improvement'].map((v) => <option key={v}>{v}</option>)}
                      </select>
                    </Field>
                    <Field label="Attitude">
                      <select className="input" value={remark.attitude} onChange={(e) => setRemark({ ...remark, attitude: e.target.value })}>
                        {['Very positive', 'Positive', 'Fair', 'Needs encouragement'].map((v) => <option key={v}>{v}</option>)}
                      </select>
                    </Field>
                    <Field label="Interest">
                      <select className="input" value={remark.interest} onChange={(e) => setRemark({ ...remark, interest: e.target.value })}>
                        {['High', 'Moderate', 'Low'].map((v) => <option key={v}>{v}</option>)}
                      </select>
                    </Field>
                    <Field label="Comment">
                      <textarea className="input min-h-20" value={remark.comment} onChange={(e) => setRemark({ ...remark, comment: e.target.value })} />
                    </Field>
                    <Button variant="secondary" onClick={suggestRemark} disabled={suggesting}>
                      <Sparkles className="h-4 w-4" /> {suggesting ? 'Working it out…' : 'Suggest from marks'}
                    </Button>
                    <Button
                      onClick={async () => {
                        if (!(await saveRemark({ studentId: remarkStudent, term, ...remark }))) return
                        setToast(`Remark saved for ${studentName(remarkStudent)}`)
                      }}
                      disabled={!remark.comment.trim()}
                    >
                      <Save className="h-4 w-4" /> {currentRemark ? 'Update remark' : 'Save remark'}
                    </Button>
                  </>
                )}
              </div>
            </Card>
            <Card>
              <CardHeader title="Discipline log" description="Record an incident" />
              <div className="space-y-4 px-5 pb-5">
                <Field label="Student">
                  <select className="input" value={incident.studentId} onChange={(e) => setIncident({ ...incident, studentId: e.target.value })}>
                    <option value="">Choose a student…</option>
                    {data.students.map((s) => <option key={s.id} value={s.id}>{s.lastName}, {s.firstName}</option>)}
                  </select>
                </Field>
                <Field label="Date">
                  <input type="date" className="input" value={incident.date} onChange={(e) => setIncident({ ...incident, date: e.target.value })} />
                </Field>
                <Field label="Incident">
                  <input className="input" value={incident.incident} onChange={(e) => setIncident({ ...incident, incident: e.target.value })} />
                </Field>
                <Field label="Action taken">
                  <input className="input" value={incident.action} onChange={(e) => setIncident({ ...incident, action: e.target.value })} />
                </Field>
                <Button
                  onClick={async () => {
                    if (!(await addDisciplineLog({ studentId: incident.studentId, date: incident.date, incident: incident.incident, action: incident.action }))) return
                    setIncident({ ...incident, incident: '', action: '' })
                    setToast('Incident recorded')
                  }}
                  disabled={!incident.studentId || !incident.incident.trim()}
                >
                  <Save className="h-4 w-4" /> Record incident
                </Button>
                {data.discipline.slice(0, 3).map((d) => (
                  <p key={d.id} className="border-t border-ink-200 pt-2 text-xs text-ink-500">
                    {formatDate(d.date)} · {studentName(d.studentId)} — {d.incident}
                  </p>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === 'term' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title="Term status" description={`Control grade entry and report publication for ${term}`} />
            <div className="space-y-4 px-5 pb-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink-200 bg-ink-50 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-ink-950">Grade entries</p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge tone={locked ? 'red' : 'green'} dot>{locked ? 'Locked' : 'Open'}</Badge>
                  <Button
                    size="sm"
                    variant={locked ? 'secondary' : 'danger'}
                    onClick={async () => {
                      if (!(await toggleGradeLock(term, !locked))) return
                      setToast(locked ? 'Grade entries reopened' : 'Grade entries locked')
                    }}
                  >
                    {locked ? <RotateCcw className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                    {locked ? 'Reopen' : 'Lock entries'}
                  </Button>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink-200 bg-ink-50 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-ink-950">Report publication</p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge tone={termState?.reportsApproved ? 'green' : 'amber'} dot>{termState?.reportsApproved ? 'Published' : 'Draft'}</Badge>
                  <Button
                    size="sm"
                    variant={termState?.reportsApproved ? 'secondary' : 'primary'}
                    onClick={async () => {
                      if (!(await setReportsApproved(term, !termState?.reportsApproved))) return
                      setToast(termState?.reportsApproved ? 'Reports returned to draft' : 'Reports published')
                    }}
                  >
                    <FileCheck2 className="h-3.5 w-3.5" />
                    {termState?.reportsApproved ? 'Unpublish' : 'Publish'}
                  </Button>
                </div>
              </div>
              <div className="rounded-xl border border-ink-200 bg-ink-50 px-4 py-3 text-sm">
                <p className="font-semibold text-ink-950">End-of-term exams</p>
                <p className="mt-1 text-ink-600">
                  {formatDate(data.school.termDates[term].examStart)} – {formatDate(data.school.termDates[term].examEnd)}
                </p>
              </div>
            </div>
          </Card>
          <Card>
            <CardHeader title="Switch term" description="Approvals are managed per term" />
            <div className="space-y-2 px-5 pb-5">
              {TERMS.map((t: Term) => {
                const state = data.terms.find((x) => x.term === t)
                return (
                  <div key={t} className="flex items-center justify-between rounded-xl border border-ink-200 bg-ink-50 px-3 py-2.5 text-sm">
                    <span className="font-medium text-ink-800">{t}</span>
                    <span className="flex items-center gap-2">
                      {state?.override && <Badge tone="red">Override</Badge>}
                      <Badge tone={state?.gradesLocked ? 'red' : 'green'}>{state?.gradesLocked ? 'Locked' : 'Open'}</Badge>
                    </span>
                  </div>
                )
              })}
              <p className="pt-2 text-xs leading-relaxed text-ink-500">
                Only the Proprietor can override a term lock. That action is written to the audit log.
              </p>
            </div>
          </Card>
        </div>
      )}

      <Modal
        open={!!returning}
        onClose={() => setReturning(null)}
        title="Send marksheet back"
        description="The teacher will be able to edit and resubmit the marks."
        footer={
          <>
            <Button variant="secondary" onClick={() => setReturning(null)}>Cancel</Button>
            <Button
              onClick={async () => {
                if (returning && !(await reviewMarksheet(returning.id, 'returned', note.trim() || 'Please review and resubmit.'))) return
                setReturning(null)
                setNote('')
                setToast('Marksheet sent back with feedback')
              }}
            >
              Send back
            </Button>
          </>
        }
      >
        <Field label="Feedback for the teacher">
          <textarea className="input min-h-24" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Check exam totals for three students" />
        </Field>
      </Modal>
      <Toast message={toast} onDone={() => setToast(null)} />
    </>
  )
}
