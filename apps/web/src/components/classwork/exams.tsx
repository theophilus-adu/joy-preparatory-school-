'use client'

import { GraduationCap, Plus } from 'lucide-react'
import { useState } from 'react'
import type { useSetup } from '@/components/classroom/use-setup'
import { Badge, Button, EmptyState, ErrorNote, Field, Loading, Modal, Spinner } from '@/components/ui'
import { call, useApi } from '@/lib/use-api'
import { formatDate } from '@/lib/utils'
import { ExamDetail } from './exam-detail'
import { EXAM_STATUS_TONE, KIND_LABEL, type Exam } from './shared'

type Setup = ReturnType<typeof useSetup>

function NewExam({ setup, open, onClose, onSaved }: { setup: Setup; open: boolean; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ name: '', kind: 'midterm', klass: '', max: '100', start: '', end: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const submit = async () => {
    if (form.name.trim().length < 2) return setError('Enter a name.')
    const max = Number(form.max)
    if (!(max > 0 && max <= 1000)) return setError('Maximum score must be between 1 and 1000.')
    if (form.start && form.end && form.end < form.start) return setError('The end date is before the start date.')
    setBusy(true)
    setError('')
    const result = await call('post', '/exams', {
      name: form.name.trim(),
      kind: form.kind,
      class_id: form.klass ? Number(form.klass) : null,
      max_score: max,
      start_date: form.start || null,
      end_date: form.end || null,
    })
    setBusy(false)
    if (!result.ok) return setError(result.message)
    setForm({ name: '', kind: 'midterm', klass: '', max: '100', start: '', end: '' })
    onSaved()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New exam"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button write onClick={submit} disabled={busy}>{busy && <Spinner className="h-4 w-4" />} Create</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Name">
          <input className="input" maxLength={160} value={form.name} onChange={set('name')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Type">
            <select className="input" value={form.kind} onChange={set('kind')}>
              {Object.entries(KIND_LABEL).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </Field>
          <Field label="Class" optional>
            <select className="input" value={form.klass} onChange={set('klass')}>
              <option value="">All classes</option>
              {setup.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Starts" optional>
            <input type="date" className="input" value={form.start} onChange={set('start')} />
          </Field>
          <Field label="Ends" optional>
            <input type="date" className="input" value={form.end} onChange={set('end')} />
          </Field>
          <Field label="Maximum score">
            <input className="input" inputMode="decimal" value={form.max} onChange={set('max')} />
          </Field>
        </div>
        <p className="rounded-lg bg-ink-50 px-3 py-2 text-sm text-ink-700">Report cards use the marks in Gradebook. Marks entered here do not go on the report card.</p>
        {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
      </div>
    </Modal>
  )
}

export function ExamsTab({ setup, manage, toast }: { setup: Setup; manage: boolean; toast: (m: string) => void }) {
  const list = useApi<Exam[]>('/exams')
  const [creating, setCreating] = useState(false)
  const [open, setOpen] = useState<Exam | null>(null)

  return (
    <div>
      {manage && (
        <div className="flex justify-end p-4">
          <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> New exam</Button>
        </div>
      )}
      {list.error ? (
        <div className="p-4 pt-0"><ErrorNote message={list.error} onRetry={() => void list.reload()} /></div>
      ) : list.loading && !list.data ? (
        <Loading rows={3} />
      ) : !list.data?.length ? (
        <EmptyState icon={<GraduationCap className="h-6 w-6" />} title="No exams" action={manage ? <Button variant="secondary" onClick={() => setCreating(true)}>New exam</Button> : undefined} />
      ) : (
        <ul className="divide-y divide-ink-100 border-t border-ink-100">
          {list.data.map((x) => (
            <li key={x.id}>
              <button className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left hover:bg-ink-50 focus:outline-none focus-visible:bg-ink-50" onClick={() => setOpen(x)}>
                <span className="min-w-0">
                  <span className="block truncate font-medium text-ink-950">{x.name}</span>
                  <span className="block text-sm text-ink-500">
                    {KIND_LABEL[x.kind]} · {x.class_id ? setup.classMap.get(x.class_id)?.name : 'All classes'}
                    {x.start_date ? ` · ${formatDate(x.start_date)}${x.end_date ? ` – ${formatDate(x.end_date)}` : ''}` : ''}
                  </span>
                </span>
                <Badge tone={EXAM_STATUS_TONE[x.status]} className="capitalize">{x.status}</Badge>
              </button>
            </li>
          ))}
        </ul>
      )}
      <NewExam setup={setup} open={creating} onClose={() => setCreating(false)} onSaved={() => { setCreating(false); toast('Exam created'); void list.reload() }} />
      <ExamDetail
        exam={open}
        setup={setup}
        manage={manage}
        toast={toast}
        onClose={() => setOpen(null)}
        onChanged={(next) => { setOpen(next); void list.reload() }}
      />
    </div>
  )
}
