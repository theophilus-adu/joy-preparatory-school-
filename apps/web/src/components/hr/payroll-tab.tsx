'use client'

import { ArrowLeft, Download, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState, ErrorNote, Field, Loading, Modal, StatCard, Toast } from '@/components/ui'
import { formatDate, formatGHS } from '@/lib/utils'
import { call, downloadFile, useApi } from '@/lib/use-api'
import { MONTHS, num } from './shared'

interface Run {
  id: number
  year: number
  month: number
  status: 'draft' | 'approved' | 'paid'
  total_gross: number
  total_net: number
  paid_on: string | null
  staff_count: number
}

interface Slip {
  id: number
  staff_id: number
  staff_number: string
  name: string
  basic: number
  allowances: number
  gross: number
  ssnit_employee: number
  ssnit_employer: number
  paye: number
  other_deductions: number
  net: number
}

interface RunDetail extends Run {
  payslips: Slip[]
}

const STATUS_TONE = { draft: 'amber', approved: 'blue', paid: 'green' } as const

function RunDetailView({ runId, onBack, onChanged }: { runId: number; onBack: () => void; onChanged: () => void }) {
  const { data, loading, error, reload } = useApi<RunDetail>(`/payroll/runs/${runId}`)
  const [edit, setEdit] = useState<Slip | null>(null)
  const [values, setValues] = useState({ basic: '', allowances: '', other_deductions: '' })
  const [confirm, setConfirm] = useState<'approve' | 'pay' | 'delete' | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  const startEdit = (slip: Slip) => {
    setEdit(slip)
    setFormError('')
    setValues({
      basic: num(slip.basic).toFixed(2),
      allowances: num(slip.allowances).toFixed(2),
      other_deductions: num(slip.other_deductions).toFixed(2),
    })
  }

  const saveSlip = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!edit) return
    setBusy(true)
    const result = await call('patch', `/payroll/payslips/${edit.id}`, {
      basic: Number(values.basic),
      allowances: Number(values.allowances),
      other_deductions: Number(values.other_deductions),
    })
    setBusy(false)
    if (!result.ok) return setFormError(result.message)
    setEdit(null)
    setToast('Payslip updated')
    await reload()
    onChanged()
  }

  const confirmAction = async () => {
    if (!confirm) return
    const kind = confirm
    const result =
      kind === 'delete' ? await call('delete', `/payroll/runs/${runId}`) : await call('post', `/payroll/runs/${runId}/${kind}`)
    setConfirm(null)
    if (!result.ok) {
      setToast(result.message)
      return
    }
    onChanged()
    if (kind === 'delete') return onBack()
    setToast(kind === 'approve' ? 'Payroll approved' : 'Payroll marked as paid')
    await reload()
  }

  const download = async (slip: Slip) => {
    const result = await downloadFile(`/payroll/payslips/${slip.id}/pdf`, `payslip-${slip.staff_number}.pdf`)
    if (!result.ok) setToast(result.message)
  }

  if (loading) return <Loading rows={5} />
  if (error || !data) return <ErrorNote message={error || 'Could not load this payroll run.'} onRetry={reload} />

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" /> All runs
        </Button>
        <div className="flex flex-wrap gap-2">
          {data.status === 'draft' && (
            <>
              <Button variant="secondary" onClick={() => setConfirm('delete')}>
                <Trash2 className="h-4 w-4" /> Delete draft
              </Button>
              <Button onClick={() => setConfirm('approve')}>Approve</Button>
            </>
          )}
          {data.status === 'approved' && <Button onClick={() => setConfirm('pay')}>Mark as paid</Button>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label={`${MONTHS[data.month - 1]} ${data.year}`} value={<Badge tone={STATUS_TONE[data.status]} className="capitalize">{data.status}</Badge>} />
        <StatCard label="Staff" value={data.staff_count} />
        <StatCard label="Gross" value={formatGHS(num(data.total_gross))} tone="amber" />
        <StatCard label="Net pay" value={formatGHS(num(data.total_net))} tone="green" hint={data.paid_on ? `Paid ${formatDate(data.paid_on)}` : undefined} />
      </div>

      <Card>
        <CardHeader title="Payslips" />
        <div className="overflow-x-auto px-1 pb-3" role="region" aria-label="Payslips in this run" tabIndex={0}>
          <table className="w-full text-left">
            <thead>
              <tr className="border-y border-ink-200">
                <th className="th">Staff</th>
                <th className="th text-right">Basic</th>
                <th className="th text-right">Allowances</th>
                <th className="th text-right">Gross</th>
                <th className="th text-right">SSNIT</th>
                <th className="th text-right">PAYE</th>
                <th className="th text-right">Other</th>
                <th className="th text-right">Net</th>
                <th className="th text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {data.payslips.map((s) => (
                <tr key={s.id}>
                  <td className="td font-medium text-ink-950">
                    {s.name}
                    <span className="block text-[13px] font-normal text-ink-500">{s.staff_number}</span>
                  </td>
                  <td className="td text-right tabular-nums">{formatGHS(num(s.basic))}</td>
                  <td className="td text-right tabular-nums">{formatGHS(num(s.allowances))}</td>
                  <td className="td text-right tabular-nums">{formatGHS(num(s.gross))}</td>
                  <td className="td text-right tabular-nums">{formatGHS(num(s.ssnit_employee))}</td>
                  <td className="td text-right tabular-nums">{formatGHS(num(s.paye))}</td>
                  <td className="td text-right tabular-nums">{formatGHS(num(s.other_deductions))}</td>
                  <td className="td text-right font-semibold tabular-nums text-ink-950">{formatGHS(num(s.net))}</td>
                  <td className="td text-right">
                    <div className="flex justify-end gap-1">
                      {data.status === 'draft' && (
                        <Button size="sm" variant="ghost" onClick={() => startEdit(s)} aria-label={`Adjust payslip for ${s.name}`}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => download(s)} aria-label={`Download payslip for ${s.name}`}>
                        <Download className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={edit !== null}
        onClose={() => setEdit(null)}
        title={edit ? `Adjust ${edit.name}` : 'Adjust payslip'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEdit(null)}>
              Cancel
            </Button>
            <Button type="submit" form="slip-form" write disabled={busy}>
              {busy ? 'Saving' : 'Save'}
            </Button>
          </>
        }
      >
        <form id="slip-form" onSubmit={saveSlip} className="space-y-4">
          <Field label="Basic (GHS)" hint="Lower it if the person worked only part of the month.">
            <input className="input tabular-nums" inputMode="decimal" value={values.basic} onChange={(e) => /^\d*\.?\d{0,2}$/.test(e.target.value) && setValues({ ...values, basic: e.target.value })} required />
          </Field>
          <Field label="Allowances (GHS)">
            <input className="input tabular-nums" inputMode="decimal" value={values.allowances} onChange={(e) => /^\d*\.?\d{0,2}$/.test(e.target.value) && setValues({ ...values, allowances: e.target.value })} required />
          </Field>
          <Field label="Other deductions (GHS)">
            <input className="input tabular-nums" inputMode="decimal" value={values.other_deductions} onChange={(e) => /^\d*\.?\d{0,2}$/.test(e.target.value) && setValues({ ...values, other_deductions: e.target.value })} required />
          </Field>
          {formError && <ErrorNote message={formError} />}
        </form>
      </Modal>

      <ConfirmDialog
        open={confirm !== null}
        title={confirm === 'approve' ? 'Approve this payroll?' : confirm === 'pay' ? 'Mark this payroll as paid?' : 'Delete this draft?'}
        description={
          confirm === 'approve'
            ? 'Payslips can no longer be changed, and staff will be able to see them.'
            : confirm === 'pay'
              ? `This records ${formatGHS(num(data.total_net))} as paid out in the ledger. It cannot be undone.`
              : 'The draft and all its payslips will be removed.'
        }
        confirmLabel={confirm === 'approve' ? 'Approve' : confirm === 'pay' ? 'Mark as paid' : 'Delete'}
        danger={confirm === 'delete'}
        onConfirm={confirmAction}
        onCancel={() => setConfirm(null)}
      />
      <Toast message={toast} onDone={() => setToast(null)} />
    </div>
  )
}

export function PayrollTab() {
  const { data, loading, error, reload } = useApi<Run[]>('/payroll/runs')
  const [open, setOpen] = useState<number | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const now = new Date()
  const [form, setForm] = useState({ year: String(now.getFullYear()), month: String(now.getMonth() + 1) })
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  if (open !== null) return <RunDetailView runId={open} onBack={() => setOpen(null)} onChanged={reload} />

  const create = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError('')
    setBusy(true)
    const result = await call<Run>('post', '/payroll/runs', { year: Number(form.year), month: Number(form.month) })
    setBusy(false)
    if (!result.ok) return setFormError(result.message)
    setCreateOpen(false)
    setToast('Payroll draft created')
    await reload()
    setOpen(result.data.id)
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button
          onClick={() => {
            setFormError('')
            setCreateOpen(true)
          }}
        >
          <Plus className="h-4 w-4" /> New payroll
        </Button>
      </div>
      <Card>
        <CardHeader title="Payroll runs" />
        {loading ? (
          <Loading />
        ) : error ? (
          <div className="px-5 pb-5">
            <ErrorNote message={error} onRetry={reload} />
          </div>
        ) : (data ?? []).length === 0 ? (
          <EmptyState title="No payroll runs yet" />
        ) : (
          <div className="overflow-x-auto px-1 pb-3" role="region" aria-label="Payroll runs" tabIndex={0}>
            <table className="w-full text-left">
              <thead>
                <tr className="border-y border-ink-200">
                  <th className="th">Month</th>
                  <th className="th">Status</th>
                  <th className="th text-right">Staff</th>
                  <th className="th text-right">Gross</th>
                  <th className="th text-right">Net</th>
                  <th className="th text-right">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {data?.map((r) => (
                  <tr key={r.id}>
                    <td className="td font-medium text-ink-950">
                      {MONTHS[r.month - 1]} {r.year}
                    </td>
                    <td className="td">
                      <Badge tone={STATUS_TONE[r.status]} className="capitalize">
                        {r.status}
                      </Badge>
                    </td>
                    <td className="td text-right tabular-nums">{r.staff_count}</td>
                    <td className="td text-right tabular-nums">{formatGHS(num(r.total_gross))}</td>
                    <td className="td text-right font-semibold tabular-nums text-ink-950">{formatGHS(num(r.total_net))}</td>
                    <td className="td text-right">
                      <Button size="sm" variant="secondary" onClick={() => setOpen(r.id)} aria-label={`Open payroll for ${MONTHS[r.month - 1]} ${r.year}`}>
                        Open
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New payroll"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="run-form" write disabled={busy}>
              {busy ? 'Creating' : 'Create draft'}
            </Button>
          </>
        }
      >
        <form id="run-form" onSubmit={create} className="grid grid-cols-2 gap-3">
          <Field label="Month">
            <select className="input" value={form.month} onChange={(e) => setForm({ ...form, month: e.target.value })}>
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Year">
            <input className="input tabular-nums" inputMode="numeric" value={form.year} onChange={(e) => /^\d{0,4}$/.test(e.target.value) && setForm({ ...form, year: e.target.value })} required />
          </Field>
          {formError && (
            <div className="col-span-2">
              <ErrorNote message={formError} />
            </div>
          )}
        </form>
      </Modal>
      <Toast message={toast} onDone={() => setToast(null)} />
    </div>
  )
}
