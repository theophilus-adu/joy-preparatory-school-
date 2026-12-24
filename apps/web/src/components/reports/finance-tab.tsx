'use client'

import { useState } from 'react'
import { Badge, Segmented, StatCard } from '@/components/ui'
import { formatDate, formatGHS } from '@/lib/utils'
import { useApi } from '@/lib/use-api'
import { BarsChart, TrendChart } from './charts-lazy'
import { DateField, daysAgo, Filters, isoDay, num, Panel, TableWrap, TermSelect, useTerms } from './shared'

type View = 'collection' | 'class' | 'debtors' | 'income' | 'profit' | 'daily'

const VIEWS: [View, string][] = [
  ['collection', 'Collections'],
  ['class', 'By class'],
  ['debtors', 'Debtors'],
  ['income', 'Income'],
  ['profit', 'Profit & loss'],
  ['daily', 'Daily'],
]

const METHODS: Record<string, string> = {
  cash: 'Cash',
  momo_mtn: 'MTN MoMo',
  momo_telecel: 'Telecel Cash',
  momo_at: 'AirtelTigo Money',
  bank: 'Bank transfer',
  cheque: 'Cheque',
  card: 'Card',
}

const methodName = (m: string) => METHODS[m] ?? m.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())

function Rows({ title, rows, label }: { title: string; rows: Record<string, unknown>; label: string }) {
  const entries = Object.entries(rows)
  return (
    <Panel title={title} empty={entries.length === 0 ? 'Nothing recorded' : false}>
      <TableWrap label={label}>
        <tbody className="divide-y divide-ink-100">
          {entries.map(([name, amount]) => (
            <tr key={name}>
              <td className="td capitalize">{methodName(name)}</td>
              <td className="td text-right font-semibold tabular-nums text-ink-950">{formatGHS(num(amount))}</td>
            </tr>
          ))}
        </tbody>
      </TableWrap>
    </Panel>
  )
}

function Collections() {
  const [start, setStart] = useState(daysAgo(180))
  const [end, setEnd] = useState(isoDay(new Date()))
  const valid = end >= start
  const { data, loading, error, reload } = useApi<{
    monthly: { month: string; collected: number; payments: number }[]
    by_method: { method: string; collected: number; payments: number }[]
  }>(valid ? '/analytics/finance/collection' : null, { start, end })
  const total = (data?.monthly ?? []).reduce((n, m) => n + num(m.collected), 0)
  return (
    <div className="space-y-5">
      <Filters>
        <DateField label="From" value={start} onChange={setStart} />
        <DateField label="To" value={end} onChange={setEnd} />
      </Filters>
      {!valid && <p role="alert" className="text-sm text-red-700">Choose an end date on or after the start date.</p>}
      {data && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <StatCard label="Collected" value={formatGHS(total)} tone="green" />
          <StatCard label="Receipts" value={data.monthly.reduce((n, m) => n + m.payments, 0)} />
        </div>
      )}
      <Panel title="Collected per month" loading={loading} error={error} onRetry={reload} empty={data && data.monthly.length === 0 ? 'No payments in this period' : false}>
        {data && (
          <>
            <TrendChart
              label="Fees collected in each month"
              data={data.monthly.map((m) => ({ month: m.month, collected: num(m.collected) }))}
              xKey="month"
              series={[{ key: 'collected', label: 'Collected' }]}
              format={(v) => formatGHS(v)}
              axisFormat={(v) => `${Math.round(v / 1000)}k`}
            />
            <TableWrap label="Monthly collections">
              <thead>
                <tr className="border-y border-ink-200">
                  <th className="th">Month</th>
                  <th className="th text-right">Receipts</th>
                  <th className="th text-right">Collected</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {data.monthly.map((m) => (
                  <tr key={m.month}>
                    <td className="td font-medium text-ink-950">{m.month}</td>
                    <td className="td text-right tabular-nums">{m.payments}</td>
                    <td className="td text-right font-semibold tabular-nums text-ink-950">{formatGHS(num(m.collected))}</td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          </>
        )}
      </Panel>
      {data && data.by_method.length > 0 && (
        <Panel title="By payment method">
          <TableWrap label="Collections by payment method">
            <tbody className="divide-y divide-ink-100">
              {data.by_method.map((m) => (
                <tr key={m.method}>
                  <td className="td">{methodName(m.method)}</td>
                  <td className="td hidden text-right tabular-nums text-ink-500 sm:table-cell">{m.payments} receipts</td>
                  <td className="td text-right font-semibold tabular-nums text-ink-950">{formatGHS(num(m.collected))}</td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        </Panel>
      )}
    </div>
  )
}

function ByClass() {
  const { terms, currentTermId } = useTerms()
  const [choice, setChoice] = useState<number>()
  const termId = choice ?? currentTermId
  const { data, loading, error, reload } = useApi<
    { class: string; billed: number; collected: number; outstanding: number; collection_rate: number | null; invoices: number }[]
  >(termId ? '/analytics/finance/by-class' : null, { term_id: termId })
  return (
    <div className="space-y-5">
      <Filters>
        <TermSelect terms={terms} value={termId} onChange={setChoice} />
      </Filters>
      <Panel title="Billed and collected" loading={loading} error={error} onRetry={reload} empty={data && data.length === 0 ? 'No invoices for this term' : false}>
        {data && (
          <>
            <BarsChart
              label="Amount collected and outstanding for each class"
              data={data.map((c) => ({ name: c.class, collected: num(c.collected), outstanding: num(c.outstanding) }))}
              xKey="name"
              stacked
              series={[
                { key: 'collected', label: 'Collected' },
                { key: 'outstanding', label: 'Outstanding' },
              ]}
              format={(v) => formatGHS(v)}
              axisFormat={(v) => `${Math.round(v / 1000)}k`}
            />
            <TableWrap label="Fees by class">
              <thead>
                <tr className="border-y border-ink-200">
                  <th className="th">Class</th>
                  <th className="th text-right">Billed</th>
                  <th className="th text-right">Collected</th>
                  <th className="th text-right">Outstanding</th>
                  <th className="th text-right">Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {data.map((c) => (
                  <tr key={c.class}>
                    <td className="td font-medium text-ink-950">{c.class}</td>
                    <td className="td text-right tabular-nums">{formatGHS(num(c.billed))}</td>
                    <td className="td text-right tabular-nums">{formatGHS(num(c.collected))}</td>
                    <td className="td text-right tabular-nums">{formatGHS(num(c.outstanding))}</td>
                    <td className="td text-right font-semibold tabular-nums text-ink-950">{c.collection_rate === null ? '—' : `${c.collection_rate}%`}</td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          </>
        )}
      </Panel>
    </div>
  )
}

function Debtors() {
  const { terms } = useTerms()
  const [termId, setTermId] = useState('')
  const { data, loading, error, reload } = useApi<{
    count: number
    total_owed: number
    debtors: {
      student_id: number
      index_number: string
      name: string
      section: string | null
      balance: number
      oldest_due_date: string
      days_overdue: number
      left_school?: boolean
    }[]
  }>('/finance/reports/debtors', { term_id: termId })
  return (
    <div className="space-y-5">
      <Filters>
        <label className="block min-w-[10rem]">
          <span className="label">Term</span>
          <select className="input" value={termId} onChange={(e) => setTermId(e.target.value)}>
            <option value="">All terms</option>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
      </Filters>
      {data && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <StatCard label="Pupils owing" value={data.count} tone="red" />
          <StatCard label="Total owed" value={formatGHS(num(data.total_owed))} tone="red" />
        </div>
      )}
      <Panel title="Fee debtors" loading={loading} error={error} onRetry={reload} empty={data && data.debtors.length === 0 ? 'No outstanding balances' : false}>
        {data && (
          <TableWrap label="Fee debtors">
            <thead>
              <tr className="border-y border-ink-200">
                <th className="th">Pupil</th>
                <th className="th">Class</th>
                <th className="th text-right">Owed</th>
                <th className="th text-right">Oldest due</th>
                <th className="th text-right">Days late</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {data.debtors.map((d) => (
                <tr key={d.student_id}>
                  <td className="td font-medium text-ink-950">
                    {d.name}
                    {d.left_school && <Badge tone="red" className="ml-2">Left</Badge>}
                  </td>
                  <td className="td">{d.section ?? '—'}</td>
                  <td className="td text-right font-semibold tabular-nums text-red-700">{formatGHS(num(d.balance))}</td>
                  <td className="td text-right">{formatDate(d.oldest_due_date)}</td>
                  <td className="td text-right tabular-nums">{d.days_overdue}</td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </Panel>
    </div>
  )
}

function Income() {
  const [start, setStart] = useState(daysAgo(90))
  const [end, setEnd] = useState(isoDay(new Date()))
  const valid = end >= start
  const { data, loading, error, reload } = useApi<{
    fee_collections: { total: number; count: number; by_method: Record<string, number> }
    other_income: Record<string, number>
    total_income: number
  }>(valid ? '/finance/reports/income' : null, { start, end })
  return (
    <div className="space-y-5">
      <Filters>
        <DateField label="From" value={start} onChange={setStart} />
        <DateField label="To" value={end} onChange={setEnd} />
      </Filters>
      {!valid && <p role="alert" className="text-sm text-red-700">Choose an end date on or after the start date.</p>}
      {loading && <Panel title="Income" loading />}
      {error && <Panel title="Income" error={error} onRetry={reload}>{null}</Panel>}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatCard label="Total income" value={formatGHS(num(data.total_income))} tone="green" />
            <StatCard label="School fees" value={formatGHS(num(data.fee_collections.total))} />
            <StatCard label="Receipts" value={data.fee_collections.count} />
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <Rows title="Fees by method" rows={data.fee_collections.by_method} label="Fees by payment method" />
            <Rows title="Other income" rows={data.other_income} label="Other income by category" />
          </div>
        </>
      )}
    </div>
  )
}

function Profit() {
  const { terms, currentTermId } = useTerms()
  const [choice, setChoice] = useState<number>()
  const termId = choice ?? currentTermId
  const { data, loading, error, reload } = useApi<{
    period: { start: string; end: string }
    fee_income: number
    other_income: Record<string, number>
    total_income: number
    expenditure_by_category: Record<string, number>
    total_expenditure: number
    profit: number
    billed_this_term: number
    collected_on_term_invoices: number
    collection_rate_percent: number | null
  }>(termId ? '/finance/reports/profit-loss' : null, { term_id: termId })
  return (
    <div className="space-y-5">
      <Filters>
        <TermSelect terms={terms} value={termId} onChange={setChoice} />
      </Filters>
      {loading && <Panel title="Profit & loss" loading />}
      {error && <Panel title="Profit & loss" error={error} onRetry={reload}>{null}</Panel>}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard label="Income" value={formatGHS(num(data.total_income))} tone="green" />
            <StatCard label="Spending" value={formatGHS(num(data.total_expenditure))} tone="amber" />
            <StatCard label={num(data.profit) >= 0 ? 'Surplus' : 'Deficit'} value={formatGHS(Math.abs(num(data.profit)))} tone={num(data.profit) >= 0 ? 'green' : 'red'} />
            <StatCard label="Fees collected" value={data.collection_rate_percent === null ? '—' : `${data.collection_rate_percent}%`} hint={`of ${formatGHS(num(data.billed_this_term))} billed`} />
          </div>
          <p className="text-[13px] text-ink-500">
            Cash received and spent from {formatDate(data.period.start)} to {formatDate(data.period.end)}.
          </p>
          <div className="grid gap-5 lg:grid-cols-2">
            <Rows title="Spending by category" rows={data.expenditure_by_category} label="Spending by category" />
            <Rows title="Other income" rows={data.other_income} label="Other income by category" />
          </div>
        </>
      )}
    </div>
  )
}

function Daily() {
  const [day, setDay] = useState(isoDay(new Date()))
  const { data, loading, error, reload } = useApi<{
    fee_collections: { total: number; count: number; by_method: Record<string, number> }
    other_income: Record<string, number>
    expenditure: Record<string, number>
    total_income: number
    total_expenditure: number
    net: number
    petty_cash_balance: number
  }>(day ? '/finance/daily' : null, { day })
  return (
    <div className="space-y-5">
      <Filters>
        <DateField label="Day" value={day} onChange={setDay} />
      </Filters>
      {loading && <Panel title="Daily summary" loading />}
      {error && <Panel title="Daily summary" error={error} onRetry={reload}>{null}</Panel>}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard label="Income" value={formatGHS(num(data.total_income))} tone="green" />
            <StatCard label="Spending" value={formatGHS(num(data.total_expenditure))} tone="amber" />
            <StatCard label="Net" value={formatGHS(num(data.net))} tone={num(data.net) >= 0 ? 'green' : 'red'} />
            <StatCard label="Petty cash" value={formatGHS(num(data.petty_cash_balance))} />
          </div>
          <div className="grid gap-5 lg:grid-cols-3">
            <Rows title="Fees by method" rows={data.fee_collections.by_method} label="Fees by payment method" />
            <Rows title="Other income" rows={data.other_income} label="Other income by category" />
            <Rows title="Spending" rows={data.expenditure} label="Spending by category" />
          </div>
        </>
      )}
    </div>
  )
}

export function FinanceTab() {
  const [view, setView] = useState<View>('collection')
  return (
    <div className="space-y-5">
      <div className="no-print overflow-x-auto">
        <Segmented value={view} onChange={setView} options={VIEWS} />
      </div>
      {view === 'collection' && <Collections />}
      {view === 'class' && <ByClass />}
      {view === 'debtors' && <Debtors />}
      {view === 'income' && <Income />}
      {view === 'profit' && <Profit />}
      {view === 'daily' && <Daily />}
    </div>
  )
}
