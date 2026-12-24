'use client'

import { MessageSquare } from 'lucide-react'
import { useState } from 'react'
import { Badge, Button, Card, CardHeader, EmptyState, ErrorNote, Field, Loading, Modal } from '@/components/ui'
import { call, useApi } from '@/lib/use-api'
import { formatDateTime } from '@/lib/utils'
import type { MyComplaint } from './shared'

type Status = MyComplaint['status']
const STATUS_TONE: Record<Status, 'amber' | 'blue' | 'green'> = { open: 'amber', reviewing: 'blue', resolved: 'green' }
const STATUS_LABEL: Record<Status, string> = { open: 'Open', reviewing: 'Reviewing', resolved: 'Resolved' }

interface InboxItem extends MyComplaint {
  from: { name: string; phone: string | null }
}

interface Inbox {
  items: InboxItem[]
  total: number
  limit: number
  offset: number
}

export function ComplaintForm({ onSent }: { onSent: () => void }) {
  const [kind, setKind] = useState<'complaint' | 'suggestion'>('complaint')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    const result = await call('post', '/complaints', { kind, subject: subject.trim(), body: body.trim() })
    setBusy(false)
    if (result.ok) {
      setSubject('')
      setBody('')
      onSent()
    } else setError(result.message)
  }

  return (
    <Card>
      <CardHeader title="Send feedback" />
      <form onSubmit={submit} className="space-y-4 px-5 pb-5">
        {error && <ErrorNote message={error} />}
        <Field label="Type">
          <select className="input" value={kind} onChange={(e) => setKind(e.target.value as 'complaint' | 'suggestion')}>
            <option value="complaint">Complaint</option>
            <option value="suggestion">Suggestion</option>
          </select>
        </Field>
        <Field label="Subject">
          <input className="input" value={subject} minLength={3} maxLength={200} onChange={(e) => setSubject(e.target.value)} required />
        </Field>
        <Field label="Details">
          <textarea className="input min-h-28" value={body} minLength={5} maxLength={4000} onChange={(e) => setBody(e.target.value)} required />
        </Field>
        <Button write type="submit" disabled={busy || subject.trim().length < 3 || body.trim().length < 5}>
          {busy ? 'Sending…' : 'Send'}
        </Button>
      </form>
    </Card>
  )
}

export function MyComplaints({ refreshKey = 0 }: { refreshKey?: number }) {
  const { data, error, loading, reload } = useApi<MyComplaint[]>('/complaints/mine', { k: refreshKey })
  return (
    <Card>
      <CardHeader title="Your feedback" />
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <div className="px-5 pb-5">
          <ErrorNote message={error} onRetry={reload} />
        </div>
      ) : !data?.length ? (
        <EmptyState icon={<MessageSquare className="h-6 w-6" />} title="Nothing sent yet" />
      ) : (
        <ul className="divide-y divide-ink-100 border-t border-ink-100">
          {data.map((c) => (
            <li key={c.id} className="px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-ink-950">{c.subject}</p>
                <Badge tone={STATUS_TONE[c.status]}>{STATUS_LABEL[c.status]}</Badge>
              </div>
              <p className="mt-0.5 text-xs text-ink-500">{formatDateTime(c.created_at)}</p>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm text-ink-700">{c.body}</p>
              {c.response && (
                <div className="mt-3 rounded-md border-l-2 border-gold-400 bg-ink-50 px-3 py-2">
                  <p className="text-xs font-semibold text-ink-500">School reply</p>
                  <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-ink-800">{c.response}</p>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

export function ComplaintInbox({ onNotice }: { onNotice: (text: string) => void }) {
  const [status, setStatus] = useState<'' | Status>('')
  const [kind, setKind] = useState<'' | 'complaint' | 'suggestion'>('')
  const [offset, setOffset] = useState(0)
  const limit = 20
  const { data, error, loading, reload } = useApi<Inbox>('/complaints', { status, kind, limit, offset })
  const [target, setTarget] = useState<InboxItem | null>(null)

  return (
    <Card>
      <CardHeader
        title="Inbox"
        action={
          <div className="flex flex-wrap gap-2">
            <label>
              <span className="sr-only">Status</span>
              <select className="input py-1.5" value={status} onChange={(e) => { setStatus(e.target.value as '' | Status); setOffset(0) }}>
                <option value="">All statuses</option>
                <option value="open">Open</option>
                <option value="reviewing">Reviewing</option>
                <option value="resolved">Resolved</option>
              </select>
            </label>
            <label>
              <span className="sr-only">Type</span>
              <select className="input py-1.5" value={kind} onChange={(e) => { setKind(e.target.value as '' | 'complaint' | 'suggestion'); setOffset(0) }}>
                <option value="">All types</option>
                <option value="complaint">Complaints</option>
                <option value="suggestion">Suggestions</option>
              </select>
            </label>
          </div>
        }
      />
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <div className="px-5 pb-5">
          <ErrorNote message={error} onRetry={reload} />
        </div>
      ) : !data?.items.length ? (
        <EmptyState icon={<MessageSquare className="h-6 w-6" />} title="Nothing here" />
      ) : (
        <>
          <ul className="divide-y divide-ink-100 border-t border-ink-100">
            {data.items.map((c) => (
              <li key={c.id} className="px-5 py-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink-950">{c.subject}</p>
                    <p className="mt-0.5 text-xs text-ink-500">
                      {c.from.name}
                      {c.from.phone ? ` · ${c.from.phone}` : ''} · {formatDateTime(c.created_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge>{c.kind === 'complaint' ? 'Complaint' : 'Suggestion'}</Badge>
                    <Badge tone={STATUS_TONE[c.status]}>{STATUS_LABEL[c.status]}</Badge>
                  </div>
                </div>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm text-ink-700">{c.body}</p>
                {c.response && <p className="mt-2 whitespace-pre-wrap break-words border-l-2 border-gold-400 pl-3 text-sm text-ink-800">{c.response}</p>}
                <Button className="mt-3" size="sm" variant="secondary" onClick={() => setTarget(c)}>
                  Respond
                </Button>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between border-t border-ink-100 px-5 py-3 text-sm text-ink-600">
            <span>
              {offset + 1}–{Math.min(offset + limit, data.total)} of {data.total}
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - limit))}>
                Previous
              </Button>
              <Button size="sm" variant="secondary" disabled={offset + limit >= data.total} onClick={() => setOffset(offset + limit)}>
                Next
              </Button>
            </div>
          </div>
        </>
      )}
      {target && (
        <RespondDialog
          item={target}
          onClose={() => setTarget(null)}
          onSaved={() => {
            setTarget(null)
            onNotice('Response saved')
            void reload()
          }}
        />
      )}
    </Card>
  )
}

function RespondDialog({ item, onClose, onSaved }: { item: InboxItem; onClose: () => void; onSaved: () => void }) {
  const [status, setStatus] = useState<Status>(item.status === 'open' ? 'reviewing' : item.status)
  const [response, setResponse] = useState(item.response ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    const result = await call('post', `/complaints/${item.id}/respond`, { status, response: response.trim() || null })
    setBusy(false)
    if (result.ok) onSaved()
    else setError(result.message)
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={item.subject}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button write type="submit" form="respond-form" disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
        </>
      }
    >
      <form id="respond-form" onSubmit={submit} className="space-y-4">
        {error && <ErrorNote message={error} />}
        <p className="whitespace-pre-wrap break-words text-sm text-ink-700">{item.body}</p>
        <Field label="Status">
          <select className="input" value={status} onChange={(e) => setStatus(e.target.value as Status)}>
            <option value="open">Open</option>
            <option value="reviewing">Reviewing</option>
            <option value="resolved">Resolved</option>
          </select>
        </Field>
        <Field label="Reply" optional>
          <textarea className="input min-h-24" value={response} maxLength={4000} onChange={(e) => setResponse(e.target.value)} />
        </Field>
      </form>
    </Modal>
  )
}
