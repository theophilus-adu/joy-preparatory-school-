'use client'

import { useEffect, useState } from 'react'
import type { SectionOut, StaffOut, SubjectOut } from '@/components/classroom/types'
import { Button, ConfirmDialog, Field, Modal, Spinner } from '@/components/ui'
import { call } from '@/lib/use-api'
import { DAYS, hhmm, type Entry } from './shared'

export interface Draft {
  entry: Entry | null
  sectionId?: number
  teacherId?: number
}

export function EntryDialog({
  draft,
  termId,
  sections,
  subjects,
  teachers,
  onClose,
  onSaved,
}: {
  draft: Draft | null
  termId: number
  sections: SectionOut[]
  subjects: SubjectOut[]
  teachers: StaffOut[]
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const [form, setForm] = useState({ section: '', subject: '', teacher: '', day: '1', start: '08:00', end: '08:40', room: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [removing, setRemoving] = useState(false)

  useEffect(() => {
    if (!draft) return
    const e = draft.entry
    setForm({
      section: String(e?.section_id ?? draft.sectionId ?? ''),
      subject: e ? String(e.subject_id) : '',
      teacher: String(e?.teacher_id ?? draft.teacherId ?? ''),
      day: String(e?.day_of_week ?? 1),
      start: e ? hhmm(e.start_time) : '08:00',
      end: e ? hhmm(e.end_time) : '08:40',
      room: e?.room ?? '',
    })
    setError('')
  }, [draft])

  if (!draft) return null
  const set = (key: keyof typeof form) => (ev: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [key]: ev.target.value }))

  const save = async () => {
    if (!form.section || !form.subject) return setError('Choose a class and a subject.')
    if (form.end <= form.start) return setError('The end time must be after the start time.')
    setBusy(true)
    setError('')
    const body = {
      term_id: termId,
      section_id: Number(form.section),
      subject_id: Number(form.subject),
      teacher_id: form.teacher ? Number(form.teacher) : null,
      day_of_week: Number(form.day),
      start_time: form.start,
      end_time: form.end,
      room: form.room.trim() || null,
    }
    const result = draft.entry ? await call('put', `/timetable/${draft.entry.id}`, body) : await call('post', '/timetable', body)
    setBusy(false)
    if (!result.ok) return setError(result.message)
    onSaved(draft.entry ? 'Period updated' : 'Period added')
  }

  const remove = async () => {
    if (!draft.entry) return
    setBusy(true)
    const result = await call('delete', `/timetable/${draft.entry.id}`)
    setBusy(false)
    setRemoving(false)
    if (!result.ok) return setError(result.message)
    onSaved('Period removed')
  }

  return (
    <>
      <Modal
        open
        onClose={onClose}
        title={draft.entry ? 'Edit period' : 'Add period'}
        footer={
          <>
            {draft.entry && (
              <Button variant="ghost" className="mr-auto text-red-700" onClick={() => setRemoving(true)} disabled={busy}>
                Delete
              </Button>
            )}
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button write onClick={save} disabled={busy}>
              {busy && <Spinner className="h-4 w-4" />} Save
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Class">
              <select className="input" value={form.section} onChange={set('section')}>
                <option value="">Choose…</option>
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>{s.full_name}</option>
                ))}
              </select>
            </Field>
            <Field label="Subject">
              <select className="input" value={form.subject} onChange={set('subject')}>
                <option value="">Choose…</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Teacher" optional>
            <select className="input" value={form.teacher} onChange={set('teacher')}>
              <option value="">Not assigned</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>{t.full_name}</option>
              ))}
            </select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Day">
              <select className="input" value={form.day} onChange={set('day')}>
                {[1, 2, 3, 4, 5, 6].map((d) => (
                  <option key={d} value={d}>{DAYS[d]}</option>
                ))}
              </select>
            </Field>
            <Field label="Starts">
              <input type="time" className="input" value={form.start} onChange={set('start')} />
            </Field>
            <Field label="Ends">
              <input type="time" className="input" value={form.end} onChange={set('end')} />
            </Field>
          </div>
          <Field label="Room" optional>
            <input className="input" maxLength={60} value={form.room} onChange={set('room')} />
          </Field>
          {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
        </div>
      </Modal>
      <ConfirmDialog open={removing} title="Delete this period?" confirmLabel="Delete" danger onCancel={() => setRemoving(false)} onConfirm={remove} />
    </>
  )
}
