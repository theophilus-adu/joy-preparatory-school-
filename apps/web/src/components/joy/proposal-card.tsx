'use client'

import { AlertTriangle, Check, Loader2 } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { EVENT_KINDS, type EventKind, type MarkRow, type Proposal, type RegisterRow } from '@/lib/joy/tools'
import type { AttendanceStatus } from '@/lib/types'
import { cn, formatDate, isComplete, round1, scoreTotal } from '@/lib/utils'

const STATUS_LABEL: Record<AttendanceStatus, string> = { present: 'Present', absent: 'Absent', late: 'Late' }
const STATUS_TONE: Record<AttendanceStatus, string> = {
  present: 'bg-emerald-600 text-white',
  absent: 'bg-red-600 text-white',
  late: 'bg-amber-500 text-white',
}

const LEAVE_LABEL: Record<string, string> = {
  annual: 'Annual',
  sick: 'Sick',
  maternity: 'Maternity',
  paternity: 'Paternity',
  study: 'Study',
  compassionate: 'Compassionate',
  unpaid: 'Unpaid',
}

const EVENT_LABEL: Record<EventKind, string> = {
  pta: 'PTA meeting',
  vacation: 'Vacation',
  sports: 'Sports',
  exam: 'Exams',
  holiday: 'Holiday',
  other: 'Other',
}

const field =
  'w-full rounded-lg border border-ink-200 bg-paper px-2.5 py-1.5 text-base text-ink-950 focus:border-gold-400 focus:outline-none focus:ring-2 focus:ring-gold-400/20 disabled:opacity-60 sm:text-[13px]'

export function ProposalCard({
  proposal,
  onChange,
  onSave,
  onCancel,
}: {
  proposal: Proposal
  onChange: (patch: Partial<Proposal>) => void
  onSave: () => void
  onCancel: () => void
}) {
  const locked = proposal.state !== 'open' && proposal.state !== 'failed'
  const { title, place, saveLabel, doneLabel = 'Saved' } = heading(proposal)
  return (
    <div
      className={cn(
        'overflow-hidden rounded-2xl border bg-surface shadow-card',
        proposal.state === 'saved' ? 'border-emerald-300 dark:border-emerald-500/40' : proposal.state === 'cancelled' ? 'border-ink-200 opacity-70' : 'border-gold-300',
      )}
    >
      <div className="flex items-start justify-between gap-2 border-b border-ink-100 px-3.5 py-2.5">
        <div className="min-w-0">
          <p className="text-[13.5px] font-semibold text-ink-950">{title}</p>
          <p className="truncate text-[12px] text-ink-500">{place}</p>
        </div>
        <StateBadge state={proposal.state} />
      </div>

      <div className="px-3.5 py-3">
        {proposal.kind === 'register' && <RegisterBody rows={proposal.rows} disabled={locked} onRows={(rows) => onChange({ rows } as Partial<Proposal>)} />}
        {proposal.kind === 'register' && proposal.alreadyMarked > 0 && (
          <Warning>{proposal.alreadyMarked} pupils were already marked for this day. Saving replaces those marks.</Warning>
        )}
        {proposal.kind === 'marks' && (
          <MarksBody
            rows={proposal.rows}
            classMax={proposal.classMax}
            examMax={proposal.examMax}
            disabled={locked}
            onRows={(rows) => onChange({ rows } as Partial<Proposal>)}
          />
        )}
        {proposal.kind === 'remark' && (
          <div className="space-y-2">
            {(['conduct', 'attitude', 'interest'] as const).map((key) => (
              <label key={key} className="block text-[12px] font-medium capitalize text-ink-600">
                {key}
                <input className={cn(field, 'mt-1')} value={proposal[key]} disabled={locked} onChange={(e) => onChange({ [key]: e.target.value } as Partial<Proposal>)} />
              </label>
            ))}
            <label className="block text-[12px] font-medium text-ink-600">
              Comment
              <textarea className={cn(field, 'mt-1 min-h-[72px]')} value={proposal.comment} disabled={locked} onChange={(e) => onChange({ comment: e.target.value } as Partial<Proposal>)} />
            </label>
          </div>
        )}
        {proposal.kind === 'headRemark' && (
          <label className="block text-[12px] font-medium text-ink-600">
            Remark
            <textarea className={cn(field, 'mt-1 min-h-[72px]')} maxLength={500} value={proposal.comment} disabled={locked} onChange={(e) => onChange({ comment: e.target.value } as Partial<Proposal>)} />
          </label>
        )}
        {proposal.kind === 'discipline' && (
          <div className="space-y-2">
            <label className="block text-[12px] font-medium text-ink-600">
              What happened
              <textarea className={cn(field, 'mt-1 min-h-[60px]')} value={proposal.incident} disabled={locked} onChange={(e) => onChange({ incident: e.target.value } as Partial<Proposal>)} />
            </label>
            <label className="block text-[12px] font-medium text-ink-600">
              Action taken
              <input className={cn(field, 'mt-1')} value={proposal.action} disabled={locked} onChange={(e) => onChange({ action: e.target.value } as Partial<Proposal>)} />
            </label>
          </div>
        )}
        {proposal.kind === 'leave' && (
          <div className="grid grid-cols-2 gap-2">
            <label className="col-span-2 block text-[12px] font-medium text-ink-600">
              Type
              <select className={cn(field, 'mt-1')} value={proposal.leaveType} disabled={locked} onChange={(e) => onChange({ leaveType: e.target.value } as Partial<Proposal>)}>
                {Object.entries(LEAVE_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-[12px] font-medium text-ink-600">
              From
              <input type="date" className={cn(field, 'mt-1')} value={proposal.start} disabled={locked} onChange={(e) => onChange({ start: e.target.value } as Partial<Proposal>)} />
            </label>
            <label className="block text-[12px] font-medium text-ink-600">
              To
              <input type="date" className={cn(field, 'mt-1')} value={proposal.end} disabled={locked} onChange={(e) => onChange({ end: e.target.value } as Partial<Proposal>)} />
            </label>
            <label className="col-span-2 block text-[12px] font-medium text-ink-600">
              Reason
              <input className={cn(field, 'mt-1')} value={proposal.reason} disabled={locked} onChange={(e) => onChange({ reason: e.target.value } as Partial<Proposal>)} />
            </label>
          </div>
        )}
        {proposal.kind === 'announcement' && (
          <div className="space-y-2">
            <label className="block text-[12px] font-medium text-ink-600">
              Title
              <input className={cn(field, 'mt-1')} value={proposal.title} disabled={locked} onChange={(e) => onChange({ title: e.target.value } as Partial<Proposal>)} />
            </label>
            <label className="block text-[12px] font-medium text-ink-600">
              Message
              <textarea className={cn(field, 'mt-1 min-h-[90px]')} value={proposal.body} disabled={locked} onChange={(e) => onChange({ body: e.target.value } as Partial<Proposal>)} />
            </label>
            <div className="flex items-center justify-between gap-2">
              <label className="flex-1 text-[12px] font-medium text-ink-600">
                Who sees it
                <select
                  className={cn(field, 'mt-1')}
                  value={proposal.audience}
                  disabled={locked}
                  onChange={(e) => onChange({ audience: e.target.value as 'all' } as Partial<Proposal>)}
                >
                  <option value="all">Everyone</option>
                  <option value="parents">Parents</option>
                  <option value="staff">Staff</option>
                  <option value="students">Pupils</option>
                </select>
              </label>
              <label className="mt-5 flex items-center gap-2 text-[12.5px] text-ink-700">
                <input type="checkbox" checked={proposal.sms} disabled={locked} onChange={(e) => onChange({ sms: e.target.checked } as Partial<Proposal>)} />
                Also SMS
              </label>
            </div>
          </div>
        )}

        {proposal.kind === 'message' && (
          <label className="block text-[12px] font-medium text-ink-600">
            Message
            <textarea className={cn(field, 'mt-1 min-h-[110px]')} value={proposal.body} maxLength={4000} disabled={locked} onChange={(e) => onChange({ body: e.target.value } as Partial<Proposal>)} />
          </label>
        )}
        {proposal.kind === 'complaint' && (
          <div className="space-y-2">
            <label className="block text-[12px] font-medium text-ink-600">
              Type
              <select
                className={cn(field, 'mt-1')}
                value={proposal.complaintKind}
                disabled={locked}
                onChange={(e) => onChange({ complaintKind: e.target.value as 'complaint' } as Partial<Proposal>)}
              >
                <option value="complaint">Complaint</option>
                <option value="suggestion">Suggestion</option>
              </select>
            </label>
            <label className="block text-[12px] font-medium text-ink-600">
              Heading
              <input className={cn(field, 'mt-1')} value={proposal.subject} maxLength={200} disabled={locked} onChange={(e) => onChange({ subject: e.target.value } as Partial<Proposal>)} />
            </label>
            <label className="block text-[12px] font-medium text-ink-600">
              Details
              <textarea className={cn(field, 'mt-1 min-h-[90px]')} value={proposal.body} maxLength={4000} disabled={locked} onChange={(e) => onChange({ body: e.target.value } as Partial<Proposal>)} />
            </label>
          </div>
        )}
        {proposal.kind === 'event' && (
          <div className="grid grid-cols-2 gap-2">
            <label className="col-span-2 block text-[12px] font-medium text-ink-600">
              Title
              <input className={cn(field, 'mt-1')} value={proposal.title} maxLength={200} disabled={locked} onChange={(e) => onChange({ title: e.target.value } as Partial<Proposal>)} />
            </label>
            <label className="block text-[12px] font-medium text-ink-600">
              Type
              <select className={cn(field, 'mt-1')} value={proposal.eventType} disabled={locked} onChange={(e) => onChange({ eventType: e.target.value as EventKind } as Partial<Proposal>)}>
                {EVENT_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {EVENT_LABEL[k]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-[12px] font-medium text-ink-600">
              Who sees it
              <select className={cn(field, 'mt-1')} value={proposal.audience} disabled={locked} onChange={(e) => onChange({ audience: e.target.value as 'all' } as Partial<Proposal>)}>
                <option value="all">Everyone</option>
                <option value="parents">Parents</option>
                <option value="staff">Staff</option>
                <option value="students">Pupils</option>
              </select>
            </label>
            <label className="block text-[12px] font-medium text-ink-600">
              From
              <input type="date" className={cn(field, 'mt-1')} value={proposal.start} disabled={locked} onChange={(e) => onChange({ start: e.target.value } as Partial<Proposal>)} />
            </label>
            <label className="block text-[12px] font-medium text-ink-600">
              To
              <input type="date" className={cn(field, 'mt-1')} value={proposal.end} disabled={locked} onChange={(e) => onChange({ end: e.target.value } as Partial<Proposal>)} />
            </label>
            <label className="col-span-2 block text-[12px] font-medium text-ink-600">
              Place
              <input className={cn(field, 'mt-1')} value={proposal.location} maxLength={200} disabled={locked} onChange={(e) => onChange({ location: e.target.value } as Partial<Proposal>)} />
            </label>
            <label className="col-span-2 block text-[12px] font-medium text-ink-600">
              Details
              <textarea className={cn(field, 'mt-1 min-h-[60px]')} value={proposal.description} maxLength={4000} disabled={locked} onChange={(e) => onChange({ description: e.target.value } as Partial<Proposal>)} />
            </label>
          </div>
        )}

        {'problems' in proposal && proposal.problems.length > 0 && (
          <Warning>
            Joy could not use: {proposal.problems.join('; ')}
          </Warning>
        )}
        {proposal.state === 'failed' && proposal.error && <Warning>{proposal.error}</Warning>}
      </div>

      {proposal.state === 'saved' ? (
        <div className="flex items-center justify-between border-t border-ink-100 bg-emerald-50 px-3.5 py-2 text-[12.5px] text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">
          <span className="flex items-center gap-1.5">
            <Check className="h-3.5 w-3.5" /> {doneLabel}
          </span>
          <Link href={pageFor(proposal)} className="font-medium underline-offset-2 hover:underline">
            Open the page
          </Link>
        </div>
      ) : proposal.state === 'cancelled' ? (
        <p className="border-t border-ink-100 px-3.5 py-2 text-[12.5px] text-ink-500">Cancelled. Nothing was saved.</p>
      ) : (
        <div className="flex justify-end gap-2 border-t border-ink-100 px-3.5 py-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={proposal.state === 'saving'}
            className="rounded-xl px-3 py-2 text-[13px] font-semibold text-ink-600 transition-colors hover:bg-ink-100 hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 disabled:opacity-40"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={proposal.state === 'saving' || !valid(proposal)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-navy-950 px-3.5 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-navy-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 disabled:opacity-40"
          >
            {proposal.state === 'saving' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {saveLabel}
          </button>
        </div>
      )}
    </div>
  )
}

function heading(p: Proposal): { title: string; place: string; saveLabel: string; doneLabel?: string } {
  switch (p.kind) {
    case 'register':
      return { title: `Register · ${p.className}`, place: formatDate(p.date), saveLabel: 'Save register' }
    case 'marks':
      return { title: `${p.subjectName} marks · ${p.className}`, place: `${p.term} · class score out of ${p.classMax}, exam out of ${p.examMax}`, saveLabel: 'Save marks' }
    case 'remark':
      return { title: `Class teacher’s remark · ${p.name}`, place: p.term, saveLabel: 'Save remark' }
    case 'headRemark':
      return { title: `Headteacher’s remark · ${p.name}`, place: p.term, saveLabel: 'Save remark' }
    case 'discipline':
      return { title: `Discipline note · ${p.name}`, place: formatDate(p.date), saveLabel: 'Save note' }
    case 'leave':
      return { title: 'Leave request', place: 'Goes to the headteacher for a decision', saveLabel: 'Send request', doneLabel: 'Sent' }
    case 'announcement':
      return { title: 'Announcement', place: 'Published to the portal when you tap Publish', saveLabel: 'Publish', doneLabel: 'Published' }
    case 'message':
      return { title: `Message to ${p.recipientName}`, place: p.recipientRole, saveLabel: 'Send', doneLabel: 'Sent' }
    case 'complaint':
      return { title: p.complaintKind === 'suggestion' ? 'Suggestion' : 'Complaint', place: 'Goes to the school management', saveLabel: 'Send', doneLabel: 'Sent' }
    case 'event':
      return { title: 'School event', place: 'Added to the calendar when you tap Publish', saveLabel: 'Publish', doneLabel: 'Published' }
  }
}

function pageFor(p: Proposal) {
  switch (p.kind) {
    case 'register':
      return '/attendance'
    case 'marks':
      return '/grades'
    case 'headRemark':
      return `/results/report/${p.studentId}?term=${encodeURIComponent(p.term)}`
    case 'remark':
    case 'discipline':
      return `/students/${p.studentId}`
    case 'leave':
      return '/hr'
    case 'announcement':
      return '/communications?tab=announcements'
    case 'message':
      return '/communications?tab=messages'
    case 'complaint':
      return '/communications?tab=complaints'
    case 'event':
      return '/communications?tab=events'
  }
}

const fits = (n: number | null, max: number) => n === null || (n >= 0 && n <= max && round1(n) === n)

function valid(p: Proposal) {
  switch (p.kind) {
    case 'register':
      return p.rows.length > 0
    case 'marks':
      return p.rows.length > 0 && p.rows.every((r) => (r.classScore !== null || r.examScore !== null) && fits(r.classScore, p.classMax) && fits(r.examScore, p.examMax))
    case 'remark':
    case 'headRemark':
      return p.comment.trim().length >= 2
    case 'discipline':
      return p.incident.trim().length >= 3 && p.action.trim().length >= 2
    case 'leave':
      return !!p.start && !!p.end && p.end >= p.start
    case 'announcement':
      return p.title.trim().length >= 2 && p.body.trim().length >= 2
    case 'message':
      return p.body.trim().length >= 1
    case 'complaint':
      return p.subject.trim().length >= 3 && p.body.trim().length >= 5
    case 'event':
      return p.title.trim().length >= 2 && !!p.start && (!p.end || p.end >= p.start)
  }
}

function StateBadge({ state }: { state: Proposal['state'] }) {
  if (state === 'open') return <span className="shrink-0 rounded-full bg-gold-100 px-2 py-0.5 text-[11px] font-semibold text-gold-700">Check and save</span>
  if (state === 'saving') return <span className="shrink-0 text-[11px] text-ink-500">Saving…</span>
  if (state === 'failed') return <span className="shrink-0 rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">Not saved</span>
  return null
}

function Warning({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-2.5 flex gap-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-[12px] leading-snug text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>{children}</span>
    </p>
  )
}

function RegisterBody({ rows, disabled, onRows }: { rows: RegisterRow[]; disabled: boolean; onRows: (rows: RegisterRow[]) => void }) {
  const [all, setAll] = useState(false)
  const counts = { present: 0, absent: 0, late: 0 }
  for (const r of rows) counts[r.status] += 1
  const common = (Object.keys(counts) as AttendanceStatus[]).reduce((a, b) => (counts[b] > counts[a] ? b : a), 'present')
  const shown = all ? rows : rows.filter((r) => r.status !== common)
  const cycle = (id: string) => {
    const order: AttendanceStatus[] = ['present', 'absent', 'late']
    onRows(rows.map((r) => (r.studentId === id ? { ...r, status: order[(order.indexOf(r.status) + 1) % order.length] } : r)))
  }
  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {(Object.keys(counts) as AttendanceStatus[]).map((s) => (
          <span key={s} className="rounded-full bg-ink-100 px-2.5 py-1 text-[12px] font-medium text-ink-700">
            {counts[s]} {STATUS_LABEL[s].toLowerCase()}
          </span>
        ))}
      </div>
      {shown.length > 0 && (
        <ul className="mt-2.5 max-h-56 space-y-1 overflow-y-auto">
          {shown.map((r) => (
            <li key={r.studentId} className="flex items-center justify-between gap-2 text-[13px]">
              <span className="truncate text-ink-800">{r.name}</span>
              <button
                type="button"
                disabled={disabled}
                onClick={() => cycle(r.studentId)}
                aria-label={`${r.name}: ${STATUS_LABEL[r.status]}. Tap to change`}
                className={cn('shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold disabled:opacity-70', STATUS_TONE[r.status])}
              >
                {STATUS_LABEL[r.status]}
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={() => setAll((a) => !a)} className="mt-2 text-[12px] font-medium text-gold-700 hover:underline">
        {all ? `Show only the ones not ${STATUS_LABEL[common].toLowerCase()}` : `Show all ${rows.length} pupils`}
      </button>
    </div>
  )
}

function MarksBody({
  rows,
  classMax,
  examMax,
  disabled,
  onRows,
}: {
  rows: MarkRow[]
  classMax: number
  examMax: number
  disabled: boolean
  onRows: (rows: MarkRow[]) => void
}) {
  const set = (id: string, key: 'classScore' | 'examScore', value: string) => {
    const n = value.trim() === '' ? null : Number(value)
    onRows(rows.map((r) => (r.studentId === id ? { ...r, [key]: n !== null && Number.isFinite(n) ? n : null } : r)))
  }
  return (
    <div className="max-h-64 overflow-y-auto">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-wide text-ink-500">
            <th className="pb-1.5 font-medium">Pupil</th>
            <th className="w-16 pb-1.5 font-medium">Class</th>
            <th className="w-16 pb-1.5 font-medium">Exam</th>
            <th className="w-12 pb-1.5 text-right font-medium">Total</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.studentId} className="border-t border-ink-100">
              <td className="truncate py-1.5 pr-2 text-ink-800">{r.name}</td>
              <td className="py-1.5 pr-1.5">
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  min={0}
                  max={classMax}
                  value={r.classScore ?? ''}
                  disabled={disabled}
                  aria-label={`${r.name} class score`}
                  onChange={(e) => set(r.studentId, 'classScore', e.target.value)}
                  className={cn(field, 'px-1.5 py-1', !fits(r.classScore, classMax) && 'border-red-400')}
                />
              </td>
              <td className="py-1.5 pr-1.5">
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  min={0}
                  max={examMax}
                  value={r.examScore ?? ''}
                  disabled={disabled}
                  aria-label={`${r.name} exam score`}
                  onChange={(e) => set(r.studentId, 'examScore', e.target.value)}
                  className={cn(field, 'px-1.5 py-1', !fits(r.examScore, examMax) && 'border-red-400')}
                />
              </td>
              <td className="py-1.5 text-right font-semibold tabular-nums text-ink-950">{isComplete(r) ? scoreTotal(r) : '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
