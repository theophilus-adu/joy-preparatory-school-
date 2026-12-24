'use client'

import { CalendarDays, Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState, ErrorNote, Field, Loading, Modal } from '@/components/ui'
import { useStore } from '@/lib/store'
import { call, useApi } from '@/lib/use-api'
import { AUDIENCE_LABEL, dayLabel, EVENT_LABEL, EVENT_TONE, type Audience, type EventItem, type EventType } from './shared'

function monthKey(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
}

export function EventRows({ items, onEdit, onDelete }: { items: EventItem[]; onEdit?: (e: EventItem) => void; onDelete?: (e: EventItem) => void }) {
  const groups = useMemo(() => {
    const map = new Map<string, EventItem[]>()
    for (const item of items) {
      const key = monthKey(item.start_date)
      map.set(key, [...(map.get(key) ?? []), item])
    }
    return [...map.entries()]
  }, [items])
  return (
    <div>
      {groups.map(([month, rows]) => (
        <div key={month}>
          <p className="border-t border-ink-100 bg-ink-50 px-5 py-2 text-xs font-semibold uppercase tracking-wide text-ink-500">{month}</p>
          <ul className="divide-y divide-ink-100">
            {rows.map((row) => (
              <li key={row.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3.5">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink-950">{row.title}</p>
                  <p className="mt-0.5 text-[13px] text-ink-500">
                    {dayLabel(row.start_date, row.end_date)}
                    {row.location ? ` · ${row.location}` : ''}
                  </p>
                  {row.description && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-ink-700">{row.description}</p>}
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge tone={EVENT_TONE[row.event_type]}>{EVENT_LABEL[row.event_type]}</Badge>
                  {onEdit && (
                    <button
                      onClick={() => onEdit(row)}
                      aria-label={`Edit ${row.title}`}
                      className="rounded-md p-1.5 text-ink-500 hover:bg-ink-100 hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400/50"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                  )}
                  {onDelete && (
                    <button
                      onClick={() => onDelete(row)}
                      aria-label={`Delete ${row.title}`}
                      className="rounded-md p-1.5 text-ink-500 hover:bg-red-50 hover:text-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400/50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

export function EventList({ canPublish, onNotice }: { canPublish: boolean; onNotice?: (text: string) => void }) {
  const { data, error, loading, reload } = useApi<EventItem[]>('/events')
  const { refresh } = useStore()
  const [editing, setEditing] = useState<EventItem | 'new' | null>(null)
  const [target, setTarget] = useState<EventItem | null>(null)

  const remove = async () => {
    if (!target) return
    const result = await call('delete', `/events/${target.id}`)
    setTarget(null)
    if (result.ok) {
      onNotice?.('Event deleted')
      void reload()
      void refresh()
    } else onNotice?.(result.message)
  }

  return (
    <Card>
      <CardHeader
        title="Events"
        action={
          canPublish && (
            <Button size="sm" onClick={() => setEditing('new')}>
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
        <EmptyState icon={<CalendarDays className="h-6 w-6" />} title="No events" />
      ) : (
        <EventRows items={data} onEdit={canPublish ? setEditing : undefined} onDelete={canPublish ? setTarget : undefined} />
      )}
      {editing && (
        <EventForm
          event={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            onNotice?.('Event saved')
            void reload()
            void refresh()
          }}
        />
      )}
      <ConfirmDialog open={target !== null} title="Delete event" confirmLabel="Delete" danger onCancel={() => setTarget(null)} onConfirm={remove}>
        <p className="text-sm text-ink-700">{target?.title}</p>
      </ConfirmDialog>
    </Card>
  )
}

function EventForm({ event, onClose, onSaved }: { event: EventItem | null; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(event?.title ?? '')
  const [type, setType] = useState<EventType>(event?.event_type ?? 'other')
  const [start, setStart] = useState(event?.start_date ?? '')
  const [end, setEnd] = useState(event && event.end_date !== event.start_date ? event.end_date : '')
  const [location, setLocation] = useState(event?.location ?? '')
  const [description, setDescription] = useState(event?.description ?? '')
  const [audience, setAudience] = useState<Audience>(event?.audience ?? 'all')
  const [isPublic, setIsPublic] = useState(event?.is_public ?? true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (end && end < start) {
      setError('The end date cannot be before the start date.')
      return
    }
    setBusy(true)
    const payload = {
      title: title.trim(),
      event_type: type,
      start_date: start,
      end_date: end || null,
      location: location.trim() || null,
      description: description.trim() || null,
      audience,
      is_public: isPublic,
    }
    const result = event ? await call('put', `/events/${event.id}`, payload) : await call('post', '/events', payload)
    setBusy(false)
    if (result.ok) onSaved()
    else setError(result.message)
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={event ? 'Edit event' : 'New event'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button write type="submit" form="event-form" disabled={busy || title.trim().length < 2 || !start}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
        </>
      }
    >
      <form id="event-form" onSubmit={submit} className="space-y-4">
        {error && <ErrorNote message={error} />}
        <Field label="Title">
          <input className="input" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} required />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Type">
            <select className="input" value={type} onChange={(e) => setType(e.target.value as EventType)}>
              {(Object.keys(EVENT_LABEL) as EventType[]).map((key) => (
                <option key={key} value={key}>
                  {EVENT_LABEL[key]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Audience">
            <select className="input" value={audience} onChange={(e) => setAudience(e.target.value as Audience)}>
              {(Object.keys(AUDIENCE_LABEL) as Audience[]).map((key) => (
                <option key={key} value={key}>
                  {AUDIENCE_LABEL[key]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Starts">
            <input type="date" className="input" value={start} onChange={(e) => setStart(e.target.value)} required />
          </Field>
          <Field label="Ends" optional>
            <input type="date" className="input" value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
        {(type === 'holiday' || type === 'vacation') && <p className="text-sm text-ink-600">No school on these days, so no register is expected.</p>}
        <Field label="Location" optional>
          <input className="input" value={location} onChange={(e) => setLocation(e.target.value)} />
        </Field>
        <Field label="Details" optional>
          <textarea className="input min-h-20" value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <label className="flex items-center gap-2 text-sm text-ink-800">
          <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} /> Show on the public website
        </label>
      </form>
    </Modal>
  )
}
