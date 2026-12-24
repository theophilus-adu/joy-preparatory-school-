'use client'

import { BellRing, Inbox, RefreshCw } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { classIdsFor } from '@/lib/rbac'
import { useStore } from '@/lib/store'
import type { Role } from '@/lib/types'
import { Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState, ErrorNote, Field, Loading } from '@/components/ui'
import { apiClient } from '@/lib/api'
import { call, useApi, useIdempotencyKey } from '@/lib/use-api'
import { formatDateTime } from '@/lib/utils'

type Channel = 'sms' | 'whatsapp' | 'email'
type AudienceKey = 'all_parents' | 'all_staff' | 'class' | 'section' | 'boarders' | 'defaulters' | 'custom'

interface ClassRow {
  id: number
  name: string
}
interface SectionRow {
  id: number
  class_id: number
  full_name: string
}
interface BulkResult {
  bulk_message_id: number
  queued: number
  skipped_invalid: number
}
interface BulkStatus {
  id: number
  recipient_count: number
  delivery: Record<string, number>
}
interface OutboxRow {
  id: number
  channel: Channel
  recipient: string
  category: string | null
  status: 'queued' | 'sent' | 'failed'
  attempts: number
  error: string | null
  body: string
  created_at: string
}

const CHANNELS: { key: Channel; label: string }[] = [
  { key: 'sms', label: 'SMS' },
  { key: 'whatsapp', label: 'WhatsApp' },
  { key: 'email', label: 'Email' },
]

const AUDIENCE_LABEL: Record<AudienceKey, string> = {
  all_parents: 'All parents',
  all_staff: 'All staff',
  class: 'A class',
  section: 'A class section',
  boarders: 'Boarders’ parents',
  defaulters: 'Parents with unpaid fees',
  custom: 'Specific numbers or emails',
}

function audiencesFor(role: Role): AudienceKey[] {
  if (role === 'teacher') return ['section']
  if (role === 'headteacher') return ['all_parents', 'all_staff', 'class', 'section', 'boarders', 'custom']
  return ['all_parents', 'all_staff', 'class', 'section', 'boarders', 'defaulters', 'custom']
}

interface SmsStatus {
  provider: 'vynfy' | 'vynfy_sandbox' | 'gateway' | 'none'
  ready: boolean
  balance: number | null
  problem: string | null
  channels?: Record<Channel, boolean>
}

const SMS_LIMIT = 650

let smsCheck: { at: number; result: Promise<SmsStatus | null> } | null = null

function useSmsStatus() {
  const [status, setStatus] = useState<SmsStatus | null | undefined>(undefined)
  useEffect(() => {
    if (!smsCheck || Date.now() - smsCheck.at > 60_000) {
      smsCheck = {
        at: Date.now(),
        result: apiClient.get<SmsStatus>('/communications/sms-status').then(
          (r) => r.data,
          () => null,
        ),
      }
    }
    let live = true
    void smsCheck.result.then((value) => {
      if (live) setStatus(value)
    })
    return () => {
      live = false
    }
  }, [])
  return status
}

export function ProviderBadge() {
  const data = useSmsStatus()
  if (data === undefined) return null
  if (data === null) return <Badge tone="amber">SMS status unknown</Badge>
  if (!data.ready) return <Badge tone="red">SMS not sending</Badge>
  const credits = data.balance === null ? '' : ` · ${Math.floor(data.balance).toLocaleString()} credits`
  const test = data.provider === 'vynfy_sandbox'
  return (
    <Badge tone={test ? 'amber' : 'green'}>
      {test ? 'SMS test mode' : 'SMS ready'}
      {credits}
    </Badge>
  )
}

function SmsProblem() {
  const { user } = useStore()
  const data = useSmsStatus()
  const management = user?.role === 'proprietor' || user?.role === 'headteacher'
  if (!data || data.ready || !data.problem) return null
  return <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{management ? data.problem : 'Text messages are not going out right now. Please tell the Headteacher.'} Messages will wait and go out once this is fixed.</p>
}

const STATUS_TONE = { queued: 'amber', sent: 'green', failed: 'red' } as const

export function BulkComposer({ role, onNotice }: { role: Role; onNotice: (text: string) => void }) {
  const audiences = audiencesFor(role)
  const classes = useApi<ClassRow[]>('/setup/classes')
  const allSections = useApi<SectionRow[]>('/setup/sections')
  const { user, data: school } = useStore()
  const sections = useMemo(() => {
    if (role !== 'teacher') return allSections.data
    const mine = classIdsFor(user, school)
    return allSections.data?.filter((s) => mine.has(String(s.class_id))) ?? null
  }, [allSections.data, role, user, school])
  const sending = useSmsStatus()
  const channels = CHANNELS.filter((c) => c.key === 'sms' || (sending !== undefined && sending?.channels?.[c.key] !== false))
  const key = useIdempotencyKey()
  const [chosen, setChannel] = useState<Channel>('sms')
  const channel = channels.some((c) => c.key === chosen) ? chosen : 'sms'
  const [audience, setAudience] = useState<AudienceKey>(audiences[0])
  const [classId, setClassId] = useState('')
  const [sectionId, setSectionId] = useState('')
  const [recipients, setRecipients] = useState('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<BulkResult | null>(null)
  const status = useApi<BulkStatus>(result ? `/communications/bulk/${result.bulk_message_id}` : null)

  const parsed = useMemo(
    () => [...new Set(recipients.split(/[\s,;]+/).map((r) => r.trim()).filter(Boolean))],
    [recipients],
  )

  const limit = channel === 'sms' ? SMS_LIMIT : 1000

  const missing =
    body.trim().length < 3 ||
    body.length > limit ||
    (audience === 'class' && !classId) ||
    (audience === 'section' && !sectionId) ||
    (audience === 'custom' && parsed.length === 0)

  const targetLabel = () => {
    if (audience === 'class') return classes.data?.find((c) => String(c.id) === classId)?.name ?? ''
    if (audience === 'section') return sections?.find((s) => String(s.id) === sectionId)?.full_name ?? ''
    if (audience === 'custom') return `${parsed.length} recipient${parsed.length === 1 ? '' : 's'}`
    return AUDIENCE_LABEL[audience]
  }

  const send = async () => {
    setBusy(true)
    setError('')
    const response = await call<BulkResult>('post', '/communications/bulk', {
      channel,
      audience,
      subject: channel === 'email' && subject.trim() ? subject.trim() : null,
      body: body.trim(),
      class_id: audience === 'class' ? Number(classId) : null,
      section_id: audience === 'section' ? Number(sectionId) : null,
      recipients: audience === 'custom' ? parsed : [],
    }, key)
    setBusy(false)
    setConfirming(false)
    if (response.ok) {
      setResult(response.data)
      setBody('')
      onNotice(`${response.data.queued} message${response.data.queued === 1 ? '' : 's'} queued`)
    } else setError(response.message)
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader title="Send a message" action={<ProviderBadge />} />
        <form
          className="space-y-4 px-5 pb-5"
          onSubmit={(e) => {
            e.preventDefault()
            setError('')
            setConfirming(true)
          }}
        >
          {error && <ErrorNote message={error} />}
          {channel === 'sms' && <SmsProblem />}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Channel">
              <select className="input" value={channel} onChange={(e) => setChannel(e.target.value as Channel)}>
                {channels.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Send to">
              <select className="input" value={audience} onChange={(e) => setAudience(e.target.value as AudienceKey)}>
                {audiences.map((a) => (
                  <option key={a} value={a}>
                    {AUDIENCE_LABEL[a]}
                  </option>
                ))}
              </select>
            </Field>
            {audience === 'class' && (
              <Field label="Class">
                <select className="input" value={classId} onChange={(e) => setClassId(e.target.value)} required>
                  <option value="">Choose a class…</option>
                  {classes.data?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            {audience === 'section' && (
              <Field label="Section">
                <select className="input" value={sectionId} onChange={(e) => setSectionId(e.target.value)} required>
                  <option value="">Choose a section…</option>
                  {sections?.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
          </div>
          {audience === 'custom' && (
            <Field label={channel === 'email' ? 'Email addresses' : 'Phone numbers'} hint={`${parsed.length} entered`}>
              <textarea className="input min-h-20" value={recipients} onChange={(e) => setRecipients(e.target.value)} required />
            </Field>
          )}
          {channel === 'email' && (
            <Field label="Subject" optional>
              <input className="input" value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} />
            </Field>
          )}
          <Field label="Message" hint={`${body.length} / ${limit}`}>
            <textarea className="input min-h-28" value={body} maxLength={limit} onChange={(e) => setBody(e.target.value)} required />
          </Field>
          <Button type="submit" disabled={missing}>
            Review and send
          </Button>
        </form>
        <ConfirmDialog
          open={confirming}
          title="Send this message?"
          confirmLabel={busy ? 'Sending…' : 'Send'}
          onCancel={() => setConfirming(false)}
          onConfirm={send}
        >
          <div className="space-y-2 text-sm">
            <p className="text-ink-700">
              <span className="font-semibold text-ink-950">{CHANNELS.find((c) => c.key === channel)?.label}</span> to{' '}
              <span className="font-semibold text-ink-950">{targetLabel()}</span>
            </p>
            <p className="whitespace-pre-wrap break-words rounded-md border border-ink-200 bg-ink-50 p-3 text-ink-800">{body.trim()}</p>
          </div>
        </ConfirmDialog>
      </Card>

      {result && (
        <Card>
          <CardHeader
            title="Last send"
            action={
              <Button size="sm" variant="secondary" onClick={() => void status.reload()}>
                <RefreshCw className="h-4 w-4" /> Refresh
              </Button>
            }
          />
          <dl className="grid grid-cols-2 gap-3 px-5 pb-5 sm:grid-cols-4">
            {[
              ['Queued', result.queued],
              ['Skipped', result.skipped_invalid],
              ['Sent', status.data?.delivery.sent ?? 0],
              ['Failed', status.data?.delivery.failed ?? 0],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-lg border border-ink-200 px-3 py-2">
                <dt className="text-xs text-ink-500">{label}</dt>
                <dd className="text-lg font-semibold tabular-nums text-ink-950">{value}</dd>
              </div>
            ))}
          </dl>
        </Card>
      )}
    </div>
  )
}

export function ReminderCard({ onNotice }: { onNotice: (text: string) => void }) {
  const key = useIdempotencyKey()
  const [overdueOnly, setOverdueOnly] = useState(true)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [summary, setSummary] = useState<{ students_reminded: number; skipped_recently_reminded: number } | null>(null)

  const run = async () => {
    setBusy(true)
    setError('')
    const result = await call<{ students_reminded: number; skipped_recently_reminded: number }>('post', '/fees/reminders', { overdue_only: overdueOnly }, key)
    setBusy(false)
    setConfirming(false)
    if (result.ok) {
      setSummary(result.data)
      onNotice(`${result.data.students_reminded} families reminded`)
    } else setError(result.message)
  }

  return (
    <Card>
      <CardHeader title="Fee reminders" action={<ProviderBadge />} />
      <div className="space-y-4 px-5 pb-5">
        {error && <ErrorNote message={error} />}
        <SmsProblem />
        <label className="flex items-center gap-2 text-sm text-ink-800">
          <input type="checkbox" checked={overdueOnly} onChange={(e) => setOverdueOnly(e.target.checked)} /> Overdue balances only
        </label>
        <Button onClick={() => setConfirming(true)}>
          <BellRing className="h-4 w-4" /> Send reminders to defaulters
        </Button>
        {summary && (
          <p className="text-sm text-ink-700">
            <span className="font-semibold text-ink-950">{summary.students_reminded}</span> reminded ·{' '}
            <span className="font-semibold text-ink-950">{summary.skipped_recently_reminded}</span> skipped (reminded recently)
          </p>
        )}
      </div>
      <ConfirmDialog
        open={confirming}
        title="Send fee reminders?"
        confirmLabel={busy ? 'Sending…' : 'Send'}
        onCancel={() => setConfirming(false)}
        onConfirm={run}
      >
        <p className="text-sm text-ink-700">{overdueOnly ? 'Families with overdue balances' : 'Every family with an unpaid balance'} will receive an SMS.</p>
      </ConfirmDialog>
    </Card>
  )
}

export function OutboxPanel({ onNotice }: { onNotice: (text: string) => void }) {
  const [status, setStatus] = useState<'' | OutboxRow['status']>('')
  const [offset, setOffset] = useState(0)
  const limit = 25
  const { data, error, loading, reload } = useApi<{ items: OutboxRow[]; total: number }>('/communications/outbox', { status, limit, offset })
  const [busy, setBusy] = useState(false)

  const dispatch = async () => {
    setBusy(true)
    const result = await call<Record<string, number>>('post', '/communications/dispatch')
    setBusy(false)
    if (result.ok) {
      const sent = result.data.sent ?? 0
      const failed = result.data.failed ?? 0
      const held = result.data.held ?? 0
      onNotice(`Dispatched: ${sent} sent, ${failed} failed${held ? `, ${held} waiting (SMS paused)` : ''}`)
      void reload()
    } else onNotice(result.message)
  }

  const retry = async (id: number) => {
    const result = await call('post', `/communications/outbox/${id}/retry`)
    if (result.ok) {
      onNotice('Queued for retry')
      void reload()
    } else onNotice(result.message)
  }

  return (
    <Card>
      <CardHeader
        title="Outbox"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <label>
              <span className="sr-only">Status</span>
              <select className="input py-1.5" value={status} onChange={(e) => { setStatus(e.target.value as '' | OutboxRow['status']); setOffset(0) }}>
                <option value="">All</option>
                <option value="queued">Queued</option>
                <option value="sent">Sent</option>
                <option value="failed">Failed</option>
              </select>
            </label>
            <Button size="sm" write onClick={dispatch} disabled={busy}>
              {busy ? 'Dispatching…' : 'Dispatch now'}
            </Button>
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
        <EmptyState icon={<Inbox className="h-6 w-6" />} title="Outbox is empty" />
      ) : (
        <>
          <div className="overflow-x-auto border-t border-ink-100">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-ink-100">
                  <th className="th">Recipient</th>
                  <th className="th">Channel</th>
                  <th className="th">Status</th>
                  <th className="th">Created</th>
                  <th className="th" />
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {data.items.map((row) => (
                  <tr key={row.id}>
                    <td className="td">{row.recipient}</td>
                    <td className="td uppercase">{row.channel}</td>
                    <td className="td">
                      <Badge tone={STATUS_TONE[row.status]} className="capitalize">{row.status}</Badge>
                      {row.error && <span className="ml-2 text-xs text-red-700">{row.error.slice(0, 60)}</span>}
                    </td>
                    <td className="td">{formatDateTime(row.created_at)}</td>
                    <td className="td text-right">
                      {row.status === 'failed' && (
                        <Button size="sm" variant="secondary" write onClick={() => retry(row.id)}>
                          Retry
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
    </Card>
  )
}
