'use client'

import { ClipboardList, Download, Plus, Trash2, Users } from 'lucide-react'
import { useState } from 'react'
import type { useSetup } from '@/components/classroom/use-setup'
import { Badge, Button, ConfirmDialog, EmptyState, ErrorNote, Field, Loading, Modal, Spinner } from '@/components/ui'
import { call, downloadFile, useApi } from '@/lib/use-api'
import { formatDate } from '@/lib/utils'
import { FilePicker, type Homework } from './shared'
import { SubmissionsDialog } from './submissions-dialog'

type Setup = ReturnType<typeof useSetup>

function NewHomework({ setup, open, onClose, onSaved }: { setup: Setup; open: boolean; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ section: '', subject: '', title: '', due: '', description: '', max: '10' })
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const today = new Date().toISOString().slice(0, 10)
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  const submit = async () => {
    if (!form.section || !form.subject) return setError('Choose a class and subject.')
    if (form.title.trim().length < 2) return setError('Enter a title.')
    if (!form.due || form.due < today) return setError('Choose a due date that is not in the past.')
    const max = Number(form.max)
    if (!(max > 0 && max <= 1000)) return setError('Maximum score must be between 1 and 1000.')
    const body = new FormData()
    body.append('section_id', form.section)
    body.append('subject_id', form.subject)
    body.append('title', form.title.trim())
    body.append('due_date', form.due)
    body.append('max_score', String(max))
    if (form.description.trim()) body.append('description', form.description.trim())
    if (file) body.append('file', file)
    setBusy(true)
    setError('')
    const result = await call('post', '/homework', body)
    setBusy(false)
    if (!result.ok) return setError(result.message)
    setForm({ section: '', subject: '', title: '', due: '', description: '', max: '10' })
    setFile(null)
    onSaved()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New homework"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button write onClick={submit} disabled={busy}>{busy && <Spinner className="h-4 w-4" />} Publish</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Class">
            <select className="input" value={form.section} onChange={set('section')}>
              <option value="">Choose…</option>
              {setup.sections.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
            </select>
          </Field>
          <Field label="Subject">
            <select className="input" value={form.subject} onChange={set('subject')}>
              <option value="">Choose…</option>
              {setup.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Title">
          <input className="input" maxLength={200} value={form.title} onChange={set('title')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Due date">
            <input type="date" className="input" min={today} value={form.due} onChange={set('due')} />
          </Field>
          <Field label="Maximum score">
            <input className="input" inputMode="decimal" value={form.max} onChange={set('max')} />
          </Field>
        </div>
        <Field label="Instructions" optional>
          <textarea className="input min-h-20" maxLength={2000} value={form.description} onChange={set('description')} />
        </Field>
        <FilePicker file={file} onChange={setFile} error={fileError} onError={setFileError} />
        {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
      </div>
    </Modal>
  )
}

export function HomeworkTab({ setup, manage, canWrite, toast }: { setup: Setup; manage: boolean; canWrite: boolean; toast: (m: string) => void }) {
  const [sectionId, setSectionId] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [creating, setCreating] = useState(false)
  const [viewing, setViewing] = useState<Homework | null>(null)
  const [removing, setRemoving] = useState<Homework | null>(null)
  const me = useApi<{ id: number }>(manage ? null : '/auth/me')
  const list = useApi<Homework[]>('/homework', { section_id: sectionId, subject_id: subjectId })

  const remove = async () => {
    if (!removing) return
    const result = await call('delete', `/homework/${removing.id}`)
    setRemoving(null)
    if (!result.ok) return toast(result.message)
    toast('Homework deleted')
    void list.reload()
  }

  return (
    <div>
      <div className="grid gap-3 p-4 sm:grid-cols-[200px_200px_1fr]">
        <label>
          <span className="sr-only">Class</span>
          <select className="input" value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
            <option value="">All classes</option>
            {setup.sections.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Subject</span>
          <select className="input" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            <option value="">All subjects</option>
            {setup.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <div className="sm:text-right">
          {canWrite && <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> New homework</Button>}
        </div>
      </div>

      {list.error ? (
        <div className="p-4 pt-0"><ErrorNote message={list.error} onRetry={() => void list.reload()} /></div>
      ) : list.loading && !list.data ? (
        <Loading rows={4} />
      ) : !list.data?.length ? (
        <EmptyState icon={<ClipboardList className="h-6 w-6" />} title="No homework" action={canWrite ? <Button variant="secondary" onClick={() => setCreating(true)}>New homework</Button> : undefined} />
      ) : (
        <ul className="divide-y divide-ink-100 border-t border-ink-100">
          {list.data.map((h) => {
            const overdue = h.due_date < new Date().toISOString().slice(0, 10)
            return (
              <li key={h.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate font-medium text-ink-950">{h.title}</p>
                  <p className="text-sm text-ink-500">
                    {setup.sectionMap.get(h.section_id)?.full_name} · {setup.subjectMap.get(h.subject_id)?.name} · out of {h.max_score}
                    {h.teacher_name && (manage || (me.data && me.data.id !== h.teacher_id)) ? ` · Set by ${h.teacher_name}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={overdue ? 'gray' : 'amber'}>Due {formatDate(h.due_date)}</Badge>
                  {h.has_file && (
                    <Button size="sm" variant="secondary" aria-label={`Download attachment for ${h.title}`} onClick={async () => {
                      const r = await downloadFile(`/homework/${h.id}/file`, h.original_filename ?? 'homework')
                      if (!r.ok) toast(r.message)
                    }}>
                      <Download className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  <Button size="sm" variant="secondary" onClick={() => setViewing(h)}><Users className="h-3.5 w-3.5" /> Submissions</Button>
                  {(manage || me.data?.id === h.teacher_id) && (
                    <Button size="sm" variant="ghost" aria-label={`Delete ${h.title}`} onClick={() => setRemoving(h)}><Trash2 className="h-3.5 w-3.5" /></Button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <NewHomework setup={setup} open={creating} onClose={() => setCreating(false)} onSaved={() => { setCreating(false); toast('Homework published'); void list.reload() }} />
      <SubmissionsDialog homework={viewing} canMark={canWrite} onClose={() => setViewing(null)} toast={toast} />
      <ConfirmDialog open={removing !== null} title="Delete this homework?" confirmLabel="Delete" danger onCancel={() => setRemoving(null)} onConfirm={remove}>
        <p className="text-sm text-ink-700">Submissions and marks for it are deleted too.</p>
      </ConfirmDialog>
    </div>
  )
}
