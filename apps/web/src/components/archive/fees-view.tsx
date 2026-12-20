'use client'

import { Download } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge, Button, StatCard } from '@/components/ui'
import { useApi } from '@/lib/use-api'
import { downloadCSV, formatDate, formatGHS } from '@/lib/utils'
import { Filters, Panel, SelectField, TableWrap } from '@/components/reports/shared'
import type { FeesResponse } from './types'

const STATUS_TONE: Record<string, 'green' | 'amber' | 'red' | 'gray'> = { paid: 'green', partial: 'amber', unpaid: 'red' }

export function FeesView({ termId, termLabel, classes }: { termId: number; termLabel: string; classes: { id: string; name: string }[] }) {
  const [classId, setClassId] = useState('')
  const [search, setSearch] = useState('')
  const [showReceipts, setShowReceipts] = useState(false)
  const { data, loading, error, reload } = useApi<FeesResponse>('/api/archive/fees', { termId, classId })
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (data?.rows ?? []).filter((r) => !q || `${r.name} ${r.indexNumber}`.toLowerCase().includes(q))
  }, [data, search])

  const exportRows = () => {
    const out: (string | number)[][] = [['Pupil', 'Index number', 'Class', 'Invoice', 'Fees', 'Waived', 'Total', 'Paid', 'Balance', 'Status']]
    for (const r of rows) out.push([r.name, r.indexNumber, r.className, r.invoiceNo, r.billed, r.waived, r.total, r.paid, r.balance, r.status])
    downloadCSV(`fees-${termLabel.replace(/\W+/g, '-')}.csv`, out)
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Billed" value={formatGHS(data?.totals.billed ?? 0)} />
        <StatCard label="Collected" value={formatGHS(data?.totals.collected ?? 0)} />
        <StatCard label="Outstanding" value={formatGHS(data?.totals.outstanding ?? 0)} />
        <StatCard label="Pupils billed" value={String(data?.totals.pupils ?? 0)} />
      </div>
      <Panel
        title={showReceipts ? 'Receipts' : 'Invoices'}
        loading={loading}
        error={error}
        onRetry={reload}
        action={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setShowReceipts((v) => !v)}>{showReceipts ? 'Show invoices' : 'Show receipts'}</Button>
            <Button variant="secondary" disabled={!rows.length} onClick={exportRows}><Download className="h-4 w-4" /> Download</Button>
          </div>
        }
      >
        <div className="px-5">
          <Filters>
            <SelectField label="Class" value={classId} onChange={setClassId} placeholder="All classes" options={classes.map((c) => ({ value: c.id, label: c.name }))} />
            <label className="block min-w-[14rem]">
              <span className="label">Find a pupil</span>
              <input className="input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or index number" />
            </label>
          </Filters>
        </div>
        {showReceipts ? (
          !data?.payments.length ? (
            <p className="px-5 pb-6 text-sm text-ink-500">No receipts were recorded for this selection.</p>
          ) : (
            <TableWrap label="Receipts">
              <thead>
                <tr className="border-y border-ink-200">
                  <th className="th">Receipt</th>
                  <th className="th">Pupil</th>
                  <th className="th">Method</th>
                  <th className="th">Date</th>
                  <th className="th text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {data.payments
                  .filter((p) => !search.trim() || p.name.toLowerCase().includes(search.trim().toLowerCase()))
                  .map((p) => (
                    <tr key={p.receiptNumber}>
                      <td className="td font-medium">{p.receiptNumber} {p.voided && <Badge tone="red">Voided</Badge>}</td>
                      <td className="td">{p.name}</td>
                      <td className="td capitalize">{p.method.replace('_', ' ')}</td>
                      <td className="td">{p.date ? formatDate(p.date) : '–'}</td>
                      <td className="td text-right tabular-nums">{formatGHS(p.amount)}</td>
                    </tr>
                  ))}
              </tbody>
            </TableWrap>
          )
        ) : !rows.length ? (
          <p className="px-5 pb-6 text-sm text-ink-500">No invoices were recorded for this selection.</p>
        ) : (
          <TableWrap label="Invoices">
            <thead>
              <tr className="border-y border-ink-200">
                <th className="th">Pupil</th>
                <th className="th">Class</th>
                <th className="th text-right">Total</th>
                <th className="th text-right">Paid</th>
                <th className="th text-right">Balance</th>
                <th className="th">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {rows.map((r) => (
                <tr key={r.invoiceNo}>
                  <td className="td">
                    <p className="font-medium text-ink-950">{r.name}</p>
                    <p className="text-xs text-ink-500">{r.invoiceNo}</p>
                  </td>
                  <td className="td">{r.className}</td>
                  <td className="td text-right tabular-nums">{formatGHS(r.total)}</td>
                  <td className="td text-right tabular-nums">{formatGHS(r.paid)}</td>
                  <td className="td text-right tabular-nums">{formatGHS(r.balance)}</td>
                  <td className="td"><Badge tone={STATUS_TONE[r.status] ?? 'gray'} dot className="capitalize">{r.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </Panel>
    </div>
  )
}
