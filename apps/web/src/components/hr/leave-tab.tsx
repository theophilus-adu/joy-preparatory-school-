'use client'

import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button, Card, CardHeader, ConfirmDialog, EmptyState, ErrorNote, Field, Loading, Modal, Segmented, Toast } from '@/components/ui'
import { useStore } from '@/lib/store'
import { formatDate } from '@/lib/utils'
import { call, useApi } from '@/lib/use-api'
import {
  hasNoProfile,
  leaveDays,
  LEAVE_TYPES,
  leaveTypeLabel,
  LeaveStatusBadge,
  today,
  type LeaveRow,
  type StaffRow,
} from './shared'

type Scope = 'mine' | 'all'

export function LeaveTab({ canDecide, canSeeAll }: { canDecide: boolean; canSeeAll: boolean }) {
  const { user } = useStore()
  const hasProfile = Boolean(user?.staffId)
  const [scope, setScope] = useState<Scope>(canSeeAll || !hasProfile ? 'all' : 'mine')
  const [status, setStatus] = useState('pending')
  const leave = useApi<LeaveRow[]>('/hr/leave', { mine: scope === 'mine' ? true : undefined, status: scope === 'all' ? status : undefined })
  const staff = useApi<StaffRow[]>(canSeeAll ? '/hr/staff' : null)
  const names = useMemo(() => new Map((staff.data ?? []).map((s) => [s.id, s.full_name])), [staff.data])
  const [applyOpen, setApplyOpen] = useState(false)
  const [decide, setDecide] = useState<{ row: LeaveRow; approve: boolean } | null>(null)
  const [cancel, setCancel] = useState<LeaveRow | null>(null)
  const [note, setNote] = useState('')
  const [toast, setToast] = useState<string | null>(null)
  const [form, setForm] = useState({ leave_type: 'annual', start_date: today(), end_date: today(), reason: '' })
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const days = leaveDays(form.start_date, form.end_date)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError('')
    setBusy(true)
    const result = await call('post', '/hr/leave', { ...form, reason: form.reason.trim() || null })
    setBusy(false)
    if (!result.ok) return setFormError(result.message)
    setApplyOpen(false)
    setForm({ leave_type: 'annual', start_date: today(), end_date: today(), reason: '' })
    setToast('Leave request sent')
    await leave.reload()
  }

  const confirmDecision = async () => {
    if (!decide) return
    const result = await call('post', `/hr/leave/${decide.row.id}/decide`, { approve: decide.approve, note: note.trim() || null })
    setDecide(null)
    setNote('')
    setToast(result.ok ? (decide.approve ? 'Leave approved' : 'Leave rejected') : result.message)
    await leave.reload()
  }

  const confirmCancel = async () => {
    if (!cancel) return
    const result = await call('post', `/hr/leave/${cancel.id}/cancel`)
    setCancel(null)
    setToast(result.ok ? 'Leave cancelled' : result.message)
    await leave.reload()
  }

  if (leave.error && hasNoProfile(leave.error) && scope === 'mine') {
    return <EmptyState title="No staff record is linked to this account" />
  }

  const rows = leave.data ?? []

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {canSeeAll && hasProfile && (
            <Segmented<Scope>
              value={scope}
              onChange={setScope}
              options={[
                ['all', 'All staff'],
                ['mine', 'My leave'],
              ]}
            />
          )}
          {scope === 'all' && (
            <Segmented
              value={status}
              onChange={setStatus}
              options={[
                ['pending', 'Pending'],
                ['approved', 'Approved'],
                ['rejected', 'Rejected'],
                ['', 'Everything'],
              ]}
            />
          )}
        </div>
        {hasProfile && (
          <Button onClick={() => setApplyOpen(true)}>
            <Plus className="h-4 w-4" /> Request leave
          </Button>
        )}
      </div>

      <Card>
        <CardHeader title={scope === 'mine' ? 'My leave' : 'Leave requests'} />
        {leave.loading ? (
          <Loading />
        ) : leave.error ? (
          <div className="px-5 pb-5">
            <ErrorNote message={leave.error} onRetry={leave.reload} />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState title="No leave requests" />
        ) : (
          <div className="overflow-x-auto px-1 pb-3" role="region" aria-label="Leave requests" tabIndex={0}>
            <table className="w-full text-left">
              <thead>
                <tr className="border-y border-ink-200">
                  {scope === 'all' && <th className="th">Staff</th>}
                  <th className="th">Type</th>
                  <th className="th">Dates</th>
                  <th className="th text-right">Days</th>
                  <th className="th">Status</th>
                  <th className="th text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {rows.map((r) => (
                  <tr key={r.id}>
                    {scope === 'all' && <td className="td font-medium text-ink-950">{names.get(r.staff_id) ?? `Staff ${r.staff_id}`}</td>}
                    <td className="td">
                      {leaveTypeLabel(r.leave_type)}
                      {r.reason && <span className="block max-w-[16rem] truncate text-[13px] text-ink-500">{r.reason}</span>}
                    </td>
                    <td className="td">
                      {formatDate(r.start_date)}
                      {r.end_date !== r.start_date && ` – ${formatDate(r.end_date)}`}
                    </td>
                    <td className="td text-right tabular-nums">{r.days}</td>
                    <td className="td">
                      <LeaveStatusBadge status={r.status} />
                      {r.decision_note && <span className="block max-w-[14rem] truncate text-[13px] text-ink-500">{r.decision_note}</span>}
                    </td>
                    <td className="td text-right">
                      <div className="flex justify-end gap-2">
                        {canDecide && scope === 'all' && r.status === 'pending' && (
                          <>
                            <Button size="sm" onClick={() => setDecide({ row: r, approve: true })}>
                              Approve
                            </Button>
                            <Button size="sm" variant="secondary" onClick={() => setDecide({ row: r, approve: false })}>
                              Reject
                            </Button>
                          </>
                        )}
                        {scope === 'mine' && (r.status === 'pending' || r.status === 'approved') && (
                          <Button size="sm" variant="ghost" onClick={() => setCancel(r)}>
                            Cancel
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        title="Request leave"
        footer={
          <>
            <Button variant="secondary" onClick={() => setApplyOpen(false)}>
              Cancel
            </Button>
            <Button write type="submit" form="leave-form" disabled={busy || days === 0}>
              {busy ? 'Sending' : 'Send request'}
            </Button>
          </>
        }
      >
        <form id="leave-form" onSubmit={submit} className="space-y-4">
          <Field label="Type">
            <select className="input" value={form.leave_type} onChange={(e) => setForm({ ...form, leave_type: e.target.value })}>
              {LEAVE_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="From">
              <input type="date" className="input" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value, end_date: e.target.value > form.end_date ? e.target.value : form.end_date })} required />
            </Field>
            <Field label="To">
              <input type="date" className="input" min={form.start_date} value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} required />
            </Field>
          </div>
          <p className="text-sm text-ink-600" aria-live="polite">
            {days === 0 ? 'No working days in this range.' : `${days} working ${days === 1 ? 'day' : 'days'}`}
          </p>
          <Field label="Reason" optional>
            <textarea className="input min-h-20" maxLength={1000} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
          </Field>
          {formError && <ErrorNote message={formError} />}
        </form>
      </Modal>

      <ConfirmDialog
        open={decide !== null}
        title={decide?.approve ? 'Approve this leave?' : 'Reject this leave?'}
        description={decide ? `${names.get(decide.row.staff_id) ?? 'Staff member'} · ${formatDate(decide.row.start_date)} to ${formatDate(decide.row.end_date)}` : undefined}
        confirmLabel={decide?.approve ? 'Approve' : 'Reject'}
        danger={decide ? !decide.approve : false}
        onConfirm={confirmDecision}
        onCancel={() => {
          setDecide(null)
          setNote('')
        }}
      >
        <Field label="Note" optional>
          <input className="input" maxLength={255} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </ConfirmDialog>

      <ConfirmDialog
        open={cancel !== null}
        title="Cancel this leave request?"
        confirmLabel="Cancel leave"
        cancelLabel="Keep it"
        danger
        onConfirm={confirmCancel}
        onCancel={() => setCancel(null)}
      />
      <Toast message={toast} onDone={() => setToast(null)} />
    </div>
  )
}
