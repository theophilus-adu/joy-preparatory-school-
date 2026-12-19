'use client'

import { AlertTriangle, Download, Plus, Printer, Receipt, Search, ShieldCheck, Wallet } from 'lucide-react'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Logo } from '@/components/logo'
import { Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState, Field, Modal, PageHeader, Segmented, StatCard, Toast } from '@/components/ui'
import { useStore } from '@/lib/store'
import type { Expense, ExpenseCategory, FeeItem, Payment, PaymentMethod, Term, WaiverRequest } from '@/lib/types'
import { TERMS } from '@/lib/types'
import {
  downloadCSV,
  feeStatusLabel,
  formatDate,
  formatGHS,
  invoiceBalance,
  invoicePaid,
  invoiceStatus,
  todayISO,
  uid,
} from '@/lib/utils'

const METHODS: PaymentMethod[] = ['Cash', 'MTN MoMo', 'Telecel Cash', 'AT Money', 'Bank Deposit']
const CATEGORIES: ExpenseCategory[] = ['Salaries', 'Utilities', 'Supplies', 'Maintenance', 'Transport', 'PTA', 'Other']
const STATUS_TONE = { paid: 'green', partial: 'amber', unpaid: 'gray', overdue: 'red' } as const

export default function FinancePage() {
  const { data, user, recordPayment, voidReceipt, recordExpense, updateFeeStructure, requestWaiver } = useStore()
  const params = useSearchParams()
  const canManage = user?.role === 'accountant'
  const studentParam = params.get('student')
  const [tab, setTab] = useState<'overview' | 'receipts' | 'expenses' | 'fees' | 'waivers'>(
    params.get('tab') === 'expenses'
      ? 'expenses'
      : params.get('status') || studentParam
        ? 'receipts'
        : 'overview',
  )
  const [status, setStatus] = useState(params.get('status') ?? '')
  const [query, setQuery] = useState('')
  const [payFor, setPayFor] = useState<string | null>(
    canManage && studentParam
      ? data.invoices.find((i) => i.studentId === studentParam && invoiceBalance(i, data.payments) > 0)?.id ?? null
      : canManage && params.get('pay') === '1'
        ? ''
        : null,
  )
  const [receipt, setReceipt] = useState<(Omit<Payment, 'id'> & { invoiceNo: string; studentName: string; balance: number }) | null>(null)
  const [voiding, setVoiding] = useState<Payment | null>(null)
  const [voidReason, setVoidReason] = useState('')
  const [feeClass, setFeeClass] = useState(data.classes[0]?.id ?? '')
  const [feeTerm, setFeeTerm] = useState<Term>(data.school.currentTerm)
  const [feeDraft, setFeeDraft] = useState<FeeItem[] | null>(null)
  const [confirmFees, setConfirmFees] = useState(false)
  const [incident, setIncident] = useState({ studentId: '', invoiceId: '', amount: '', reason: '' })
  const [expense, setExpense] = useState({ date: todayISO(), category: 'Supplies' as ExpenseCategory, vendor: '', description: '', amount: '', reference: '' })
  const [toast, setToast] = useState<string | null>(null)

  const studentById = useMemo(() => new Map(data.students.map((s) => [s.id, s])), [data.students])
  const classById = useMemo(() => new Map(data.classes.map((c) => [c.id, c])), [data.classes])
  const studentName = (id: string) => {
    const s = studentById.get(id)
    return s ? `${s.firstName} ${s.lastName}` : id
  }
  const invoiceById = (id: string) => data.invoices.find((i) => i.id === id)

  const invoiceRows = useMemo(
    () =>
      data.invoices.map((inv) => {
        const paid = invoicePaid(inv, data.payments)
        return {
          inv,
          student: studentById.get(inv.studentId)!,
          paid,
          balance: invoiceBalance(inv, data.payments),
          status: invoiceStatus(inv, data.payments),
        }
      }),
    [data.invoices, data.payments, studentById],
  )

  const filteredInvoices = invoiceRows
    .filter((r) => !status || (status === 'owing' ? r.balance > 0 : r.status === status))
    .filter((r) => {
      const q = query.trim().toLowerCase()
      return !q || `${studentName(r.student.id)} ${r.student.studentId} ${r.inv.invoiceNo}`.toLowerCase().includes(q)
    })
    .sort((a, b) => b.balance - a.balance || a.student.lastName.localeCompare(b.student.lastName))

  const billed = invoiceRows.reduce((s, r) => s + r.inv.amount, 0)
  const collected = invoiceRows.reduce((s, r) => s + invoicePaid(r.inv, data.payments), 0)
  const outstanding = invoiceRows.reduce((s, r) => s + invoiceBalance(r.inv, data.payments), 0)
  const expenses = data.expenses.reduce((s, e) => s + e.amount, 0)
  const overdue = invoiceRows.filter((r) => r.status === 'overdue')
  const pendingWaivers = data.waivers.filter((w) => w.status === 'pending')
  const methodSummary = METHODS.map((m) => {
    const active = data.payments.filter((p) => p.method === m && !p.voided)
    return { method: m, count: active.length, total: active.reduce((s, p) => s + p.amount, 0) }
  }).filter((r) => r.count > 0)

  const feeStructure = data.feeStructures.find((f) => f.classId === feeClass && f.term === feeTerm)
  const draftItems = feeDraft ?? feeStructure?.items ?? []
  const draftTotal = draftItems.reduce((s, i) => s + Number(i.amount || 0), 0)

  const exportInvoices = () =>
    downloadCSV('fee-ledger.csv', [
      ['Invoice', 'Student ID', 'Student', 'Class', 'Amount', 'Waiver', 'Paid', 'Balance', 'Status', 'Due date'],
      ...filteredInvoices.map((r) => [
        r.inv.invoiceNo, r.student.studentId, studentName(r.student.id), classById.get(r.student.classId)?.name ?? '',
        r.inv.amount, r.inv.waiverAmount ?? 0, r.paid, r.balance, r.status, r.inv.dueDate,
      ]),
    ])

  const exportReceipts = () => {
    if (!canManage) {
      downloadCSV('collections-by-method.csv', [
        ['Payment method', 'Receipts', 'Total collected (GHS)'],
        ...methodSummary.map((r) => [r.method, r.count, r.total]),
      ])
      return
    }
    downloadCSV('receipts.csv', [
      ['Receipt ID', 'Invoice', 'Student', 'Date', 'Method', 'Reference', 'Amount', 'Recorded by', 'Status'],
      ...data.payments.map((p) => [
        p.id, invoiceById(p.invoiceId)?.invoiceNo ?? p.invoiceId, studentName(invoiceById(p.invoiceId)?.studentId ?? ''),
        p.date, p.method, p.reference, p.amount, p.recordedBy, p.voided ? `VOID — ${p.voidReason ?? ''}` : 'Active',
      ]),
    ])
  }

  const exportExpenses = () =>
    downloadCSV('expenses.csv', [
      ['Reference', 'Date', 'Category', 'Vendor', 'Description', 'Amount', 'Recorded by'],
      ...data.expenses.map((e) => [e.reference, e.date, e.category, e.vendor, e.description, e.amount, e.recordedBy]),
    ])

  if (!user) return null

  return (
    <>
      <PageHeader
        title="Finance"
        description={`${data.school.currentTerm}, ${data.school.academicYear} · GHS ledger`}
        actions={
          <>
            <Button variant="secondary" onClick={tab === 'expenses' ? exportExpenses : exportInvoices}>
              <Download className="h-4 w-4" /> Export
            </Button>
            {canManage && (
              <Button onClick={() => setPayFor('')}><Plus className="h-4 w-4" /> Record payment</Button>
            )}
          </>
        }
      />

      {!canManage && (
        <p className="mb-5 flex items-center gap-2 rounded-xl border border-gold-400/25 bg-gold-400/10 px-4 py-3 text-sm text-ink-700">
          <ShieldCheck className="h-4 w-4 text-gold-300" />
          Executive read-only view. Detailed receipts are masked; waiver decisions are made in Accounts &amp; waivers.
        </p>
      )}

      <div className="mb-5 overflow-x-auto">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            ['overview', 'Overview'],
            ['receipts', 'Fees & payments'],
            ...(canManage ? ([['expenses', 'Expenses'], ['fees', 'Fee structure'], ['waivers', 'Waivers']] as [typeof tab, string][]) : []),
          ]}
        />
      </div>

      {tab === 'overview' && (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard featured label="Collected" value={formatGHS(collected).replace('.00', '')} hint={`${Math.round((collected / Math.max(billed, 1)) * 100)}% of ${formatGHS(billed).replace('.00', '')} billed`} icon={<Wallet className="h-5 w-5" />} />
            <StatCard label="Outstanding" value={formatGHS(outstanding).replace('.00', '')} hint={`${invoiceRows.filter((r) => r.balance > 0).length} students with balances`} icon={<AlertTriangle className="h-5 w-5" />} tone="amber" />
            <StatCard label="Overdue" value={overdue.length} hint={formatGHS(overdue.reduce((s, r) => s + r.balance, 0)).replace('.00', '')} icon={<AlertTriangle className="h-5 w-5" />} tone="red" />
            <StatCard label={canManage ? 'Expenses' : 'Waivers pending'} value={canManage ? formatGHS(expenses).replace('.00', '') : pendingWaivers.length} hint={canManage ? `${data.expenses.length} logged transactions` : 'Awaiting your decision'} icon={<Receipt className="h-5 w-5" />} />
          </div>
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader title="Collections by class" description="Current term, net of approved waivers" />
              <div className="space-y-3 px-5 pb-5">
                {data.classes.map((c) => {
                  const ids = new Set(data.students.filter((s) => s.classId === c.id).map((s) => s.id))
                  const rows = invoiceRows.filter((r) => ids.has(r.student.id))
                  const paid = rows.reduce((s, r) => s + r.paid, 0)
                  const due = rows.reduce((s, r) => s + r.balance, 0)
                  const total = paid + due || 1
                  return (
                    <div key={c.id}>
                      <div className="mb-1 flex items-center justify-between text-sm">
                        <span className="text-ink-700">{c.name}</span>
                        <span className="font-semibold tabular-nums text-ink-950">{formatGHS(paid).replace('.00', '')} <span className="font-normal text-ink-500">of {formatGHS(paid + due).replace('.00', '')}</span></span>
                      </div>
                      <div className="flex h-2 overflow-hidden rounded-full bg-ink-100">
                        <div className="h-full bg-emerald-500" style={{ width: `${(paid / total) * 100}%` }} />
                        <div className="h-full bg-amber-400" style={{ width: `${(due / total) * 100}%` }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            </Card>
            <Card>
              <CardHeader title="Attention" description="Items that need action" />
              <ul className="divide-y divide-ink-100 px-4 pb-3">
                <li className="flex items-center justify-between py-3 text-sm">
                  <span className="text-ink-600">Outstanding invoices</span>
                  <button className="font-semibold text-gold-300 hover:text-gold-400" onClick={() => setTab('receipts')}>{invoiceRows.filter((r) => r.balance > 0).length}</button>
                </li>
                <li className="flex items-center justify-between py-3 text-sm">
                  <span className="text-ink-600">Voided receipts</span>
                  <span className="font-semibold tabular-nums text-ink-950">{data.payments.filter((p) => p.voided).length}</span>
                </li>
                <li className="flex items-center justify-between py-3 text-sm">
                  <span className="text-ink-600">Active payment channels</span>
                  <span className="font-semibold tabular-nums text-ink-950">{new Set(data.payments.filter((p) => !p.voided).map((p) => p.method)).size}</span>
                </li>
                {!canManage && (
                  <li className="flex items-center justify-between py-3 text-sm">
                    <span className="text-ink-600">Waivers to decide</span>
                    <Link href="/users" className="font-semibold text-gold-300 hover:text-gold-400">{pendingWaivers.length}</Link>
                  </li>
                )}
              </ul>
            </Card>
          </div>
        </>
      )}

      {tab === 'receipts' && (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <Card>
            <CardHeader title="Fee ledger" description={`${filteredInvoices.length} invoices · ${data.school.currentTerm}`} />
            <div className="grid gap-3 border-b border-ink-200 p-4 sm:grid-cols-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
                <input className="input pl-9" placeholder="Search student or invoice…" value={query} onChange={(e) => setQuery(e.target.value)} />
              </div>
              <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">All statuses</option>
                <option value="owing">Owing (any)</option>
                <option value="overdue">Overdue</option>
                <option value="partial">Part-paid</option>
                <option value="unpaid">Unpaid</option>
                <option value="paid">Paid</option>
              </select>
            </div>
            {filteredInvoices.length === 0 ? (
              <EmptyState icon={<Wallet className="h-6 w-6" />} title="No invoices match" />
            ) : (
              <div className="max-h-[620px] overflow-auto">
                <table className="min-w-full divide-y divide-ink-100">
                  <thead className="sticky top-0 bg-ink-50">
                    <tr>
                      <th className="th">Student</th>
                      <th className="th hidden text-right 2xl:table-cell">Amount</th>
                      <th className="th text-right">Balance</th>
                      <th className="th hidden sm:table-cell">Status</th>
                      {canManage && <th className="th hidden sm:table-cell" />}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {filteredInvoices.map((r) => (
                      <tr key={r.inv.id} className="hover:bg-ink-50">
                        <td className="td">
                          <p className="font-medium text-ink-950">{studentName(r.student.id)}</p>
                          <p className="text-xs text-ink-500">{classById.get(r.student.classId)?.name} · {r.inv.invoiceNo}<span className="hidden sm:inline"> · Due {formatDate(r.inv.dueDate)}</span></p>
                          <span className="mt-1.5 flex items-center gap-2 sm:hidden">
                            <Badge tone={STATUS_TONE[r.status]} className="capitalize">{feeStatusLabel(r.inv, data.payments)}</Badge>
                            {canManage && r.balance > 0 && <Button size="sm" variant="secondary" onClick={() => setPayFor(r.inv.id)}>Pay</Button>}
                          </span>
                        </td>
                        <td className="td hidden whitespace-nowrap text-right tabular-nums 2xl:table-cell">{formatGHS(r.inv.amount)}</td>
                        <td className="td whitespace-nowrap text-right font-semibold tabular-nums text-ink-950">{formatGHS(r.balance)}</td>
                        <td className="td hidden whitespace-nowrap sm:table-cell"><Badge tone={STATUS_TONE[r.status]} className="capitalize">{feeStatusLabel(r.inv, data.payments)}</Badge></td>
                        {canManage && (
                          <td className="td hidden text-right sm:table-cell">
                            {r.balance > 0 && <Button size="sm" variant="secondary" onClick={() => setPayFor(r.inv.id)}>Pay</Button>}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
          <Card>
            <CardHeader
              title={canManage ? 'Recent receipts' : 'Collections by method'}
              description={canManage ? 'Recorded payments and their status' : 'Executive summary · individual receipts are restricted'}
              action={<button onClick={exportReceipts} className="text-xs font-semibold text-gold-300 hover:text-gold-400">Export</button>}
            />
            {data.payments.length === 0 ? (
              <p className="px-5 pb-6 text-sm text-ink-500">No receipts recorded yet.</p>
            ) : canManage ? (
              <ul className="divide-y divide-ink-100 px-4 pb-3">
                {[...data.payments].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 20).map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink-800">{studentName(invoiceById(p.invoiceId)?.studentId ?? '')}</p>
                      <p className="truncate text-xs text-ink-500">{formatDate(p.date)} · {p.method} · {p.reference || '—'}</p>
                    </div>
                    <div className="shrink-0 whitespace-nowrap text-right">
                      <p className="font-semibold tabular-nums text-ink-950">{formatGHS(p.amount).replace('.00', '')}</p>
                      {p.voided ? (
                        <Badge tone="red">Void</Badge>
                      ) : (
                        <button className="text-xs text-ink-500 hover:text-red-600" onClick={() => { setVoiding(p); setVoidReason('') }}>Void</button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <ul className="divide-y divide-ink-100 px-4 pb-3">
                {methodSummary.map((r) => (
                  <li key={r.method} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div>
                      <p className="font-medium text-ink-800">{r.method}</p>
                      <p className="text-xs text-ink-500">{r.count} active receipt{r.count === 1 ? '' : 's'}</p>
                    </div>
                    <p className="font-semibold tabular-nums text-ink-950">{formatGHS(r.total).replace('.00', '')}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {canManage && tab === 'expenses' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title="Expense ledger" description={`${data.expenses.length} transactions · ${formatGHS(expenses).replace('.00', '')} total`} />
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-ink-100">
                <thead className="bg-ink-50">
                  <tr>
                    <th className="th">Date</th>
                    <th className="th">Category</th>
                    <th className="th">Vendor</th>
                    <th className="th text-right">Amount</th>
                    <th className="th">Reference</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {[...data.expenses].sort((a, b) => b.date.localeCompare(a.date)).map((e) => (
                    <tr key={e.id}>
                      <td className="td text-sm">{formatDate(e.date)}</td>
                      <td className="td"><Badge tone="blue">{e.category}</Badge></td>
                      <td className="td">
                        <p className="font-medium text-ink-950">{e.vendor}</p>
                        <p className="text-xs text-ink-500">{e.description}</p>
                      </td>
                      <td className="td text-right font-semibold tabular-nums text-ink-950">{formatGHS(e.amount)}</td>
                      <td className="td text-xs text-ink-500">{e.reference}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <Card>
            <CardHeader title="Record expense" description="Logged to the Proprietor's audit trail" />
            <form
              className="space-y-4 px-5 pb-5"
              onSubmit={async (e) => {
                e.preventDefault()
                const saved = await recordExpense({
                  date: expense.date,
                  category: expense.category,
                  vendor: expense.vendor,
                  description: expense.description,
                  amount: Number(expense.amount),
                  reference: expense.reference || `EXP-${Date.now().toString().slice(-6)}`,
                  recordedBy: user.name,
                })
                if (!saved) return
                setExpense({ date: todayISO(), category: 'Supplies', vendor: '', description: '', amount: '', reference: '' })
                setToast('Expense recorded')
              }}
            >
              <Field label="Date"><input type="date" className="input" value={expense.date} onChange={(e) => setExpense({ ...expense, date: e.target.value })} required /></Field>
              <Field label="Category">
                <select className="input" value={expense.category} onChange={(e) => setExpense({ ...expense, category: e.target.value as ExpenseCategory })}>
                  {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Vendor / payee"><input className="input" value={expense.vendor} onChange={(e) => setExpense({ ...expense, vendor: e.target.value })} required /></Field>
              <Field label="Description"><input className="input" value={expense.description} onChange={(e) => setExpense({ ...expense, description: e.target.value })} required /></Field>
              <Field label="Amount (GHS)"><input className="input tabular-nums" inputMode="decimal" value={expense.amount} onChange={(e) => /^\d*\.?\d{0,2}$/.test(e.target.value) && setExpense({ ...expense, amount: e.target.value })} required /></Field>
              <Field label="Reference (optional)"><input className="input" value={expense.reference} onChange={(e) => setExpense({ ...expense, reference: e.target.value })} /></Field>
              <Button type="submit"><Plus className="h-4 w-4" /> Save expense</Button>
            </form>
          </Card>
        </div>
      )}

      {canManage && tab === 'fees' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title="Fee structure" description="Edit class fee components for a term" />
            <div className="flex flex-wrap gap-4 border-b border-ink-200 p-4">
              <label className="block">
                <span className="label">Class</span>
                <select className="input w-48" value={feeClass} onChange={(e) => { setFeeClass(e.target.value); setFeeDraft(null) }}>
                  {data.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="label">Term</span>
                <select className="input w-36" value={feeTerm} onChange={(e) => { setFeeTerm(e.target.value as Term); setFeeDraft(null) }}>
                  {TERMS.map((t) => <option key={t}>{t}</option>)}
                </select>
              </label>
            </div>
            <div className="space-y-3 px-5 py-5">
              {draftItems.map((item, i) => (
                <div key={item.id + i} className="flex items-center gap-3">
                  <span className="min-w-0 flex-1 truncate text-sm text-ink-700">{item.label}</span>
                  <input
                    className="input w-36 text-right tabular-nums"
                    inputMode="decimal"
                    value={item.amount}
                    onChange={(e) => {
                      const next = [...draftItems]
                      next[i] = { ...item, amount: Number(e.target.value) || 0 }
                      setFeeDraft(next)
                    }}
                  />
                </div>
              ))}
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setFeeDraft([...draftItems, { id: uid('fee-'), label: 'Additional fee', amount: 0 }])}
              >
                <Plus className="h-3.5 w-3.5" /> Add item
              </Button>
              <div className="flex items-center justify-between border-t border-ink-200 pt-3">
                <span className="text-sm text-ink-600">Total per student</span>
                <span className="text-lg font-bold tabular-nums text-ink-950">{formatGHS(draftTotal)}</span>
              </div>
              <Button onClick={() => setConfirmFees(true)} disabled={!draftItems.length || !feeDraft}>
                Save structure
              </Button>
              <ConfirmDialog
                open={confirmFees}
                title="Update fees for this class?"
                description={`${classById.get(feeClass)?.name ?? ''} · ${feeTerm} · ${formatGHS(draftTotal)} per student`}
                confirmLabel="Update fees"
                onCancel={() => setConfirmFees(false)}
                onConfirm={async () => {
                  const saved = await updateFeeStructure(feeClass, feeTerm, draftItems.map((i, n) => ({ ...i, label: draftItems.filter((x) => x.label === i.label).length > 1 ? `${i.label} ${n + 1}` : i.label })))
                  if (!saved) {
                    setConfirmFees(false)
                    return
                  }
                  setFeeDraft(null)
                  setConfirmFees(false)
                  setToast('Fee structure updated and invoices revised')
                }}
              >
                <p className="text-sm text-ink-700">Unpaid invoices for every student in this class will be changed to the new total. This is recorded in the audit log.</p>
              </ConfirmDialog>
            </div>
          </Card>
          <Card>
            <CardHeader title="How this works" description="GES fee components" />
            <ul className="list-inside list-disc space-y-2 px-5 pb-5 text-sm leading-relaxed text-ink-600">
              <li>Tuition, PTA levy, ICT fee and (for JHS) mock exam fee.</li>
              <li>Saving a structure updates unpaid invoices for every student in the class.</li>
              <li>Approved waivers reduce the balance but never the original invoice amount.</li>
              <li>All changes are recorded in the Proprietor audit log.</li>
            </ul>
          </Card>
        </div>
      )}

      {canManage && tab === 'waivers' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title="Concession requests" description="Submitted for Proprietor approval" />
            {data.waivers.length === 0 ? (
              <EmptyState title="No waiver requests" />
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-ink-100">
                  <thead className="bg-ink-50">
                    <tr>
                      <th className="th">Student</th>
                      <th className="th">Amount</th>
                      <th className="th">Reason</th>
                      <th className="th">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {data.waivers.map((w) => (
                      <tr key={w.id}>
                        <td className="td font-medium text-ink-950">{studentName(w.studentId)}</td>
                        <td className="td tabular-nums">{formatGHS(w.amount)}</td>
                        <td className="td text-sm text-ink-700">{w.reason}</td>
                        <td className="td"><Badge tone={w.status === 'approved' ? 'green' : w.status === 'pending' ? 'amber' : 'gray'} className="capitalize">{w.status}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
          <Card>
            <CardHeader title="Request a waiver" description="Needs Proprietor approval before it affects a balance" />
            <form
              className="space-y-4 px-5 pb-5"
              onSubmit={async (e) => {
                e.preventDefault()
                const saved = await requestWaiver({
                  studentId: incident.studentId,
                  invoiceId: incident.invoiceId,
                  amount: Number(incident.amount),
                  reason: incident.reason,
                  requestedBy: user.name,
                })
                if (!saved) return
                setIncident({ studentId: '', invoiceId: '', amount: '', reason: '' })
                setToast('Waiver request submitted')
              }}
            >
              <Field label="Student">
                <select className="input" value={incident.studentId} onChange={(e) => setIncident({ ...incident, studentId: e.target.value, invoiceId: '', amount: '' })} required>
                  <option value="">Choose a student…</option>
                  {data.students.filter((s) => s.status === 'active').map((s) => <option key={s.id} value={s.id}>{s.lastName}, {s.firstName}</option>)}
                </select>
              </Field>
              <Field label="Invoice">
                <select className="input" value={incident.invoiceId} onChange={(e) => setIncident({ ...incident, invoiceId: e.target.value })} required>
                  <option value="">Choose an invoice…</option>
                  {data.invoices.filter((i) => i.studentId === incident.studentId).map((i) => <option key={i.id} value={i.id}>{i.invoiceNo} · {formatGHS(i.amount)}</option>)}
                </select>
              </Field>
              <Field label="Amount (GHS)"><input className="input tabular-nums" inputMode="decimal" value={incident.amount} onChange={(e) => /^\d*\.?\d{0,2}$/.test(e.target.value) && setIncident({ ...incident, amount: e.target.value })} required /></Field>
              <Field label="Reason"><textarea className="input min-h-20" value={incident.reason} onChange={(e) => setIncident({ ...incident, reason: e.target.value })} required /></Field>
              <Button type="submit"><Plus className="h-4 w-4" /> Submit request</Button>
            </form>
          </Card>
        </div>
      )}

      {payFor !== null && (
        <PaymentModal
          initialInvoiceId={payFor}
          rows={invoiceRows}
          onClose={() => setPayFor(null)}
          onSave={async (p) => {
            const result = await recordPayment(p)
            if (!result) return
            const r = invoiceRows.find((x) => x.inv.id === p.invoiceId)!
            setPayFor(null)
            setReceipt({ ...result.payment, invoiceNo: r.inv.invoiceNo, studentName: studentName(r.student.id), balance: result.balance })
          }}
        />
      )}

      {receipt && (
        <Modal
          open
          onClose={() => setReceipt(null)}
          title="Payment recorded"
          footer={
            <>
              <Button variant="secondary" onClick={() => setReceipt(null)}>Done</Button>
              <Button onClick={() => window.print()}><Printer className="h-4 w-4" /> Print receipt</Button>
            </>
          }
        >
          <div id="receipt" className="rounded-lg border border-ink-200 p-5 text-sm">
            <div className="mb-4 flex items-center gap-3 border-b border-ink-200 pb-4">
              <Logo className="h-10 w-10" />
              <div>
                <p className="font-semibold text-ink-950">{data.school.name}</p>
                <p className="text-xs text-ink-500">Official receipt</p>
              </div>
            </div>
            <dl className="space-y-2">
              {[
                ['Received from', receipt.studentName],
                ['Invoice', receipt.invoiceNo],
                ['Date', formatDate(receipt.date)],
                ['Method', receipt.method],
                ['Reference', receipt.reference || '—'],
                ['Amount', formatGHS(receipt.amount)],
                ['Balance remaining', formatGHS(receipt.balance)],
                ['Recorded by', receipt.recordedBy],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4">
                  <dt className="text-ink-500">{k}</dt>
                  <dd className="font-medium text-ink-950">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Modal>
      )}

      <Modal
        open={!!voiding}
        onClose={() => setVoiding(null)}
        title="Void this receipt?"
        description="The receipt stays in the ledger with a VOID flag and is reported to the Proprietor."
        footer={
          <>
            <Button variant="secondary" onClick={() => setVoiding(null)}>Cancel</Button>
            <Button
              variant="danger"
              disabled={!voidReason.trim()}
              onClick={async () => {
                if (voiding && !(await voidReceipt(voiding.id, voidReason.trim()))) return
                setVoiding(null)
                setVoidReason('')
                setToast('Receipt voided and flagged for audit')
              }}
            >
              Void receipt
            </Button>
          </>
        }
      >
        <Field label="Reason">
          <textarea className="input min-h-20" value={voidReason} onChange={(e) => setVoidReason(e.target.value)} placeholder="e.g. Duplicate entry" />
        </Field>
      </Modal>
      <Toast message={toast} onDone={() => setToast(null)} />
    </>
  )
}

function PaymentModal({
  initialInvoiceId,
  rows,
  onClose,
  onSave,
}: {
  initialInvoiceId: string
  rows: { inv: { id: string; invoiceNo: string; amount: number }; student: { firstName: string; lastName: string; studentId: string }; balance: number }[]
  onClose: () => void
  onSave: (p: Omit<Payment, 'id'>) => void
}) {
  const { user } = useStore()
  const owing = rows.filter((r) => r.balance > 0).sort((a, b) => a.student.lastName.localeCompare(b.student.lastName))
  const [invoiceId, setInvoiceId] = useState(initialInvoiceId || owing[0]?.inv.id || '')
  const current = rows.find((r) => r.inv.id === invoiceId)
  const [find, setFind] = useState('')
  const [amount, setAmount] = useState(current ? String(current.balance) : '')
  const [method, setMethod] = useState<PaymentMethod>('MTN MoMo')
  const [reference, setReference] = useState('')
  const [date, setDate] = useState(todayISO())
  const [error, setError] = useState('')

  /** Name either way round, student ID or invoice number. */
  const matchesQuery = (r: (typeof rows)[number] | undefined, q: string) => {
    if (!r) return false
    const needle = q.trim().toLowerCase()
    const { firstName, lastName, studentId } = r.student
    return !needle || `${firstName} ${lastName} ${lastName} ${firstName} ${studentId} ${r.inv.invoiceNo}`.toLowerCase().includes(needle)
  }
  const matches = owing.filter((r) => matchesQuery(r, find))

  const pick = (id: string) => {
    setInvoiceId(id)
    const r = rows.find((x) => x.inv.id === id)
    setAmount(r ? String(r.balance) : '')
    setError('')
  }

  const referenceLabel = method === 'Cash' ? 'Reference (optional)' : method === 'Bank Deposit' ? 'Deposit slip number' : 'Transaction reference'
  const referencePlaceholder = method === 'Cash' ? '' : method === 'Bank Deposit' ? 'Bank deposit slip no.' : `${method} transaction ID`

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const amt = Number(amount)
    if (!current) return setError('Choose an invoice.')
    if (!amt || amt <= 0) return setError('Enter an amount greater than zero.')
    if (amt > current.balance) return setError(`Amount is more than the balance of ${formatGHS(current.balance)}.`)
    if (method !== 'Cash' && !reference.trim()) return setError('Enter the transaction reference.')
    onSave({ invoiceId, amount: amt, method, reference: reference.trim(), date, recordedBy: user?.name ?? 'Accountant' })
  }

  return (
    <Modal open onClose={onClose} title="Record payment" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="payment-form">Save payment</Button></>}>
      <form id="payment-form" onSubmit={submit} className="space-y-4">
        {error && <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
        <Field label="Find the student" hint={find ? `${matches.length} matching student${matches.length === 1 ? '' : 's'} with a balance` : 'Type a name, student ID or invoice number'}>
          <span className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input
              className="input pl-9"
              value={find}
              autoFocus={!initialInvoiceId}
              placeholder="e.g. Mensah or JPS260142"
              onChange={(e) => {
                const q = e.target.value
                setFind(q)
                // Keep the current choice while it still matches; otherwise jump to the first match.
                const first = owing.find((r) => matchesQuery(r, q))
                if (first && !matchesQuery(current, q)) pick(first.inv.id)
              }}
            />
          </span>
        </Field>
        <Field label="Student / invoice">
          <select className="input" value={invoiceId} onChange={(e) => pick(e.target.value)}>
            {current && !matches.includes(current) && (
              <option value={current.inv.id}>
                {current.student.lastName}, {current.student.firstName} · {current.inv.invoiceNo} · owes {formatGHS(current.balance)}
              </option>
            )}
            {matches.map((r) => (
              <option key={r.inv.id} value={r.inv.id}>
                {r.student.lastName}, {r.student.firstName} · {r.inv.invoiceNo} · owes {formatGHS(r.balance)}
              </option>
            ))}
          </select>
        </Field>
        {current && (
          <p className="rounded-lg bg-ink-50 px-3 py-2 text-sm text-ink-600">
            Invoice {formatGHS(current.inv.amount)} · Balance <span className="font-semibold text-ink-950">{formatGHS(current.balance)}</span>
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Amount (GHS)">
            <input className="input tabular-nums" inputMode="decimal" value={amount} onChange={(e) => /^\d*\.?\d{0,2}$/.test(e.target.value) && setAmount(e.target.value)} required />
          </Field>
          <Field label="Date">
            <input type="date" className="input" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} required />
          </Field>
          <Field label="Method">
            <select className="input" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
              {METHODS.map((m) => <option key={m}>{m}</option>)}
            </select>
          </Field>
          <Field label={referenceLabel}>
            <input className="input" value={reference} onChange={(e) => setReference(e.target.value)} placeholder={referencePlaceholder} required={method !== 'Cash'} />
          </Field>
        </div>
      </form>
    </Modal>
  )
}
