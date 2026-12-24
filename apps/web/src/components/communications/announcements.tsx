'use client'

import { Megaphone, Pin, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState, ErrorNote, Field, Loading, Modal } from '@/components/ui'
import { call, useApi } from '@/lib/use-api'
import { formatDateTime } from '@/lib/utils'
import { AUDIENCE_LABEL, localToIso, type Announcement, type Audience } from './shared'

function windowState(a: Announcement) {
  const now = Date.now()
  if (new Date(a.publish_at).getTime() > now) return 'scheduled'
  if (a.expires_at && new Date(a.expires_at).getTime() <= now) return 'expired'
  return 'live'
}

export function AnnouncementItem({ item, onDelete }: { item: Announcement; onDelete?: (item: Announcement) => void }) {
  const state = windowState(item)
  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {item.is_pinned && <Pin className="h-3.5 w-3.5 text-gold-400" aria-label="Pinned" />}
            <h3 className="text-sm font-semibold text-ink-950">{item.title}</h3>
          </div>
          <p className="mt-1 text-xs text-ink-500">{formatDateTime(item.publish_at)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {onDelete && <Badge tone={state === 'live' ? 'green' : state === 'scheduled' ? 'amber' : 'gray'} className="capitalize">{state}</Badge>}
          {onDelete && <Badge>{AUDIENCE_LABEL[item.audience]}</Badge>}
          {item.is_public && onDelete && <Badge tone="blue">Public</Badge>}
          {onDelete && (
            <button
              onClick={() => onDelete(item)}
              aria-label={`Delete ${item.title}`}
              className="rounded-md p-1.5 text-ink-500 hover:bg-red-50 hover:text-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400/50"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
      <p className="mt-2 whitespace-pre-wrap break-words text-sm text-ink-700">{item.body}</p>
    </li>
  )
}

export function AnnouncementList({ staff, canPublish, onNotice }: { staff: boolean; canPublish: boolean; onNotice?: (text: string) => void }) {
  const { data, error, loading, reload } = useApi<Announcement[]>('/announcements', staff ? { include_expired: true } : undefined)
  const [composing, setComposing] = useState(false)
  const [target, setTarget] = useState<Announcement | null>(null)

  const remove = async () => {
    if (!target) return
    const result = await call('delete', `/announcements/${target.id}`)
    setTarget(null)
    if (result.ok) {
      onNotice?.('Announcement deleted')
      void reload()
    } else onNotice?.(result.message)
  }

  return (
    <Card>
      <CardHeader
        title="Announcements"
        action={
          canPublish && (
            <Button size="sm" onClick={() => setComposing(true)}>
              <Plus className="h-4 w-4" /> New
            </Button>
          )
        }
      />
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <div className="px-5 pb-5">
          <ErrorNote message={error} onRetry={reload} />
        </div>
      ) : !data?.length ? (
        <EmptyState icon={<Megaphone className="h-6 w-6" />} title="No announcements" />
      ) : (
        <ul className="divide-y divide-ink-100 border-t border-ink-100">
          {data.map((item) => (
            <AnnouncementItem key={item.id} item={item} onDelete={canPublish ? setTarget : undefined} />
          ))}
        </ul>
      )}
      {composing && (
        <ComposeAnnouncement
          onClose={() => setComposing(false)}
          onSaved={() => {
            setComposing(false)
            onNotice?.('Announcement published')
            void reload()
          }}
        />
      )}
      <ConfirmDialog
        open={target !== null}
        title="Delete announcement"
        confirmLabel="Delete"
        danger
        onCancel={() => setTarget(null)}
        onConfirm={remove}
      >
        <p className="text-sm text-ink-700">{target?.title}</p>
      </ConfirmDialog>
    </Card>
  )
}

function ComposeAnnouncement({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [audience, setAudience] = useState<Audience>('all')
  const [pinned, setPinned] = useState(false)
  const [isPublic, setIsPublic] = useState(false)
  const [sms, setSms] = useState(false)
  const [publishAt, setPublishAt] = useState('')
  const [expiresAt, setExpiresAt] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (publishAt && expiresAt && new Date(expiresAt) <= new Date(publishAt)) {
      setError('The end time must be after the start time.')
      return
    }
    setBusy(true)
    const result = await call('post', '/announcements', {
      title: title.trim(),
      body: body.trim(),
      audience,
      is_public: isPublic,
      is_pinned: pinned,
      publish_at: localToIso(publishAt),
      expires_at: localToIso(expiresAt),
      notify_by_sms: sms,
    })
    setBusy(false)
    if (result.ok) onSaved()
    else setError(result.message)
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="New announcement"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button write type="submit" form="announcement-form" disabled={busy || title.trim().length < 2 || body.trim().length < 2}>
            {busy ? 'Publishing…' : 'Publish'}
          </Button>
        </>
      }
    >
      <form id="announcement-form" onSubmit={submit} className="space-y-4">
        {error && <ErrorNote message={error} />}
        <Field label="Title">
          <input className="input" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} required />
        </Field>
        <Field label="Message">
          <textarea className="input min-h-28" value={body} onChange={(e) => setBody(e.target.value)} required />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Audience">
            <select className="input" value={audience} onChange={(e) => setAudience(e.target.value as Audience)}>
              {(Object.keys(AUDIENCE_LABEL) as Audience[]).map((key) => (
                <option key={key} value={key}>
                  {AUDIENCE_LABEL[key]}
                </option>
              ))}
            </select>
          </Field>
          <span />
          <Field label="Show from" optional>
            <input type="datetime-local" className="input" value={publishAt} onChange={(e) => setPublishAt(e.target.value)} />
          </Field>
          <Field label="Hide after" optional>
            <input type="datetime-local" className="input" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
          </Field>
        </div>
        <div className="space-y-2 text-sm text-ink-800">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} /> Pin to the top
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} /> Show on the public website
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={sms} onChange={(e) => setSms(e.target.checked)} /> Also send by SMS
          </label>
        </div>
      </form>
    </Modal>
  )
}
