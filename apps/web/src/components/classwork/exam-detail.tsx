'use client'

import { CalendarDays, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { useSetup } from '@/components/classroom/use-setup'
import { Badge, Button, ConfirmDialog, EmptyState, ErrorNote, Field, Loading, Modal, Tabs } from '@/components/ui'
import { call, useApi } from '@/lib/use-api'
import { formatDate } from '@/lib/utils'
import { EXAM_STATUS_TONE, KIND_LABEL, type Exam, type ExamSlot } from './shared'

type Setup = ReturnType<typeof useSetup>

function Papers({ exam, setup, toast }: { exam: Exam; setup: Setup; toast: (m: string) => void }) {
  const slots = useApi<ExamSlot[]>(`/exams/${exam.id}/timetable`)
  const [form, setForm] = useState({ klass: exam.class_id ? String(exam.class_id) : '', subject: '', date: '', start: '09:00', end: '11:00', venue: '' })
  const [error, setError] = useState('')
  const [removing, setRemoving] = useState<ExamSlot | null>(null)
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const add = async () => {
    if (!form.klass || !form.subject || !form.date) return setError('Choose the class, subject and date.')
    if (form.end <= form.start) return setError('The end time must be after the start time.')
    setError('')
    const result = await call('post', `/exams/${exam.id}/timetable`, {
      class_id: Number(form.klass),
      subject_id: Number(form.subject),
      exam_date: form.date,
      start_time: form.start,
      end_time: form.end,
      venue: form.venue.trim() || null,
    })
    if (!result.ok) return setError(result.message)
    toast('Paper added')
    setForm((f) => ({ ...f, subject: '', date: '', venue: '' }))
    void slots.reload()
  }

  const remove = async () => {
    if (!removing) return
    const result = await call('delete', `/exams/${exam.id}/timetable/${removing.id}`)
    setRemoving(null)
    if (!result.ok) return toast(result.message)
    void slots.reload()
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Class">
          <select className="input" value={form.klass} onChange={set('klass')} disabled={exam.class_id !== null}>
            <option value="">Choose…</option>
            {setup.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Subject">
          <select className="input" value={form.subject} onChange={set('subject')}>
            <option value="">Choose…</option>
            {setup.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="Date">
          <input type="date" className="input" min={exam.start_date ?? undefined} max={exam.end_date ?? undefined} value={form.date} onChange={set('date')} />
        </Field>
        <Field label="Starts">
          <input type="time" className="input" value={form.start} onChange={set('start')} />
        </Field>
        <Field label="Ends">
          <input type="time" className="input" value={form.end} onChange={set('end')} />
        </Field>
        <Field label="Venue" optional>
          <input className="input" maxLength={100} value={form.venue} onChange={set('venue')} />
        </Field>
      </div>
      {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
      <Button write variant="secondary" onClick={add}><Plus className="h-4 w-4" /> Add paper</Button>

      {slots.error ? (
        <ErrorNote message={slots.error} onRetry={() => void slots.reload()} />
      ) : slots.loading && !slots.data ? (
        <Loading rows={2} />
      ) : !slots.data?.length ? (
        <EmptyState icon={<CalendarDays className="h-6 w-6" />} title="No papers scheduled" />
      ) : (
        <ul className="divide-y divide-ink-100 border-t border-ink-100">
          {slots.data.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span className="min-w-0">
                <span className="block font-medium text-ink-950">{setup.subjectMap.get(s.subject_id)?.name} · {setup.classMap.get(s.class_id)?.name}</span>
                <span className="block text-ink-500">{formatDate(s.exam_date)} · {s.start_time.slice(0, 5)}–{s.end_time.slice(0, 5)}{s.venue ? ` · ${s.venue}` : ''}</span>
              </span>
              <Button size="sm" variant="ghost" aria-label="Remove paper" onClick={() => setRemoving(s)}><Trash2 className="h-3.5 w-3.5" /></Button>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog open={removing !== null} title="Remove this paper?" confirmLabel="Remove" danger onCancel={() => setRemoving(null)} onConfirm={remove} />
    </div>
  )
}

interface ScoreRow {
  student_id: number
  index_number: string
  name: string
  score: number | null
}

function Scores({ exam, setup, toast }: { exam: Exam; setup: Setup; toast: (m: string) => void }) {
  const [sectionId, setSectionId] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const sections = useMemo(() => setup.sections.filter((s) => !exam.class_id || s.class_id === exam.class_id), [setup.sections, exam.class_id])
  const data = useApi<{ max_score: number; students: ScoreRow[] }>(sectionId && subjectId ? `/exams/${exam.id}/scores` : null, { section_id: sectionId, subject_id: subjectId })
  const [values, setValues] = useState<Record<number, string>>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setValues(Object.fromEntries((data.data?.students ?? []).map((s) => [s.student_id, s.score === null ? '' : String(s.score)])))
  }, [data.data])

  const save = async () => {
    const entries: { student_id: number; subject_id: number; score: number }[] = []
    for (const row of data.data?.students ?? []) {
      const raw = values[row.student_id]
      if (raw === '' || raw === undefined || (row.score !== null && Number(raw) === row.score)) continue
      const score = Number(raw)
      if (Number.isNaN(score) || score < 0 || score > exam.max_score) {
        toast(`${row.name}: score must be 0 to ${exam.max_score}`)
        return
      }
      entries.push({ student_id: row.student_id, subject_id: Number(subjectId), score })
    }
    if (!entries.length) return toast('Nothing to save')
    setSaving(true)
    const result = await call('put', `/exams/${exam.id}/scores`, { entries })
    setSaving(false)
    if (!result.ok) return toast(result.message)
    toast('Scores saved')
    void data.reload()
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          <span className="sr-only">Class</span>
          <select className="input" value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
            <option value="">Choose a class…</option>
            {sections.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Subject</span>
          <select className="input" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            <option value="">Choose a subject…</option>
            {setup.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
      </div>
      {data.error ? (
        <ErrorNote message={data.error} onRetry={() => void data.reload()} />
      ) : data.loading && sectionId && subjectId ? (
        <Loading rows={4} />
      ) : data.data ? (
        <>
          <ul className="divide-y divide-ink-100">
            {data.data.students.map((s) => (
              <li key={s.student_id} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="block truncate text-sm text-ink-950">{s.name}</span>
                  <span className="font-mono text-xs text-ink-500">{s.index_number}</span>
                </span>
                <label className="flex items-center gap-2 text-sm text-ink-500">
                  <span className="sr-only">Score for {s.name}</span>
                  <input
                    className="input w-20 tabular-nums"
                    inputMode="decimal"
                    disabled={exam.status !== 'open'}
                    value={values[s.student_id] ?? ''}
                    onChange={(e) => setValues((v) => ({ ...v, [s.student_id]: e.target.value }))}
                  />
                  / {exam.max_score}
                </label>
              </li>
            ))}
          </ul>
          {exam.status !== 'open' ? <Badge tone="amber">Scores can be entered while the exam is open</Badge> : <Button write onClick={save} disabled={saving}>Save scores</Button>}
        </>
      ) : null}
    </div>
  )
}

export function ExamDetail({
  exam,
  setup,
  manage,
  toast,
  onClose,
  onChanged,
}: {
  exam: Exam | null
  setup: Setup
  manage: boolean
  toast: (m: string) => void
  onClose: () => void
  onChanged: (next: Exam) => void
}) {
  const [tab, setTab] = useState<'papers' | 'scores'>('papers')
  const [busy, setBusy] = useState(false)

  const setStatus = async (status: string) => {
    if (!exam) return
    setBusy(true)
    const result = await call<Exam>('post', `/exams/${exam.id}/status`, { status })
    setBusy(false)
    if (!result.ok) return toast(result.message)
    onChanged(result.data)
  }

  return (
    <Modal open={exam !== null} wide onClose={onClose} title={exam?.name ?? 'Exam'}>
      {exam && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-ink-500">
              <Badge tone={EXAM_STATUS_TONE[exam.status]} className="capitalize">{exam.status}</Badge>
              <span>{KIND_LABEL[exam.kind]} · out of {exam.max_score}</span>
            </div>
            {manage && (
              <div className="flex gap-2">
                {exam.status !== 'open' && <Button write size="sm" disabled={busy} onClick={() => setStatus('open')}>Open</Button>}
                {exam.status === 'open' && <Button write size="sm" variant="secondary" disabled={busy} onClick={() => setStatus('closed')}>Close</Button>}
              </div>
            )}
          </div>
          {exam.kind === 'end_term' && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Report cards use the marks in Gradebook. Marks entered here do not go on the report card.</p>
          )}
          <Tabs
            value={tab}
            onChange={setTab}
            label="Exam"
            tabs={[
              { key: 'papers', label: 'Papers' },
              { key: 'scores', label: 'Scores' },
            ]}
          />
          {tab === 'papers' ? <Papers exam={exam} setup={setup} toast={toast} /> : <Scores exam={exam} setup={setup} toast={toast} />}
        </div>
      )}
    </Modal>
  )
}
