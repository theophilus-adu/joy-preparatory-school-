'use client'

import { ArrowLeft, Plus, Send } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Badge, Button, Card, EmptyState, ErrorNote, Loading, Modal } from '@/components/ui'
import { call, useApi } from '@/lib/use-api'
import { cn, formatDateTime } from '@/lib/utils'
import { ROLE_WORD, timeAgo, usePolling, type ChatMessage, type Contact, type Conversation } from './shared'

const MAX = 4000

function ContactPicker({ onPick, onClose }: { onPick: (c: Contact) => void; onClose: () => void }) {
  const { data, error, loading, reload } = useApi<Contact[]>('/messages/contacts')
  const [query, setQuery] = useState('')
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    const rows = data ?? []
    return (q ? rows.filter((c) => c.name.toLowerCase().includes(q)) : rows).slice(0, 60)
  }, [data, query])
  return (
    <Modal open onClose={onClose} title="New message">
      <div className="space-y-3">
        <label className="block">
          <span className="label">Find a person</span>
          <input className="input" value={query} onChange={(e) => setQuery(e.target.value)} autoFocus />
        </label>
        {loading && !data ? (
          <Loading rows={4} />
        ) : error ? (
          <ErrorNote message={error} onRetry={reload} />
        ) : !matches.length ? (
          <p className="py-6 text-center text-sm text-ink-500">No one to message</p>
        ) : (
          <ul className="max-h-72 divide-y divide-ink-100 overflow-y-auto rounded-md border border-ink-200">
            {matches.map((c) => (
              <li key={c.id}>
                <button
                  onClick={() => onPick(c)}
                  className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm hover:bg-ink-50 focus:bg-ink-50 focus:outline-none"
                >
                  <span className="truncate font-medium text-ink-950">{c.name}</span>
                  <span className="shrink-0 text-xs text-ink-500">{ROLE_WORD[c.role] ?? c.role}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  )
}

function Thread({ other, studentId, onBack, onActivity }: { other: Contact; studentId?: number; onBack: () => void; onActivity: () => void }) {
  const { data, error, loading, reload } = useApi<ChatMessage[]>(`/messages/with/${other.id}`)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [sendError, setSendError] = useState('')
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => {
    onActivity()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.length])

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [data?.length])

  usePolling(() => void reload(), 30000)

  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    const body = text.trim()
    if (!body) return
    setBusy(true)
    setSendError('')
    const result = await call('post', '/messages', { recipient_id: other.id, body, student_id: studentId ?? null })
    setBusy(false)
    if (result.ok) {
      setText('')
      void reload()
    } else setSendError(result.message)
  }

  return (
    <div className="flex h-[70vh] min-h-[420px] flex-col">
      <div className="flex items-center gap-3 border-b border-ink-100 px-4 py-3">
        <button onClick={onBack} aria-label="Back to conversations" className="rounded-md p-1.5 text-ink-600 hover:bg-ink-100 md:hidden">
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink-950">{other.name}</p>
          <p className="text-xs text-ink-500">{ROLE_WORD[other.role] ?? other.role}</p>
        </div>
      </div>
      <div className="flex-1 space-y-2 overflow-y-auto bg-ink-50 px-4 py-4" aria-live="polite">
        {loading && !data ? (
          <Loading rows={3} />
        ) : error ? (
          <ErrorNote message={error} onRetry={reload} />
        ) : !data?.length ? (
          <p className="py-10 text-center text-sm text-ink-500">No messages yet</p>
        ) : (
          data.map((m) => {
            const mine = m.sender_id !== other.id
            return (
              <div key={m.id} className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
                <div className={cn('max-w-[82%] rounded-lg px-3 py-2 text-sm', mine ? 'bg-navy-950 text-white' : 'border border-ink-200 bg-surface text-ink-900')}>
                  <p className="whitespace-pre-wrap break-words">{m.body}</p>
                  <p className={cn('mt-1 text-[11px]', mine ? 'text-white/60' : 'text-ink-500')}>{formatDateTime(m.created_at)}</p>
                </div>
              </div>
            )
          })
        )}
        <div ref={end} />
      </div>
      <form onSubmit={send} className="border-t border-ink-100 p-3">
        {sendError && (
          <div className="mb-2">
            <ErrorNote message={sendError} />
          </div>
        )}
        <div className="flex items-end gap-2">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Message</span>
            <textarea
              className="input max-h-32 min-h-[42px] resize-none"
              rows={1}
              value={text}
              maxLength={MAX}
              placeholder="Write a message"
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) e.currentTarget.form?.requestSubmit()
              }}
            />
          </label>
          <Button type="submit" disabled={busy || !text.trim()} aria-label="Send message">
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </form>
    </div>
  )
}

export function MessagesPanel({ studentId, onUnreadChange }: { studentId?: number; onUnreadChange?: () => void }) {
  const { data, error, loading, reload } = useApi<Conversation[]>('/messages/conversations')
  const [active, setActive] = useState<Contact | null>(null)
  const [picking, setPicking] = useState(false)

  usePolling(() => void reload(), 30000)

  const refreshAll = () => {
    void reload()
    onUnreadChange?.()
  }

  return (
    <Card className="overflow-hidden">
      <div className="grid md:grid-cols-[300px_1fr]">
        <div className={cn('border-ink-100 md:border-r', active && 'hidden md:block')}>
          <div className="flex items-center justify-between px-4 py-3">
            <h2 className="text-[15px] font-semibold text-ink-950">Messages</h2>
            <Button size="sm" variant="secondary" onClick={() => setPicking(true)}>
              <Plus className="h-4 w-4" /> New
            </Button>
          </div>
          {loading && !data ? (
            <Loading />
          ) : error ? (
            <div className="px-4 pb-4">
              <ErrorNote message={error} onRetry={reload} />
            </div>
          ) : !data?.length ? (
            <EmptyState title="No conversations" />
          ) : (
            <ul className="divide-y divide-ink-100 border-t border-ink-100">
              {data.map((c) => (
                <li key={c.user_id}>
                  <button
                    onClick={() => setActive({ id: c.user_id, name: c.name, role: c.role })}
                    className={cn(
                      'flex w-full items-start justify-between gap-2 px-4 py-3 text-left hover:bg-ink-50 focus:bg-ink-50 focus:outline-none',
                      active?.id === c.user_id && 'bg-ink-50',
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-ink-950">{c.name}</span>
                      <span className="block truncate text-[13px] text-ink-500">{c.last_message}</span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span className="text-[11px] text-ink-500">{timeAgo(c.last_at)}</span>
                      {c.unread > 0 && <Badge tone="dark">{c.unread}</Badge>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className={cn(!active && 'hidden md:block')}>
          {active ? (
            <Thread key={active.id} other={active} studentId={studentId} onBack={() => setActive(null)} onActivity={refreshAll} />
          ) : (
            <div className="flex h-full min-h-[320px] items-center justify-center text-sm text-ink-500">Choose a conversation</div>
          )}
        </div>
      </div>
      {picking && (
        <ContactPicker
          onClose={() => setPicking(false)}
          onPick={(c) => {
            setActive(c)
            setPicking(false)
          }}
        />
      )}
    </Card>
  )
}
