'use client'

import { Check, Download, FileText, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { useSetup } from '@/components/classroom/use-setup'
import { Badge, Button, ConfirmDialog, EmptyState, ErrorNote, Field, Loading, Modal, Spinner } from '@/components/ui'
import { call, downloadFile, useApi } from '@/lib/use-api'
import { FilePicker, type Note } from './shared'

type Setup = ReturnType<typeof useSetup>

function NewNote({ setup, open, onClose, onSaved }: { setup: Setup; open: boolean; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ term: '', subject: '', klass: '', week: '', title: '', content: '' })
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const term = form.term || (setup.current?.term ? String(setup.current.term.id) : '')
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  const submit = async () => {
    if (!term || !form.subject || !form.klass) return setError('Choose the term, subject and class.')
    if (form.title.trim().length < 2) return setError('Enter a title.')
    if (!form.content.trim() && !file) return setError('Write the note or attach a file.')
    const week = form.week ? Number(form.week) : null
    if (week !== null && !(Number.isInteger(week) && week >= 1 && week <= 20)) return setError('Week must be between 1 and 20.')
    const body = new FormData()
    body.append('term_id', term)
    body.append('subject_id', form.subject)
    body.append('class_id', form.klass)
    body.append('title', form.title.trim())
    if (week !== null) body.append('week', String(week))
    if (form.content.trim()) body.append('content', form.content.trim())
    if (file) body.append('file', file)
    setBusy(true)
    setError('')
    const result = await call('post', '/lesson-notes', body)
    setBusy(false)
    if (!result.ok) return setError(result.message)
    setForm({ term: '', subject: '', klass: '', week: '', title: '', content: '' })
    setFile(null)
    onSaved()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New lesson note"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button write onClick={submit} disabled={busy}>{busy && <Spinner className="h-4 w-4" />} Submit</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Term">
            <select className="input" value={term} onChange={set('term')}>
              {setup.terms.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </Field>
          <Field label="Week" optional>
            <input className="input" inputMode="numeric" value={form.week} onChange={set('week')} />
          </Field>
          <Field label="Class">
            <select className="input" value={form.klass} onChange={set('klass')}>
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
        </div>
        <Field label="Title">
          <input className="input" maxLength={200} value={form.title} onChange={set('title')} />
        </Field>
        <Field label="Note" optional>
          <textarea className="input min-h-28" maxLength={8000} value={form.content} onChange={set('content')} />
        </Field>
        <FilePicker file={file} onChange={setFile} error={fileError} onError={setFileError} />
        {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
      </div>
    </Modal>
  )
}

export function NotesTab({ setup, manage, canWrite, toast }: { setup: Setup; manage: boolean; canWrite: boolean; toast: (m: string) => void }) {
  const [termId, setTermId] = useState('')
  const [creating, setCreating] = useState(false)
  const [removing, setRemoving] = useState<Note | null>(null)
  const me = useApi<{ id: number }>(manage ? null : '/auth/me')
  const list = useApi<Note[]>('/lesson-notes', { term_id: termId })

  const review = async (note: Note) => {
    const result = await call('post', `/lesson-notes/${note.id}/review`)
    if (!result.ok) return toast(result.message)
    toast('Note approved')
    void list.reload()
  }

  const remove = async () => {
    if (!removing) return
    const result = await call('delete', `/lesson-notes/${removing.id}`)
    setRemoving(null)
    if (!result.ok) return toast(result.message)
    toast('Note deleted')
    void list.reload()
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <label>
          <span className="sr-only">Term</span>
          <select className="input w-48" value={termId} onChange={(e) => setTermId(e.target.value)}>
            <option value="">All terms</option>
            {setup.terms.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
        {canWrite && <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> New lesson note</Button>}
      </div>

      {list.error ? (
        <div className="p-4 pt-0"><ErrorNote message={list.error} onRetry={() => void list.reload()} /></div>
      ) : list.loading && !list.data ? (
        <Loading rows={4} />
      ) : !list.data?.length ? (
        <EmptyState icon={<FileText className="h-6 w-6" />} title="No lesson notes" action={canWrite ? <Button variant="secondary" onClick={() => setCreating(true)}>New lesson note</Button> : undefined} />
      ) : (
        <ul className="divide-y divide-ink-100 border-t border-ink-100">
          {list.data.map((n) => (
            <li key={n.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-medium text-ink-950">{n.title}</p>
                <p className="text-sm text-ink-500">
                  {setup.classMap.get(n.class_id)?.name} · {setup.subjectMap.get(n.subject_id)?.name}
                  {n.week ? ` · Week ${n.week}` : ''}
                  {n.teacher_name && (manage || (me.data && me.data.id !== n.teacher_id)) ? ` · By ${n.teacher_name}` : ''}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={n.reviewed ? 'green' : 'amber'}>{n.reviewed ? 'Approved' : 'Pending'}</Badge>
                {n.has_file && (
                  <Button size="sm" variant="secondary" aria-label={`Download ${n.title}`} onClick={async () => {
                    const r = await downloadFile(`/lesson-notes/${n.id}/file`, n.original_filename ?? 'lesson-note')
                    if (!r.ok) toast(r.message)
                  }}>
                    <Download className="h-3.5 w-3.5" />
                  </Button>
                )}
                {manage && !n.reviewed && (
                  <Button write size="sm" onClick={() => review(n)}><Check className="h-3.5 w-3.5" /> Approve</Button>
                )}
                {(manage || me.data?.id === n.teacher_id) && (
                  <Button size="sm" variant="ghost" aria-label={`Delete ${n.title}`} onClick={() => setRemoving(n)}><Trash2 className="h-3.5 w-3.5" /></Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <NewNote setup={setup} open={creating} onClose={() => setCreating(false)} onSaved={() => { setCreating(false); toast('Lesson note submitted'); void list.reload() }} />
      <ConfirmDialog open={removing !== null} title="Delete this lesson note?" confirmLabel="Delete" danger onCancel={() => setRemoving(null)} onConfirm={remove} />
    </div>
  )
}
